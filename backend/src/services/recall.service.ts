/**
 * RecallService — Pure API-layer for Recall.ai
 *
 * Responsibilities:
 *   • Create / manage bots
 *   • Trigger async transcription  (POST /recording/{id}/create_transcript/)
 *   • Fetch transcript metadata    (GET  /transcript/{id}/)
 *   • Download transcript JSON     (download_url)
 *   • Fetch recording artifact     (GET  /recording/{id}/)
 *   • Verify webhook signatures    (Svix)
 *
 * This class does NOT contain business logic — no status updates, no DB writes,
 * no AI processing.  Those belong in TranscriptPipeline / MeetingService.
 */

import config from '../config';
import logger from '../config/logger';
import crypto from 'crypto';

// ── Interfaces ─────────────────────────────────────────────────────────────

interface CreateBotParams {
  meetingUrl: string;
  botName?: string;
  joinAt?: Date;
}

interface RecallBot {
  id: string;
  video_url: string | null;
  // Per Recall API docs: status_changes is an ARRAY, current status is the last element
  status_changes: {
    code: string;
    message: string | null;
    created_at: string;
    sub_code: string | null;
  }[];
  // Convenience getter (we'll compute this)
  status?: {
    code: string;
    message: string | null;
  };
  meeting_url: string;
  bot_name: string;
}

/**
 * Full bot details returned by GET /bot/{id}/
 * Includes recordings with media_shortcuts (transcripts, video, etc.)
 */
export interface BotDetails extends RecallBot {
  recordings: BotRecording[];
}

export interface BotRecording {
  id: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  status: {
    code: 'processing' | 'done' | 'failed' | 'deleted';
    sub_code: string | null;
    updated_at: string;
  };
  media_shortcuts: {
    transcript?: {
      id: string;
      status: {
        code: 'processing' | 'done' | 'failed' | 'deleted';
        sub_code: string | null;
        updated_at: string;
      };
      data: {
        download_url: string | null;
      };
    } | null;
    video_mixed?: {
      id: string;
      data: {
        download_url: string | null;
      };
    } | null;
  };
}

/**
 * Async transcript format returned by Recall's download_url.
 * Matches the official sample-app TranscriptPartSchema.
 */
export interface AsyncTranscriptPart {
  participant: {
    id: number | null;
    name: string | null;
    is_host: boolean | null;
    platform: string | null;
    extra_data: unknown;
    email?: string | null;
  };
  words: Array<{
    text: string;
    start_timestamp?: { relative: number; absolute?: string | null } | null;
    end_timestamp?: { relative: number; absolute?: string | null } | null;
  }>;
}

/**
 * Recording artifact from GET /recording/{id}/
 */
interface RecordingArtifact {
  id: string;
  created_at: string;
  started_at: string;
  completed_at?: string;
  status: {
    code: 'processing' | 'done' | 'failed' | 'deleted';
    sub_code: string | null;
    updated_at: string;
  };
  media_shortcuts: {
    transcript: {
      id: string;
      created_at: string;
      status: {
        code: 'processing' | 'done' | 'failed' | 'deleted';
        sub_code: string | null;
        updated_at: string;
      };
      data: {
        download_url: string | null;
        provider_data_download_url?: string | null;
      };
      diarization: {
        use_separate_streams_when_available: boolean;
      } | null;
      provider: unknown;
    } | null;
  };
}

/**
 * Shared transcript-artifact shape used by:
 *   POST /recording/{id}/create_transcript/
 *   GET  /transcript/{id}/
 */
export interface TranscriptArtifact {
  id: string;
  recording: {
    id: string;
    metadata: Record<string, unknown> | null;
  };
  created_at: string;
  status: {
    code: 'processing' | 'done' | 'failed' | 'deleted';
    sub_code: string | null;
    updated_at: string;
  };
  metadata: Record<string, unknown>;
  data: {
    download_url: string | null;
    provider_data_download_url: string | null;
  };
  diarization: {
    use_separate_streams_when_available: boolean;
  } | null;
  provider: Record<string, unknown>;
}

/**
 * Processed transcript ready for DB storage.
 */
export interface ProcessedTranscript {
  fullText: string;
  segments: {
    speaker: string;
    text: string;
    startTime: number;
    endTime: number;
  }[];
  speakers: string[];
}

// ── Service ────────────────────────────────────────────────────────────────

class RecallService {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  readonly region: string;

  constructor() {
    this.region = config.recall.region;
    this.baseUrl = `https://${this.region}.recall.ai/api/v1`;
    this.headers = {
      'Authorization': `Token ${config.recall.apiKey}`,
      'Content-Type': 'application/json',
    };

    logger.info(`[RECALL] Service initialised`, {
      region: this.region,
      baseUrl: this.baseUrl,
    });
  }

  // ── Bot Management ─────────────────────────────────────────────────────

  async createBot(params: CreateBotParams): Promise<RecallBot> {
    const { meetingUrl, botName = 'BrieflyAI Bot', joinAt } = params;

    const body: Record<string, unknown> = {
      meeting_url: meetingUrl,
      bot_name: botName,
      recording_config: { video_mixed_layout: 'gallery_view_v2' },
      automatic_leave: {
        everyone_left_timeout: { timeout: 10, activate_after: 30 },
        waiting_room_timeout: 300,
        noone_joined_timeout: 600,
        in_call_not_recording_timeout: 600,
        recording_permission_denied_timeout: 60,
        silence_detection: { timeout: 900, activate_after: 300 },
        bot_detection: {
          using_participant_events: { timeout: 300, activate_after: 600 },
          using_participant_names: {
            matches: [
              'bot', 'notetaker', 'recorder', 'briefly',
              'otter', 'fireflies', 'grain', 'fathom',
            ],
            timeout: 300,
            activate_after: 600,
          },
        },
      },
    };

    if (joinAt) body.join_at = joinAt.toISOString();

    const response = await fetch(`${this.baseUrl}/bot/`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({})) as { detail?: string };
      logger.error('[RECALL] createBot FAILED', {
        httpStatus: response.status,
        region: this.region,
        detail: err.detail,
      });
      throw new Error(`createBot: ${err.detail || response.statusText}`);
    }

    const bot = await response.json() as RecallBot;
    logger.info('[RECALL] Bot created', { botId: bot.id, region: this.region });
    return bot;
  }

  async getBotStatus(botId: string): Promise<RecallBot | null> {
    try {
      const response = await fetch(`${this.baseUrl}/bot/${botId}/`, {
        method: 'GET',
        headers: this.headers,
      });
      if (response.status >= 400 && response.status < 500) return null;
      if (!response.ok) throw new Error(`getBotStatus: ${response.statusText}`);
      const bot = await response.json() as RecallBot;

      // Compute current status from status_changes array (last element is current)
      if (bot.status_changes && bot.status_changes.length > 0) {
        const current = bot.status_changes[bot.status_changes.length - 1];
        bot.status = { code: current.code, message: current.message };
      }

      return bot;
    } catch (error) {
      logger.error('[RECALL] getBotStatus error', { botId, error: (error as Error).message });
      return null;
    }
  }

  /**
   * GET /bot/{id}/ — returns full bot details including recordings with transcripts.
   * Use this when you need to check recording/transcript status.
   */
  async getBotDetails(botId: string): Promise<BotDetails | null> {
    try {
      logger.info('[RECALL] getBotDetails', { botId, region: this.region });
      const response = await fetch(`${this.baseUrl}/bot/${botId}/`, {
        method: 'GET',
        headers: this.headers,
      });
      if (response.status >= 400 && response.status < 500) {
        logger.warn('[RECALL] getBotDetails — bot not found', { botId, status: response.status });
        return null;
      }
      if (!response.ok) throw new Error(`getBotDetails: ${response.statusText}`);
      const details = await response.json() as BotDetails;

      // Compute current status from status_changes array (last element is current)
      if (details.status_changes && details.status_changes.length > 0) {
        const current = details.status_changes[details.status_changes.length - 1];
        details.status = { code: current.code, message: current.message };
      }

      logger.info('[RECALL] getBotDetails OK', {
        botId,
        statusCode: details.status?.code,
        recordingCount: details.recordings?.length ?? 0,
      });
      return details;
    } catch (error) {
      logger.error('[RECALL] getBotDetails error', { botId, error: (error as Error).message });
      return null;
    }
  }

  async removeBot(botId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/bot/${botId}/leave_call/`, {
      method: 'POST',
      headers: this.headers,
    });
    if (!response.ok) throw new Error(`removeBot: ${response.statusText}`);
    logger.info('[RECALL] Bot removed', { botId });
  }

  // ── Async Transcription API ────────────────────────────────────────────

  /**
   * POST /recording/{recordingId}/create_transcript/
   *
   * Triggers async transcription for a finished recording.
   */
  async createAsyncTranscript(recordingId: string): Promise<TranscriptArtifact> {
    logger.info('[RECALL] createAsyncTranscript', { recordingId, region: this.region });

    const response = await fetch(
      `${this.baseUrl}/recording/${recordingId}/create_transcript/`,
      {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify({
          provider: { recallai_async: { language_code: 'en' } },
          diarization: { use_separate_streams_when_available: true },
        }),
      },
    );

    const responseBody = await response.text();

    if (!response.ok) {
      logger.error('[RECALL] createAsyncTranscript FAILED', {
        recordingId,
        region: this.region,
        httpStatus: response.status,
        responseBody,
      });
      throw new Error(`createAsyncTranscript: HTTP ${response.status} — ${responseBody}`);
    }

    const result = JSON.parse(responseBody) as TranscriptArtifact;
    logger.info('[RECALL] createAsyncTranscript OK', {
      recordingId,
      transcriptId: result.id,
      statusCode: result.status.code,
      region: this.region,
    });
    return result;
  }

  /**
   * GET /transcript/{transcriptId}/
   */
  async getTranscriptById(transcriptId: string): Promise<TranscriptArtifact> {
    logger.info('[RECALL] getTranscriptById', { transcriptId, region: this.region });

    const response = await fetch(`${this.baseUrl}/transcript/${transcriptId}/`, {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error('[RECALL] getTranscriptById FAILED', {
        transcriptId, httpStatus: response.status, body, region: this.region,
      });
      throw new Error(`getTranscriptById: HTTP ${response.status}`);
    }

    const result = await response.json() as TranscriptArtifact;
    logger.info('[RECALL] getTranscriptById OK', {
      transcriptId,
      statusCode: result.status.code,
      hasDownloadUrl: !!result.data.download_url,
    });
    return result;
  }

  /**
   * Download transcript JSON from the pre-signed download_url.
   * Validates shape: must be a JSON array.
   */
  async downloadTranscript(downloadUrl: string): Promise<AsyncTranscriptPart[]> {
    logger.info('[RECALL] downloadTranscript starting');

    const response = await fetch(downloadUrl, { method: 'GET' });
    if (!response.ok) {
      throw new Error(`downloadTranscript: HTTP ${response.status} ${response.statusText}`);
    }

    const json = await response.json();

    if (!Array.isArray(json)) {
      logger.error('[RECALL] downloadTranscript: response is not an array', { type: typeof json });
      throw new Error('downloadTranscript: expected JSON array');
    }

    logger.info('[RECALL] downloadTranscript OK', { partCount: json.length });
    return json as AsyncTranscriptPart[];
  }

  /**
   * GET /recording/{recordingId}/
   */
  async getRecordingArtifact(recordingId: string): Promise<RecordingArtifact> {
    logger.info('[RECALL] getRecordingArtifact', { recordingId });

    const response = await fetch(`${this.baseUrl}/recording/${recordingId}/`, {
      method: 'GET',
      headers: this.headers,
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error('[RECALL] getRecordingArtifact FAILED', {
        recordingId, httpStatus: response.status, body,
      });
      throw new Error(`getRecordingArtifact: HTTP ${response.status}`);
    }

    return await response.json() as RecordingArtifact;
  }

  // ── Webhook Signature ─────────────────────────────────────────────────

  verifyWebhookSignature(payload: string, headers: Record<string, string>): boolean {
    try {
      const secret = config.recall.webhookSecret;
      const msgId = headers['svix-id'] || headers['webhook-id'];
      const msgTimestamp = headers['svix-timestamp'] || headers['webhook-timestamp'];
      const msgSignature = headers['svix-signature'] || headers['webhook-signature'];

      if (!secret || !msgId || !msgTimestamp || !msgSignature) {
        logger.warn('[RECALL] Missing webhook verification params');
        return false;
      }

      const prefix = 'whsec_';
      const base64Part = secret.startsWith(prefix) ? secret.slice(prefix.length) : secret;
      const key = Buffer.from(base64Part, 'base64');

      const toSign = `${msgId}.${msgTimestamp}.${payload}`;
      const expectedSig = crypto.createHmac('sha256', key).update(toSign).digest('base64');

      for (const versionedSig of msgSignature.split(' ')) {
        const [version, signature] = versionedSig.split(',');
        if (version !== 'v1') continue;
        try {
          const sigBuf = Buffer.from(signature, 'base64');
          const expBuf = Buffer.from(expectedSig, 'base64');
          if (sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)) {
            return true;
          }
        } catch { continue; }
      }

      logger.warn('[RECALL] No matching webhook signature');
      return false;
    } catch (error) {
      logger.error('[RECALL] Signature verification error', { error: (error as Error).message });
      return false;
    }
  }
}

export const recallService = new RecallService();
