import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { embeddingService } from '../services/embedding.service';
import { successResponse, errorResponse } from '../utils/response';
import logger from '../config/logger';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

/**
 * Search project knowledge base
 */
export const searchKnowledge = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { projectId, query, limit } = req.query;

    if (!projectId || !query) {
      return errorResponse(res, 'Project ID and query are required', 400);
    }

    const results = await embeddingService.searchSimilar(
      projectId as string,
      query as string,
      limit ? parseInt(limit as string) : 10
    );

    return successResponse(res, {
      query,
      results: results.map(r => ({
        id: r.id,
        type: r.referenceType,
        content: r.content,
        similarity: r.similarity,
      })),
      count: results.length,
    });
  } catch (error) {
    logger.error('Knowledge search error:', error);
    return next(error);
  }
};

/**
 * Get project knowledge summary
 */
export const getProjectKnowledge = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { projectId } = req.params;
    const { topic } = req.query;

    const knowledge = await embeddingService.getProjectKnowledge(
      projectId,
      topic as string | undefined
    );

    return successResponse(res, {
      projectId,
      knowledge,
    });
  } catch (error) {
    logger.error('Get knowledge error:', error);
    return next(error);
  }
};

/**
 * Regenerate embeddings for a project
 */
export const regenerateEmbeddings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.id;

    // Verify project ownership
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
    });

    if (!project) {
      return errorResponse(res, 'Project not found or access denied', 404);
    }

    // Start background regeneration process
    setImmediate(async () => {
      try {
        logger.info(`Starting embedding regeneration for project ${projectId}`);
        
        // Delete existing embeddings
        await prisma.embedding.deleteMany({ where: { projectId } });
        
        // Get all meetings for this project
        const meetings = await prisma.meeting.findMany({
          where: { projectId, status: 'PROCESSED' },
          include: { actions: true, decisions: true },
        });

        for (const meeting of meetings) {
          if (meeting.summary) {
            await embeddingService.embedMeeting(meeting.id, projectId, meeting.summary, meeting.transcript || '');
          }

          // Re-embed transcript chunks (pgvector RAG)
          if (meeting.transcript) {
            await embeddingService.embedTranscriptChunks(meeting.id, projectId, meeting.transcript);
          }
          
          // Re-embed actions
          for (const action of meeting.actions) {
            await embeddingService.embedAction(action.id, projectId, action.title, action.context || '');
          }
          
          // Re-embed decisions
          for (const decision of meeting.decisions) {
            await embeddingService.embedDecision(decision.id, projectId, decision.title, decision.description || '');
          }
        }
        
        logger.info(`Completed embedding regeneration for project ${projectId}`);
      } catch (error) {
        logger.error('Embedding regeneration failed:', error);
      }
    });

    return successResponse(
      res,
      { status: 'started', projectId },
      'Embedding regeneration started',
      202
    );
  } catch (error) {
    logger.error('Regenerate embeddings error:', error);
    return next(error);
  }
};
