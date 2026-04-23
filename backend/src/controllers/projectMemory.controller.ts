import { Response, NextFunction } from 'express';
import { projectMemoryService } from '../services/projectMemory.service';
import { ProjectService } from '../services/project.service';
import { AuthRequest } from '../middleware/auth';
import { successResponse, errorResponse } from '../utils/response';
import logger from '../config/logger';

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
    const userId = req.userId;

    if (!userId) {
      return errorResponse(res, 'Unauthorized', 401);
    }

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return errorResponse(res, 'A non-empty "question" field is required', 400);
    }

    if (question.length > 2000) {
      return errorResponse(res, 'Question must be 2000 characters or fewer', 400);
    }

    // Verify project access (owner or member)
    const project = await ProjectService.getById(userId, projectId);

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
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        return errorResponse(res, 'Project not found or access denied', 404);
      }
      return errorResponse(res, error.message || 'Failed to answer project question', 400);
    }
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
    const userId = req.userId;

    if (!userId) {
      return errorResponse(res, 'Unauthorized', 401);
    }

    const project = await ProjectService.getById(userId, projectId);

    if (!project) {
      return errorResponse(res, 'Project not found or access denied', 404);
    }

    const stats = await projectMemoryService.getProjectChunkStats(projectId);

    return successResponse(res, { projectId, ...stats });
  } catch (error) {
    logger.error('Get RAG stats error:', error);
    if (error instanceof Error) {
      if (error.message === 'Project not found') {
        return errorResponse(res, 'Project not found or access denied', 404);
      }
      return errorResponse(res, error.message || 'Failed to fetch project AI stats', 400);
    }
    return next(error);
  }
};
