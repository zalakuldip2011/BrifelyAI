import { Request, Response, NextFunction } from 'express';
import { processingService } from '../services/processing.service';
import { successResponse } from '../utils/response';
import logger from '../config/logger';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

/**
 * Manually trigger AI processing for a meeting
 */
export const processMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    logger.info(`Manual processing triggered for meeting ${id} by user ${userId}`);

    // Trigger processing (async)
    processingService.reprocessMeeting(id, userId)
      .then(result => {
        if (result.success) {
          logger.info(`Processing completed for meeting ${id}`, result);
        } else {
          logger.error(`Processing failed for meeting ${id}:`, result.error);
        }
      })
      .catch(error => {
        logger.error(`Processing error for meeting ${id}:`, error);
      });

    return successResponse(
      res,
      { status: 'processing' },
      'Processing started',
      202
    );
  } catch (error) {
    logger.error('Failed to trigger processing:', error);
    return next(error);
  }
};

/**
 * Get processing status for a meeting
 */
export const getProcessingStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;

    // This would typically check a job queue or processing status
    // For now, we'll return the meeting status
    return successResponse(res, {
      meetingId: id,
      status: 'Check meeting details for current status',
    });
  } catch (error) {
    return next(error);
  }
};
