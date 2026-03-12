import { Response, NextFunction } from 'express';
import prisma from '../config/database';
import { projectMemoryService } from '../services/projectMemory.service';
import { successResponse, errorResponse } from '../utils/response';
import logger from '../config/logger';

interface AuthRequest {
  user?: { id: string; email: string };
  params: Record<string, string>;
  body: Record<string, unknown>;
  query: Record<string, string>;
}

/**
 * POST /projects/:projectId/ask-ai
 * Ask an AI question grounded in project meeting history.
 */
export const askProjectAI = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { projectId } = req.params;
    const { question } = req.body as { question?: string };
    const userId = req.user!.id;

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return errorResponse(res, 'A non-empty "question" field is required', 400);
    }

    if (question.length > 2000) {
      return errorResponse(res, 'Question must be 2000 characters or fewer', 400);
    }

    // Verify project ownership
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
    });

    if (!project) {
      return errorResponse(res, 'Project not found or access denied', 404);
    }

    const result = await projectMemoryService.askProjectQuestion(projectId, question.trim());

    return successResponse(res, {
      projectId,
      question: question.trim(),
      answer: result.answer,
      sources: result.sources,
      provider: result.provider,
    });
  } catch (error) {
    logger.error('Ask project AI error:', error);
    return next(error);
  }
};

/**
 * GET /projects/:projectId/ask-ai/stats
 * Get RAG chunk statistics for the project.
 */
export const getProjectRAGStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.id;

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
    });

    if (!project) {
      return errorResponse(res, 'Project not found or access denied', 404);
    }

    const stats = await projectMemoryService.getProjectChunkStats(projectId);

    return successResponse(res, { projectId, ...stats });
  } catch (error) {
    logger.error('Get RAG stats error:', error);
    return next(error);
  }
};
