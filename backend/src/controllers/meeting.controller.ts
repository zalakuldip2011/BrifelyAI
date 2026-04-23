import { Request, Response, NextFunction } from 'express';
import { recallService } from '../services/recall.service';
import { meetingService } from '../services/meeting.service';
import { ProjectService } from '../services/project.service';
import { successResponse, errorResponse } from '../utils/response';
import logger from '../config/logger';
import {
  CreateBotInput,
  CreateIndividualBotInput,
  GetMeetingsInput,
  MeetingIdInput,
  UpdateMeetingInput,
  ScheduleMeetingInput,
} from '../validators/meeting.validator';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

/**
 * Create a Recall bot to join a meeting
 */
export const createBot = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { meetingUrl, projectId, title, scheduledAt, meetingContext } = req.body as CreateBotInput;
    const userId = req.user!.id;

    // Verify project ownership
    const project = await ProjectService.getById(userId, projectId);
    if (!project) {
      return errorResponse(res, 'Project not found', 404);
    }

    // Create Recall bot
    const bot = await recallService.createBot({
      meetingUrl,
      botName: 'BrieflyAI Bot',
      joinAt: scheduledAt ? new Date(scheduledAt) : undefined,
    });

    // Create meeting record
    const meeting = await meetingService.create({
      projectId,
      userId,
      meetingUrl,
      recallBotId: bot.id,
      title: title || 'Meeting Recording',
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      meetingContext: meetingContext || undefined,
    });

    return successResponse(res, {
      meeting,
      bot: {
        id: bot.id,
        status: bot.status,
      },
    }, 'Bot created successfully', 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * Create a Recall bot for an individual (non-project) meeting
 */
export const createIndividualBot = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { meetingUrl, title, scheduledAt, meetingContext } = req.body as CreateIndividualBotInput;
    const userId = req.user!.id;

    // Create Recall bot
    const bot = await recallService.createBot({
      meetingUrl,
      botName: 'BrieflyAI Bot',
      joinAt: scheduledAt ? new Date(scheduledAt) : undefined,
    });

    // Create meeting record as INDIVIDUAL (no projectId)
    const meeting = await meetingService.create({
      projectId: null,
      userId,
      meetingUrl,
      recallBotId: bot.id,
      title: title || 'Individual Meeting',
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      meetingType: 'INDIVIDUAL',
      meetingContext: meetingContext || undefined,
    });

    logger.info('Individual meeting created', {
      meetingId: meeting.id,
      botId: bot.id,
      userId,
    });

    return successResponse(res, {
      meeting,
      bot: {
        id: bot.id,
        status: bot.status,
      },
    }, 'Individual meeting bot created successfully', 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * Get bot status
 */
export const getBotStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId, req.user!.email);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    if (!meeting.recallBotId) {
      return errorResponse(res, 'No bot associated with this meeting', 400);
    }

    const botStatus = await recallService.getBotStatus(meeting.recallBotId);
    
    // Handle case where bot no longer exists
    if (!botStatus) {
      return successResponse(res, {
        meeting,
        bot: { status: { code: 'unavailable', message: 'Bot session expired or was deleted' } },
      });
    }

    return successResponse(res, {
      meeting,
      bot: botStatus,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Get all meetings for user
 */
export const getMeetings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { projectId, limit, meetingType } = req.query as GetMeetingsInput;
    const userId = req.user!.id;

    let meetings;
    if (projectId) {
      meetings = await meetingService.getByProject(projectId, userId, req.user!.email);
    } else {
      const type = meetingType as 'PROJECT' | 'INDIVIDUAL' | undefined;
      meetings = await meetingService.getByUser(userId, req.user!.email, limit ? parseInt(limit) : undefined, type);
    }

    return successResponse(res, meetings);
  } catch (error) {
    return next(error);
  }
};

/**
 * Get single meeting
 */
export const getMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId, req.user!.email);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    return successResponse(res, meeting);
  } catch (error) {
    return next(error);
  }
};

/**
 * Update meeting
 */
export const updateMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const { title, meetingContext } = req.body as UpdateMeetingInput;
    const userId = req.user!.id;

    const existing = await meetingService.getById(id, userId);
    if (!existing) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    const updateData: Record<string, any> = {};
    if (title !== undefined) updateData.title = title;
    if (meetingContext !== undefined) updateData.meetingContext = meetingContext;

    const meeting = await meetingService.update(id, updateData);
    return successResponse(res, meeting);
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete meeting
 */
export const deleteMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    await meetingService.delete(id, userId);
    return successResponse(res, null, 'Meeting deleted successfully');
  } catch (error) {
    return next(error);
  }
};

/**
 * Stop recording (remove bot)
 */
export const stopRecording = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    if (!meeting.recallBotId) {
      return errorResponse(res, 'No active recording for this meeting', 400);
    }

    await recallService.removeBot(meeting.recallBotId);
    return successResponse(res, null, 'Recording stopped');
  } catch (error) {
    return next(error);
  }
};

/**
 * Sync meeting status with Recall AI (manual polling)
 * This is used when webhooks aren't working (e.g., in local development)
 */
export const syncMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    if (!meeting.recallBotId) {
      return errorResponse(res, 'No bot associated with this meeting', 400);
    }

    // Get current bot status from Recall (may return null if bot no longer exists)
    const botStatus = await recallService.getBotStatus(meeting.recallBotId);
    
    // Handle case where bot no longer exists on Recall
    if (!botStatus) {
      logger.info(`Bot ${meeting.recallBotId} no longer exists on Recall for meeting ${id}`);
      
      // If meeting was already processed, has transcript, or is in a late stage, keep its status
      if (meeting.status === 'PROCESSED' || meeting.status === 'TRANSCRIBED' || meeting.transcript) {
        return successResponse(res, {
          meeting,
          recallStatus: 'unavailable',
          message: meeting.transcript ? 'Transcript already available' : 'Meeting already processed',
          synced: true,
        });
      }
      
      // Only mark as failed if there's no transcript at all
      await meetingService.updateStatus(id, 'FAILED');
      const updatedMeeting = await meetingService.getById(id, userId);
      return successResponse(res, {
        meeting: updatedMeeting,
        recallStatus: 'unavailable',
        message: 'Bot session expired or was deleted. Meeting marked as failed.',
        synced: true,
      });
    }
    
    const statusCode = botStatus.status?.code;
    
    logger.info(`Syncing meeting ${id}, Recall status: ${statusCode}`);

    let newStatus = meeting.status;
    let statusMessage = '';

    // Map Recall status to our internal status
    switch (statusCode) {
      case 'joining_call':
      case 'in_waiting_room':
        newStatus = 'PENDING';
        statusMessage = 'Bot is joining the call';
        break;
      case 'in_call_not_recording':
      case 'in_call_recording':
        newStatus = 'RECORDING';
        statusMessage = 'Recording in progress';
        break;
      case 'call_ended':
      case 'done':
        // Call ended / bot done — mark as COMPLETED
        // Skip auto-trigger for FAILED meetings to prevent infinite retry loops
        if (meeting.status === 'FAILED') {
          statusMessage = 'Meeting previously failed — not re-triggering';
          break;
        }

        // Guard: if meeting has been PROCESSING for too long (>5 min), mark it FAILED
        if (meeting.status === 'PROCESSING') {
          const processingStarted = meeting.updatedAt ? new Date(meeting.updatedAt).getTime() : 0;
          const elapsedMs = Date.now() - processingStarted;
          const MAX_PROCESSING_MS = 5 * 60 * 1000; // 5 minutes
          if (elapsedMs > MAX_PROCESSING_MS) {
            logger.warn('[SYNC] Meeting stuck in PROCESSING for too long — marking FAILED', {
              meetingId: id, elapsedMs, maxMs: MAX_PROCESSING_MS,
            });
            await meetingService.updateStatus(id, 'FAILED');
            statusMessage = 'Meeting processing timed out and was marked as failed';
            break;
          }
          statusMessage = `Meeting is currently processing (${Math.round(elapsedMs / 1000)}s elapsed)`;
          break;
        }

        if (!['COMPLETED', 'PROCESSING', 'TRANSCRIBED', 'PROCESSED'].includes(meeting.status)) {
          newStatus = 'COMPLETED';
          statusMessage = 'Meeting completed, triggering transcript processing';

          if (botStatus.video_url) {
            await meetingService.update(id, { videoUrl: botStatus.video_url });
          }

          // Trigger transcript processing in background (fallback for when webhooks don't work)
          setImmediate(async () => {
            try {
              logger.info('[SYNC] Auto-triggering transcript fetch for completed meeting', { meetingId: id });
              const { transcriptPipeline } = await import('../services/transcript.pipeline.js');
              const result = await transcriptPipeline.pollAndFetchTranscript(id, meeting.recallBotId!);
              logger.info('[SYNC] Auto-fetch result', { meetingId: id, ...result });
            } catch (error) {
              logger.error('[SYNC] Auto-fetch failed', { meetingId: id, error: (error as Error).message });
            }
          });
        } else {
          statusMessage = `Meeting is ${meeting.status}`;
        }
        break;
      case 'fatal':
      case 'analysis_failed':
        newStatus = 'FAILED';
        statusMessage = botStatus.status?.message || 'Recording failed';
        break;
      default:
        statusMessage = `Status: ${statusCode}`;
    }

    // Update status if changed
    if (newStatus !== meeting.status) {
      await meetingService.updateStatus(id, newStatus);
    }

    // Get updated meeting
    const updatedMeeting = await meetingService.getById(id, userId);

    return successResponse(res, {
      meeting: updatedMeeting,
      recallStatus: statusCode,
      message: statusMessage,
      synced: true,
    });
  } catch (error) {
    logger.error('Error syncing meeting:', error);
    return next(error);
  }
};

/**
 * Manually fetch transcript from Recall AI
 * This is a fallback when webhooks don't work
 */
export const fetchTranscript = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    if (!meeting.recallBotId) {
      return errorResponse(res, 'No bot associated with this meeting', 400);
    }

    // Check if transcript already exists
    if (meeting.transcript && Array.isArray(meeting.transcript) && meeting.transcript.length > 0) {
      return successResponse(res, {
        meeting,
        message: 'Transcript already exists',
        transcriptFetched: false,
      });
    }

    logger.info(`[MANUAL-FETCH] Transcript fetch requested for meeting ${id}, bot ${meeting.recallBotId}`);

    // Use the polling-based transcript fetcher (fallback for when webhooks don't work)
    const { transcriptPipeline } = await import('../services/transcript.pipeline.js');
    const result = await transcriptPipeline.pollAndFetchTranscript(id, meeting.recallBotId);

    // Get updated meeting
    const updatedMeeting = await meetingService.getById(id, userId);

    if (result.success) {
      return successResponse(res, {
        meeting: updatedMeeting,
        message: result.message,
        status: result.status,
        transcriptFetched: true,
      });
    } else {
      return successResponse(res, {
        meeting: updatedMeeting,
        message: result.message,
        status: result.status,
        transcriptFetched: false,
      });
    }
  } catch (error) {
    logger.error('[MANUAL-FETCH] Error fetching transcript:', error);
    return next(error);
  }
};

/**
 * Schedule a meeting for future bot join
 * Bot will NOT be created immediately — a cron job triggers it at scheduledTime.
 */
export const scheduleMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { title, meetingUrl, scheduledTime, projectId } = req.body as ScheduleMeetingInput;
    const userId = req.user!.id;

    const scheduledAt = new Date(scheduledTime);

    // Ensure scheduled time is in the future
    if (scheduledAt <= new Date()) {
      return errorResponse(res, 'Scheduled time must be in the future', 400);
    }

    // Check for duplicate
    const isDuplicate = await meetingService.isDuplicate(userId, meetingUrl, scheduledAt);
    if (isDuplicate) {
      return errorResponse(res, 'A meeting with the same URL and time is already scheduled', 409);
    }

    // If project specified, verify ownership
    if (projectId) {
      const project = await ProjectService.getById(userId, projectId);
      if (!project) {
        return errorResponse(res, 'Project not found', 404);
      }
    }

    // Determine meeting type
    const meetingType = projectId ? 'PROJECT' : 'INDIVIDUAL';

    // Create meeting with SCHEDULED status (no bot created yet)
    const meeting = await meetingService.create({
      projectId: projectId || null,
      userId,
      meetingUrl,
      title: title || 'Scheduled Meeting',
      scheduledAt,
      meetingType,
      status: 'SCHEDULED',
    });

    logger.info('[SCHEDULE] Meeting scheduled', {
      meetingId: meeting.id,
      scheduledAt,
      userId,
    });

    return successResponse(res, meeting, 'Meeting scheduled successfully', 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * Get all scheduled meetings for the authenticated user
 */
export const getScheduledMeetings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user!.id;
    const meetings = await meetingService.getScheduledByUser(userId);
    return successResponse(res, meetings);
  } catch (error) {
    return next(error);
  }
};

/**
 * Cancel a scheduled meeting (only if still SCHEDULED)
 */
export const cancelScheduledMeeting = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params as MeetingIdInput;
    const userId = req.user!.id;

    const meeting = await meetingService.getById(id, userId);
    if (!meeting) {
      return errorResponse(res, 'Meeting not found', 404);
    }

    if (meeting.status !== 'SCHEDULED') {
      return errorResponse(res, 'Only scheduled meetings can be cancelled', 400);
    }

    await meetingService.delete(id, userId);

    logger.info('[SCHEDULE] Scheduled meeting cancelled', {
      meetingId: id,
      userId,
    });

    return successResponse(res, null, 'Scheduled meeting cancelled successfully');
  } catch (error) {
    return next(error);
  }
};
