/**
 * Webhook Controller — Thin routing layer for Recall.ai webhooks.
 *
 * Responsibilities:
 *   • Verify Svix signature
 *   • Parse event + extract bot_id / meeting
 *   • Return 200 immediately
 *   • Delegate to TranscriptPipeline (recording/transcript events)
 *     or handle simple status updates inline
 *
 * This controller does NOT contain transcript fetching, processing, or
 * legacy fallbacks.  All orchestration lives in TranscriptPipeline.
 */

import { Request, Response, NextFunction } from 'express';
import { recallService } from '../services/recall.service';
import { meetingService } from '../services/meeting.service';
import { transcriptPipeline, WebhookData } from '../services/transcript.pipeline';
import { successResponse, errorResponse } from '../utils/response';
import logger from '../config/logger';
import config from '../config';

// ── Main handler ───────────────────────────────────────────────────────────

export const handleRecallWebhook = async (
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  const startTime = Date.now();

  try {
    // ── 1. Debug trace log ────────────────────────────────────────────────
    logger.info('[WEBHOOK] === RECEIVED ===', {
      timestamp: new Date().toISOString(),
      headers: {
        'svix-id': req.headers['svix-id'] || req.headers['webhook-id'],
        'svix-timestamp': req.headers['svix-timestamp'] || req.headers['webhook-timestamp'],
        'content-type': req.headers['content-type'],
      },
      body: JSON.stringify(req.body, null, 2),
    });

    // ── 2. Signature verification ─────────────────────────────────────────
    const svixSignature = (req.headers['svix-signature'] || req.headers['webhook-signature']) as string;
    const svixId = (req.headers['svix-id'] || req.headers['webhook-id']) as string;
    const svixTimestamp = (req.headers['svix-timestamp'] || req.headers['webhook-timestamp']) as string;

    if (config.recall.webhookSecret && svixSignature) {
      const payload = (req as any).rawBody || JSON.stringify(req.body);
      const headers = {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      };
      if (!recallService.verifyWebhookSignature(payload, headers)) {
        logger.warn('[WEBHOOK] Invalid signature — rejecting', { svixId });
        return errorResponse(res, 'Invalid signature', 401);
      }
      logger.info('[WEBHOOK] Signature verified');
    }

    // ── 3. Parse event ────────────────────────────────────────────────────
    // Real payload: { event: "...", data: { bot: { id: "..." }, ... } }
    const eventType: string = req.body?.event;
    const data: WebhookData = req.body?.data ?? {};
    const botId = data.bot?.id;    // always nested — no flat bot_id

    if (!botId) {
      logger.warn('[WEBHOOK] No bot_id in payload', { eventType });
      return successResponse(res, null, 'Webhook received — no bot_id');
    }

    logger.info('[WEBHOOK] Event parsed', {
      eventType, botId,
      statusCode: data.data?.code,
      transcriptId: data.transcript?.id,
      recordingId: data.recording?.id,
    });

    // ── 4. Return 200 immediately ─────────────────────────────────────────
    res.status(200).json({
      success: true,
      message: 'Webhook received',
      eventType,
      botId,
    });

    // ── 5. Async processing ───────────────────────────────────────────────
    setImmediate(async () => {
      try {
        await routeEvent(eventType, botId, data);
        logger.info('[WEBHOOK] Event processed', {
          eventType, botId,
          processingTime: `${Date.now() - startTime}ms`,
        });
      } catch (error) {
        logger.error('[WEBHOOK] Async processing failed', {
          eventType, botId,
          error: (error as Error).message,
        });
      }
    });

    return;
  } catch (error) {
    logger.error('[WEBHOOK] Unhandled error', {
      error: (error as Error).message,
      stack: (error as Error).stack,
    });
    return successResponse(res, null, 'Webhook received with error');
  }
};

// ── Event Router ───────────────────────────────────────────────────────────

async function routeEvent(
  eventType: string,
  botId: string,
  data: WebhookData,
): Promise<void> {
  const meeting = await meetingService.getByBotId(botId);

  if (!meeting) {
    logger.warn('[WEBHOOK] No meeting for bot_id', {
      eventType, botId,
      hint: 'Webhook may have arrived before DB insert',
    });
    return;
  }

  logger.info('[WEBHOOK] Meeting found', {
    meetingId: meeting.id, currentStatus: meeting.status,
    eventType, botId,
    transcriptId: data.transcript?.id,
    recordingId: data.recording?.id,
  });

  switch (eventType) {
    // ── Pipeline events ─────────────────────────────────────────────────
    case 'recording.done':
      await transcriptPipeline.handleRecordingDone(meeting.id, botId, data);
      break;

    case 'transcript.done':
      await transcriptPipeline.handleTranscriptDone(
        meeting.id, botId, data, meeting.status,
      );
      break;

    case 'transcript.failed':
      await transcriptPipeline.handleTranscriptFailed(meeting.id, botId, data);
      break;

    // ── Bot status changes ──────────────────────────────────────────────
    case 'bot.status_change':
    case 'bot.joining_call':
    case 'bot.in_waiting_room':
    case 'bot.in_call_not_recording':
    case 'bot.in_call_recording':
    case 'bot.call_ended':
      await handleBotStatusChange(meeting.id, botId, data);
      break;

    // ── Recording info (video URL / duration) ───────────────────────────
    case 'recording.ready':
    case 'bot.recording_done':
      await handleRecordingReady(meeting.id, data);
      break;

    // ── Bot lifecycle ───────────────────────────────────────────────────
    case 'bot.done':
      await handleBotDone(meeting.id, botId, data, meeting.status);
      break;

    case 'bot.fatal':
      logger.error('[WEBHOOK] bot.fatal', {
        meetingId: meeting.id, botId,
        subCode: data.data?.sub_code,
      });
      await meetingService.updateStatus(meeting.id, 'FAILED');
      break;

    default:
      logger.info('[WEBHOOK] Unhandled event', { eventType, botId });
  }
}

// ── Bot status change ──────────────────────────────────────────────────────

async function handleBotStatusChange(
  meetingId: string,
  botId: string,
  data: WebhookData,
): Promise<void> {
  // Per Recall docs: bot status events always carry code in data.data — NOT data.status
  const statusCode = data.data?.code;
  const subCode    = data.data?.sub_code;

  logger.info('[STATUS] Bot status change', { meetingId, botId, statusCode, subCode });

  switch (statusCode) {
    case 'joining_call':
    case 'in_waiting_room':
    case 'in_call_not_recording':
      // State machine will reject if already past PENDING
      await meetingService.updateStatus(meetingId, 'PENDING');
      break;

    case 'in_call_recording':
      await meetingService.updateStatus(meetingId, 'RECORDING');
      logger.info('[STATUS] Meeting is now RECORDING', { meetingId });
      break;

    case 'call_ended':
      logger.info('[STATUS] Call ended — awaiting recording.done', { meetingId });
      break;

    case 'done':
      await handleBotDone(meetingId, botId, data, undefined);
      break;

    case 'fatal':
      await meetingService.updateStatus(meetingId, 'FAILED');
      logger.error('[STATUS] Bot fatal error', { meetingId, botId, subCode });
      break;

    default:
      logger.info('[STATUS] Unhandled status code', { meetingId, statusCode });
  }
}

// ── Bot done ───────────────────────────────────────────────────────────────

/**
 * Bot exited the meeting.  Mark as COMPLETED if still in PENDING / RECORDING.
 * The state machine will silently reject if already past COMPLETED.
 *
 * Certain sub-codes indicate the bot never recorded → mark FAILED immediately.
 */
async function handleBotDone(
  meetingId: string,
  botId: string,
  data: WebhookData,
  currentStatus: string | undefined,
): Promise<void> {
  // Per Recall docs: sub_code is always in data.data for bot events
  const subCode = data.data?.sub_code;

  // Sub-codes that mean "no recording was produced"
  const NO_RECORDING_SUBCODES = new Set([
    'timeout_exceeded_waiting_room',
    'call_ended_by_platform_waiting_room_timeout',
    'recording_permission_denied',
    'noone_joined',
    'noone_joined_timeout',
  ]);

  logger.info('[BOT-DONE] Bot finished', {
    meetingId, botId, subCode, currentStatus,
  });

  // If the bot never produced a recording, go straight to FAILED
  if (subCode && NO_RECORDING_SUBCODES.has(subCode)) {
    logger.warn('[BOT-DONE] No recording produced — FAILED', { meetingId, subCode });
    await meetingService.updateStatus(meetingId, 'FAILED');
    return;
  }

  // Otherwise mark COMPLETED (state machine rejects if already past)
  await meetingService.updateStatus(meetingId, 'COMPLETED');
  logger.info('[BOT-DONE] Meeting → COMPLETED', { meetingId, subCode });
}

// ── Recording ready (video URL / duration) ─────────────────────────────────

async function handleRecordingReady(
  meetingId: string,
  data: WebhookData,
): Promise<void> {
  const updates: { videoUrl?: string; duration?: number } = {};

  if (data.video_url) {
    updates.videoUrl = data.video_url;
  }
  if (data.recording_info?.duration) {
    updates.duration = Math.round(data.recording_info.duration);
  }

  if (Object.keys(updates).length > 0) {
    await meetingService.update(meetingId, updates);
    logger.info('[RECORDING] Updated meeting', { meetingId, ...updates });
  }
}
