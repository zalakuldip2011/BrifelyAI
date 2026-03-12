/**
 * SchedulerService — Cron-based meeting scheduler
 *
 * Runs every minute to check for scheduled meetings whose
 * scheduled_time has arrived, then triggers the Recall.ai bot.
 */

import cron, { ScheduledTask } from 'node-cron';
import { meetingService } from './meeting.service';
import { recallService } from './recall.service';
import prisma from '../config/database';
import logger from '../config/logger';

class SchedulerService {
  private task: ScheduledTask | null = null;
  private isProcessing = false;

  /**
   * Start the cron job — runs every minute.
   */
  start(): void {
    if (this.task) {
      logger.warn('[SCHEDULER] Already running, skipping duplicate start');
      return;
    }

    this.task = cron.schedule('*/1 * * * *', () => {
      this.processScheduledMeetings();
    });

    logger.info('[SCHEDULER] Cron job started — checking every minute for scheduled meetings');
  }

  /**
   * Stop the cron job gracefully.
   */
  stop(): void {
    if (this.task) {
      this.task.stop();
      this.task = null;
      logger.info('[SCHEDULER] Cron job stopped');
    }
  }

  /**
   * Core logic: find meetings where status=SCHEDULED and scheduledAt <= now,
   * then create Recall bots and transition them to PENDING.
   */
  private async processScheduledMeetings(): Promise<void> {
    // Prevent overlapping runs
    if (this.isProcessing) {
      logger.debug('[SCHEDULER] Previous run still in progress, skipping');
      return;
    }

    this.isProcessing = true;

    try {
      const readyMeetings = await meetingService.getScheduledReady();

      if (readyMeetings.length === 0) {
        return;
      }

      logger.info(`[SCHEDULER] Found ${readyMeetings.length} meeting(s) ready to start`);

      for (const meeting of readyMeetings) {
        try {
          if (!meeting.meetingUrl) {
            logger.error('[SCHEDULER] Meeting has no URL, marking as FAILED', {
              meetingId: meeting.id,
            });
            await meetingService.updateStatus(meeting.id, 'FAILED');
            continue;
          }

          logger.info('[SCHEDULER] Creating Recall bot for scheduled meeting', {
            meetingId: meeting.id,
            meetingUrl: meeting.meetingUrl,
            scheduledAt: meeting.scheduledAt,
          });

          // Create the bot on Recall.ai — no joinAt since it should join immediately
          const bot = await recallService.createBot({
            meetingUrl: meeting.meetingUrl,
            botName: 'BrieflyAI Bot',
          });

          // Update meeting with bot ID and transition to PENDING
          await prisma.meeting.update({
            where: { id: meeting.id },
            data: {
              recallBotId: bot.id,
              status: 'PENDING',
            },
          });

          logger.info('[SCHEDULER] Bot created and meeting started', {
            meetingId: meeting.id,
            botId: bot.id,
          });
        } catch (error) {
          logger.error('[SCHEDULER] Failed to start scheduled meeting', {
            meetingId: meeting.id,
            error: (error as Error).message,
          });

          // Mark as failed so the cron doesn't retry indefinitely
          try {
            await meetingService.updateStatus(meeting.id, 'FAILED');
          } catch (updateError) {
            logger.error('[SCHEDULER] Failed to mark meeting as FAILED', {
              meetingId: meeting.id,
              error: (updateError as Error).message,
            });
          }
        }
      }
    } catch (error) {
      logger.error('[SCHEDULER] Error in processScheduledMeetings', {
        error: (error as Error).message,
      });
    } finally {
      this.isProcessing = false;
    }
  }
}

export const schedulerService = new SchedulerService();
