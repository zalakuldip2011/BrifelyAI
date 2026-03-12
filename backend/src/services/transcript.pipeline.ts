/**
 * TranscriptPipeline — Orchestrates the async transcription lifecycle.
 *
 * This class owns all business logic between a Recall webhook event and the
 * final AI-processed meeting.  It coordinates RecallService (API), MeetingService
 * (DB) and ProcessingService (AI) while enforcing idempotency.
 *
 * Pipeline:
 *   recording.done  →  handleRecordingDone()
 *   transcript.done →  handleTranscriptDone()
 *   transcript.failed → handleTranscriptFailed()
 */

import { recallService, AsyncTranscriptPart, ProcessedTranscript } from './recall.service';
import { meetingService } from './meeting.service';
import { processingService } from './processing.service';
import logger from '../config/logger';

// ── Idempotency guards (in-memory, per-process) ───────────────────────────
const transcriptCreationInProgress = new Set<string>();   // keyed by recordingId
const transcriptFetchInProgress = new Set<string>();       // keyed by transcriptId

class TranscriptPipeline {

  // ── recording.done ──────────────────────────────────────────────────────

  /**
   * Called when `recording.done` webhook fires.
   *
   * Steps:
   *   1. Extract recordingId from webhook payload
   *   2. Guard: idempotency (recordingId already being processed)
   *   3. POST /recording/{id}/create_transcript/
   *   4. meeting.status → PROCESSING
   */
  async handleRecordingDone(
    meetingId: string,
    botId: string,
    data: WebhookData,
  ): Promise<void> {
    const recordingId = data?.recording?.id;

    logger.info('[PIPELINE] recording.done received', {
      meetingId, botId, recordingId, region: recallService.region,
    });

    if (!recordingId) {
      logger.error('[PIPELINE] recording.done — missing recordingId', {
        meetingId, botId, dataKeys: data ? Object.keys(data) : [],
      });
      return;
    }

    // Idempotency: one createAsyncTranscript per recordingId
    if (transcriptCreationInProgress.has(recordingId)) {
      logger.warn('[PIPELINE] recording.done — already in progress', { recordingId, meetingId });
      return;
    }

    try {
      transcriptCreationInProgress.add(recordingId);

      const transcriptJob = await recallService.createAsyncTranscript(recordingId);
      await meetingService.updateStatus(meetingId, 'PROCESSING');

      logger.info('[PIPELINE] recording.done → PROCESSING', {
        meetingId, recordingId, transcriptId: transcriptJob.id,
      });

      // Capture video URL if present
      if (data?.video_url) {
        await meetingService.update(meetingId, { videoUrl: data.video_url });
      }
    } catch (error) {
      logger.error('[PIPELINE] recording.done — createAsyncTranscript failed', {
        meetingId, recordingId, error: (error as Error).message,
      });
      await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
    } finally {
      transcriptCreationInProgress.delete(recordingId);
    }
  }

  // ── transcript.done ─────────────────────────────────────────────────────

  /**
   * Called when `transcript.done` webhook fires.
   *
   * Steps:
   *   1. Extract transcriptId, resolve download_url (3 approaches)
   *   2. Guard: idempotency (transcriptId already being fetched + DB check)
   *   3. Download transcript JSON
   *   4. Validate: must be non-empty array
   *   5. Process into structured format
   *   6. Store in DB → meeting.status → TRANSCRIBED
   *   7. Trigger AI processing → meeting.status → PROCESSED
   */
  async handleTranscriptDone(
    meetingId: string,
    botId: string,
    data: WebhookData,
    currentStatus: string,
  ): Promise<void> {
    // Real transcript.done payload: data.transcript = { id, metadata }
    // There is NO download_url in the webhook — must fetch via GET /transcript/{id}/
    const transcriptId = data?.transcript?.id;
    const recordingId  = data?.recording?.id;

    logger.info('[PIPELINE] transcript.done received', {
      meetingId, botId, transcriptId, recordingId, currentStatus,
      note: 'download_url not in webhook — will fetch from API',
      region: recallService.region,
    });

    // Skip if already past TRANSCRIBED
    if (currentStatus === 'TRANSCRIBED' || currentStatus === 'PROCESSED') {
      logger.info('[PIPELINE] transcript.done — already processed, skip', { meetingId, currentStatus });
      return;
    }

    if (!transcriptId) {
      logger.error('[PIPELINE] transcript.done — missing transcriptId', {
        meetingId, botId, dataKeys: data ? Object.keys(data) : [],
      });
      return;
    }

    // Idempotency: one fetch per transcriptId
    if (transcriptFetchInProgress.has(transcriptId)) {
      logger.warn('[PIPELINE] transcript.done — already in progress', { transcriptId, meetingId });
      return;
    }

    // DB-level idempotency: if transcript already stored, skip
    if (await meetingService.hasTranscript(meetingId)) {
      logger.info('[PIPELINE] transcript.done — transcript already in DB, skip', { meetingId });
      return;
    }

    try {
      transcriptFetchInProgress.add(transcriptId);

      // ── Resolve download_url (3 strategies) ─────────────────────────────
      // download_url never comes from the webhook — resolveDownloadUrl starts
      // at strategy 2 (GET /transcript/{id}/) → strategy 3 (recording artifact)
      const downloadUrl = await this.resolveDownloadUrl(
        transcriptId,
        undefined,      // no directUrl from webhook
        recordingId,
      );

      if (!downloadUrl) {
        logger.error('[PIPELINE] transcript.done — no download_url from any source', {
          meetingId, transcriptId,
        });
        await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
        return;
      }

      // ── Download ───────────────────────────────────────────────────────
      logger.info('[PIPELINE] Downloading transcript', {
        transcriptId, downloadUrl: downloadUrl.substring(0, 80),
      });

      const rawParts = await recallService.downloadTranscript(downloadUrl);

      // ── Validate ──────────────────────────────────────────────────────
      if (!rawParts || rawParts.length === 0) {
        logger.error('[PIPELINE] transcript.done — downloaded transcript is empty', {
          meetingId, transcriptId,
        });
        await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
        return;
      }

      logger.info('[PIPELINE] Transcript downloaded', {
        meetingId, transcriptId, segmentCount: rawParts.length,
      });

      // ── Process ───────────────────────────────────────────────────────
      const processed = this.processAsyncTranscript(rawParts);

      if (!processed.fullText || processed.segments.length === 0) {
        logger.error('[PIPELINE] transcript.done — processed transcript is empty', {
          meetingId, transcriptId,
        });
        await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
        return;
      }

      logger.info('[PIPELINE] Transcript processed', {
        meetingId, transcriptId,
        fullTextLength: processed.fullText.length,
        segmentCount: processed.segments.length,
        speakerCount: processed.speakers.length,
      });

      // ── Store ─────────────────────────────────────────────────────────
      await meetingService.storeTranscriptWithTimestamp(meetingId, processed);

      logger.info('[PIPELINE] transcript.done → TRANSCRIBED', { meetingId, transcriptId });

      // ── AI Processing (fire-and-forget) ───────────────────────────────
      this.triggerAIProcessing(meetingId);

    } catch (error) {
      logger.error('[PIPELINE] transcript.done FAILED', {
        meetingId, transcriptId, error: (error as Error).message,
      });
      await meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
    } finally {
      transcriptFetchInProgress.delete(transcriptId);
    }
  }

  // ── transcript.failed ───────────────────────────────────────────────────

  /**
   * Called when `transcript.failed` webhook fires.
   * Marks meeting FAILED immediately — no fallback.
   */
  async handleTranscriptFailed(
    meetingId: string,
    botId: string,
    data: WebhookData,
  ): Promise<void> {
    const transcriptId = data?.transcript?.id;

    logger.error('[PIPELINE] transcript.failed', {
      meetingId, botId, transcriptId,
      statusCode: data?.data?.code,
      subCode: data?.data?.sub_code,
      region: recallService.region,
    });

    await meetingService.updateStatus(meetingId, 'FAILED');
    logger.info('[PIPELINE] transcript.failed → FAILED', { meetingId });
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  /**
   * Resolve the download URL through up to 3 strategies:
   *   1. Direct URL from webhook payload
   *   2. GET /transcript/{id}/  →  data.download_url
   *   3. GET /recording/{id}/   →  media_shortcuts.transcript.data.download_url
   */
  private async resolveDownloadUrl(
    transcriptId: string,
    directUrl: string | undefined,
    recordingId: string | undefined,
  ): Promise<string | undefined> {
    if (directUrl) return directUrl;

    // Strategy 2: via transcript artifact
    try {
      const artifact = await recallService.getTranscriptById(transcriptId);
      if (artifact.data.download_url) return artifact.data.download_url;
    } catch (e) {
      logger.warn('[PIPELINE] resolveDownloadUrl strategy 2 failed', {
        transcriptId, error: (e as Error).message,
      });
    }

    // Strategy 3: via recording artifact media_shortcuts
    if (recordingId) {
      try {
        const recording = await recallService.getRecordingArtifact(recordingId);
        const url = recording.media_shortcuts?.transcript?.data?.download_url;
        if (url) return url;
      } catch (e) {
        logger.warn('[PIPELINE] resolveDownloadUrl strategy 3 failed', {
          recordingId, error: (e as Error).message,
        });
      }
    }

    return undefined;
  }

  /**
   * Convert raw AsyncTranscriptPart[] into ProcessedTranscript.
   * Merges consecutive same-speaker segments (matches Recall sample app logic).
   */
  processAsyncTranscript(parts: AsyncTranscriptPart[]): ProcessedTranscript {
    const speakers = new Set<string>();
    const segments: ProcessedTranscript['segments'] = [];
    let fullText = '';

    // Merge consecutive parts from the same speaker
    const merged: AsyncTranscriptPart[] = [];
    let unknownCounter = 0;
    for (const part of parts) {
      const words = Array.isArray(part.words) ? part.words : [];
      if (words.length === 0) continue;   // skip truly empty segments, but NEVER skip for missing speaker

      // Fallback speaker name — never drop a segment because the name is missing
      const rawName = part.participant?.name;
      const speakerName = rawName && rawName.trim().length > 0
        ? rawName.trim()
        : `Speaker ${part.participant?.id ?? ++unknownCounter}`;

      // Ensure participant has a name for downstream merging
      if (!part.participant) {
        (part as any).participant = { id: null, name: speakerName, is_host: null, platform: null, extra_data: null };
      } else if (!rawName || rawName.trim().length === 0) {
        part.participant.name = speakerName;
      }

      const key = part.participant.id ?? speakerName;
      const last = merged[merged.length - 1];
      const lastKey = last ? (last.participant.id ?? last.participant.name) : null;

      if (last && key === lastKey) {
        last.words.push(...words);
      } else {
        merged.push({ ...part, words: [...words] });
      }
    }

    for (const part of merged) {
      const speakerName = part.participant?.name || `Speaker ${part.participant?.id || 'Unknown'}`;
      speakers.add(speakerName);

      const text = part.words.map(w => w.text).join(' ').trim();
      if (!text) continue;

      const firstWord = part.words.find(w => w.start_timestamp);
      const lastWord = [...part.words].reverse().find(w => w.end_timestamp);

      segments.push({
        speaker: speakerName,
        text,
        startTime: firstWord?.start_timestamp?.relative ?? 0,
        endTime: lastWord?.end_timestamp?.relative ?? 0,
      });

      fullText += `${speakerName}: ${text}\n`;
    }

    return {
      fullText: fullText.trim(),
      segments,
      speakers: Array.from(speakers),
    };
  }

  /**
   * Fire-and-forget AI processing with a safety timeout.
   * If AI processing takes longer than AI_PROCESSING_TIMEOUT_MS, mark meeting FAILED.
   */
  private triggerAIProcessing(meetingId: string): void {
    const AI_PROCESSING_TIMEOUT_MS = 120_000; // 2 minutes max for AI processing

    logger.info('[PIPELINE] Triggering AI processing', { meetingId });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('AI processing timed out after 2 minutes')), AI_PROCESSING_TIMEOUT_MS);
    });

    Promise.race([
      processingService.processMeetingFromTranscript(meetingId),
      timeoutPromise,
    ])
      .then(result => {
        if (result.success) {
          logger.info('[PIPELINE] AI processing complete', {
            meetingId,
            summary: result.summary?.substring(0, 100),
            actionsCount: result.actionsCount,
            decisionsCount: result.decisionsCount,
          });
        } else {
          logger.error('[PIPELINE] AI processing returned failure', {
            meetingId, error: result.error,
          });
          // Ensure meeting is marked FAILED if AI returned a failure
          meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
        }
      })
      .catch(error => {
        logger.error('[PIPELINE] AI processing threw', {
          meetingId, error: (error as Error).message,
        });
        // Ensure meeting is marked FAILED on any error (including timeout)
        meetingService.updateStatus(meetingId, 'FAILED').catch(() => {});
      });
  }

  // ── Polling-based transcript fetching (webhook fallback) ────────────────

  /**
   * Poll for transcript and process it.
   * This is a fallback for when webhooks aren't working (e.g., localhost dev).
   *
   * Flow:
   *   1. Get bot details from Recall to find recording ID
   *   2. Check if transcript exists on the recording
   *   3. If no transcript, create async transcript job
   *   4. Poll transcript status until done
   *   5. Download and process transcript
   *
   * Returns: { success: boolean; message: string; status?: string }
   */
  async pollAndFetchTranscript(
    meetingId: string,
    botId: string,
  ): Promise<{ success: boolean; message: string; status?: string }> {
    logger.info('[POLL] Starting polling-based transcript fetch', { meetingId, botId });

    // Check if already processed
    if (await meetingService.hasTranscript(meetingId)) {
      return { success: true, message: 'Transcript already exists in database', status: 'exists' };
    }

    // Step 1: Get bot details to find recording
    const botDetails = await recallService.getBotDetails(botId);
    if (!botDetails) {
      return { success: false, message: 'Bot not found on Recall', status: 'bot_not_found' };
    }

    if (botDetails.status?.code !== 'done') {
      return {
        success: false,
        message: `Bot is not done yet. Current status: ${botDetails.status?.code}`,
        status: 'bot_not_done',
      };
    }

    // Step 2: Get the recording
    const recordings = botDetails.recordings || [];
    if (recordings.length === 0) {
      return { success: false, message: 'No recordings found for this bot', status: 'no_recordings' };
    }

    const recording = recordings[0];
    const recordingId = recording.id;

    if (recording.status?.code !== 'done') {
      return {
        success: false,
        message: `Recording is not done yet. Status: ${recording.status?.code}`,
        status: 'recording_not_done',
      };
    }

    logger.info('[POLL] Found recording', { meetingId, recordingId, recordingStatus: recording.status?.code });

    // Step 3: Check if transcript already exists on the recording
    let transcriptInfo = recording.media_shortcuts?.transcript;
    let transcriptId = transcriptInfo?.id;

    // Step 4: If no transcript, create one
    if (!transcriptId) {
      logger.info('[POLL] No transcript exists, creating async transcript', { meetingId, recordingId });

      // Idempotency check
      if (transcriptCreationInProgress.has(recordingId)) {
        return { success: false, message: 'Transcript creation already in progress', status: 'in_progress' };
      }

      try {
        transcriptCreationInProgress.add(recordingId);
        const transcriptJob = await recallService.createAsyncTranscript(recordingId);
        transcriptId = transcriptJob.id;
        await meetingService.updateStatus(meetingId, 'PROCESSING');
        logger.info('[POLL] Async transcript created', { meetingId, recordingId, transcriptId });
      } catch (error) {
        logger.error('[POLL] createAsyncTranscript failed', {
          meetingId, recordingId, error: (error as Error).message,
        });
        return { success: false, message: `Failed to create transcript: ${(error as Error).message}`, status: 'create_failed' };
      } finally {
        transcriptCreationInProgress.delete(recordingId);
      }
    }

    // Step 5: Poll for transcript completion
    logger.info('[POLL] Polling for transcript completion', { meetingId, transcriptId });

    const maxAttempts = 30; // 30 attempts × 5 seconds = 2.5 minutes max
    const pollInterval = 5000; // 5 seconds

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const transcript = await recallService.getTranscriptById(transcriptId!);

        if (transcript.status.code === 'done' && transcript.data.download_url) {
          logger.info('[POLL] Transcript ready, downloading', { meetingId, transcriptId, attempt });

          // Step 6: Download and process
          const rawParts = await recallService.downloadTranscript(transcript.data.download_url);

          if (!rawParts || rawParts.length === 0) {
            logger.error('[POLL] Downloaded transcript is empty — marking FAILED', { meetingId, transcriptId });
            await meetingService.updateStatus(meetingId, 'FAILED');
            return { success: false, message: 'Transcript downloaded but is empty', status: 'empty_transcript' };
          }

          const processed = this.processAsyncTranscript(rawParts);

          if (!processed.fullText || processed.segments.length === 0) {
            logger.error('[POLL] Processed transcript is empty — marking FAILED', { meetingId, transcriptId });
            await meetingService.updateStatus(meetingId, 'FAILED');
            return { success: false, message: 'Transcript processed but resulted in empty content', status: 'processing_failed' };
          }

          // Step 7: Store in DB
          await meetingService.storeTranscriptWithTimestamp(meetingId, processed);

          logger.info('[POLL] Transcript stored successfully', {
            meetingId,
            transcriptId,
            segmentCount: processed.segments.length,
            speakerCount: processed.speakers.length,
          });

          // Step 8: Trigger AI processing
          this.triggerAIProcessing(meetingId);

          return { success: true, message: 'Transcript fetched and processed successfully', status: 'completed' };
        }

        if (transcript.status.code === 'failed') {
          await meetingService.updateStatus(meetingId, 'FAILED');
          return {
            success: false,
            message: `Transcript failed: ${transcript.status.sub_code || 'unknown error'}`,
            status: 'transcript_failed',
          };
        }

        // Still processing, wait and retry
        if (attempt < maxAttempts) {
          logger.info('[POLL] Transcript still processing', { meetingId, transcriptId, attempt, maxAttempts });
          await this.sleep(pollInterval);
        }
      } catch (error) {
        logger.warn('[POLL] Error polling transcript', {
          meetingId, transcriptId, attempt, error: (error as Error).message,
        });
        if (attempt < maxAttempts) {
          await this.sleep(pollInterval);
        }
      }
    }

    // Polling exhausted — mark FAILED so frontend stops retrying
    logger.error('[POLL] Transcript polling timed out — marking FAILED', { meetingId, transcriptId });
    await meetingService.updateStatus(meetingId, 'FAILED');

    return {
      success: false,
      message: 'Transcript processing timed out. Please try again later.',
      status: 'timeout',
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ── Webhook payload shape ─────────────────────────────────────────────────
//
// Derived from the actual Recall webhook payloads, e.g. transcript.done:
// {
//   "event": "transcript.done",
//   "data": {
//     "bot":        { "id": "<uuid>", "metadata": {} },
//     "data":       { "code": "done", "sub_code": null, "updated_at": "..." },
//     "recording":  { "id": "<uuid>", "metadata": {} },
//     "transcript": { "id": "<uuid>", "metadata": {} }   ← NO download_url here
//   }
// }
//
// NOTE: download_url is NOT present in the transcript.done webhook payload.
//       It is fetched separately via GET /transcript/{id}/.
// Re-exported so the webhook controller doesn't need its own copy.
export interface WebhookData {
  // Bot identifier — always nested as data.bot.id in real payloads
  bot?: { id: string; metadata?: Record<string, unknown> };

  // Inner "data" object present in ALL Recall webhook events.
  // Per official docs, bot status code is ALWAYS here (data.data.code),
  // never at a flat data.status field.
  data?: { code: string; sub_code?: string | null; updated_at?: string };

  // Recording info — transcript.done and recording.done include this
  recording?: { id: string; metadata?: Record<string, unknown> };

  // Transcript info — transcript.done includes id only (NO download_url)
  transcript?: { id: string; metadata?: Record<string, unknown> };

  // Present only in recording.ready / bot.recording_done
  video_url?: string;
  recording_info?: { duration?: number };
}

export const transcriptPipeline = new TranscriptPipeline();
