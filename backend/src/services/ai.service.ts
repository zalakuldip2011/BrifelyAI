import OpenAI from 'openai';
import Groq from 'groq-sdk';
import config from '../config';
import logger from '../config/logger';
import { ProcessedTranscript } from './recall.service';
import { aiProcessingOutputSchema } from '../validators/meeting.validator';

// ── AI Provider Setup ──────────────────────────────────────────────────────
// Groq is PRIMARY (fast + user has working key). OpenAI is FALLBACK.
const groq = config.groq.apiKey
  ? new Groq({ apiKey: config.groq.apiKey })
  : null;

const openai = config.openai.apiKey
  ? new OpenAI({ apiKey: config.openai.apiKey })
  : null;

type AIProvider = 'groq' | 'openai';

// ── Constants ──────────────────────────────────────────────────────────────
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;
const GROQ_MODEL = 'llama-3.3-70b-versatile';  // Best Groq model for structured output
const OPENAI_MODEL = 'gpt-4o-mini';
const AI_TEMPERATURE = 0.3;

export interface MeetingSummary {
  executiveSummary: string;
  keyPoints: string[];
  risks: string[];
  opportunities: string[];
}

export interface ActionItem {
  task: string;
  owner: string | null;
  deadline: string | null;
  confidence: number;
  context: string;
  priority?: 'high' | 'medium' | 'low';
}

export interface Decision {
  decision: string;
  context: string;
  participants: string[];
  confidence: number;
  timestamp?: number;
}

export interface SpeakerAnalytics {
  speaker: string;
  wordCount: number;
  talkTimeSeconds: number;
  talkRatioPercent: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
}

/**
 * Comprehensive AI output matching the strict JSON schema
 */
export interface ComprehensiveAIOutput {
  summary: string;
  key_points: string[];
  action_items: {
    task: string;
    owner: string | null;
    priority: 'high' | 'medium' | 'low';
  }[];
  decisions: string[];
  risks: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
}

// ── Meeting Context Interfaces ─────────────────────────────────────────────

export interface MeetingContext {
  agenda?: string[];
  expectedOutcome?: string;
  participantsContext?: Record<string, string>;  // name → role/title
}

export interface DetectedMeetingType {
  meetingType: string;
  confidence: number;
  characteristics: string[];
}

export interface RiskItem {
  risk: string;
  severity: 'high' | 'medium' | 'low';
  category: string;
  context: string;
}

export interface OpenQuestion {
  question: string;
  raisedBy: string | null;
  context: string;
}

// ── Retry helper ───────────────────────────────────────────────────────────

async function withRetry<T>(
  fn: () => Promise<T>,
  retries: number = MAX_RETRIES,
  delayMs: number = RETRY_DELAY_MS,
  context: string = 'AI call',
): Promise<T> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      const isRateLimit = error?.status === 429 || error?.code === 'rate_limit_exceeded';
      const isQuotaExhausted = error?.code === 'insufficient_quota';
      const isServerError = error?.status >= 500;

      // Quota exhaustion is NOT retryable — it's a billing issue
      if (isQuotaExhausted) {
        logger.error(`[AI] ${context} — quota exhausted (not retryable)`, {
          error: error.message,
          code: error?.code,
        });
        throw error;
      }

      const isRetryable = isRateLimit || isServerError;

      if (!isRetryable || attempt === retries) {
        logger.error(`[AI] ${context} failed after ${attempt} attempt(s)`, {
          error: error.message,
          status: error?.status,
          code: error?.code,
        });
        throw error;
      }

      const waitMs = isRateLimit
        ? delayMs * Math.pow(2, attempt)
        : delayMs * attempt;

      logger.warn(`[AI] ${context} attempt ${attempt}/${retries} failed, retrying in ${waitMs}ms`, {
        error: error.message,
      });

      await new Promise(resolve => setTimeout(resolve, waitMs));
    }
  }
  throw new Error(`${context}: exhausted all retries`);
}

// ── Provider-aware chat completion ────────────────────────────────────────

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Unified chat completion that tries Groq first, falls back to OpenAI.
 * Returns parsed JSON content from the LLM response.
 */
async function chatCompletion(
  messages: ChatMessage[],
  context: string,
  temperature: number = AI_TEMPERATURE,
): Promise<{ content: string; provider: AIProvider }> {

  // ── Try Groq first (primary) ──
  if (groq) {
    try {
      const result = await withRetry(async () => {
        const response = await groq.chat.completions.create({
          model: GROQ_MODEL,
          messages,
          response_format: { type: 'json_object' },
          temperature,
        });

        const content = response.choices[0]?.message?.content;
        if (!content) throw new Error('No response content from Groq');

        if (response.usage) {
          logger.info(`[GROQ] Token usage for ${context}`, {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          });
        }

        return content;
      }, MAX_RETRIES, RETRY_DELAY_MS, `Groq:${context}`);

      logger.info(`[AI] ${context} completed via Groq`);
      return { content: result, provider: 'groq' };
    } catch (err: any) {
      logger.warn(`[AI] Groq failed for ${context}, falling back to OpenAI`, {
        error: err.message,
      });
    }
  }

  // ── Fallback to OpenAI ──
  if (openai) {
    const result = await withRetry(async () => {
      const response = await openai.chat.completions.create({
        model: OPENAI_MODEL,
        messages,
        response_format: { type: 'json_object' },
        temperature,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('No response content from OpenAI');

      if (response.usage) {
        logger.info(`[OPENAI] Token usage for ${context}`, {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
          totalTokens: response.usage.total_tokens,
        });
      }

      return content;
    }, MAX_RETRIES, RETRY_DELAY_MS, `OpenAI:${context}`);

    logger.info(`[AI] ${context} completed via OpenAI`);
    return { content: result, provider: 'openai' };
  }

  throw new Error('No AI provider available — set GROQ_API_KEY or OPENAI_API_KEY');
}

class AIService {

  /**
   * Validate that at least one AI provider is configured
   */
  private validateProvider(): void {
    if (!groq && !openai) {
      throw new Error('No AI provider configured. Set GROQ_API_KEY or OPENAI_API_KEY.');
    }
  }

  /**
   * Return which AI provider is currently active
   */
  getActiveProvider(): string {
    if (groq) return 'Groq (llama-3.3-70b-versatile)';
    if (openai) return 'OpenAI (gpt-4o-mini)';
    return 'none';
  }

  /**
   * Comprehensive meeting analysis — agentic single-pass that produces strict JSON.
   * Uses an expert system prompt with chain-of-thought reasoning.
   */
  async comprehensiveAnalysis(
    transcript: ProcessedTranscript,
    projectContext?: string,
  ): Promise<ComprehensiveAIOutput> {
    this.validateProvider();

    const contextPrompt = projectContext
      ? `\n\nProject Context (use this to make insights more relevant):\n${projectContext}\n`
      : '';

    const systemPrompt = `You are BrieflyAI — an expert-level AI meeting analyst agent. Your job is to transform raw meeting transcripts into actionable intelligence that saves teams hours of manual note-taking.

## Your Analysis Process (think step-by-step):
1. **READ** the entire transcript carefully, noting speaker dynamics and conversation flow
2. **IDENTIFY** the meeting's purpose, key themes, and outcomes
3. **EXTRACT** every commitment, task, and decision — even implicit ones
4. **ASSESS** risks, blockers, and concerns raised by any participant
5. **DETERMINE** the overall sentiment from tone, word choice, and meeting energy
6. **SYNTHESIZE** everything into a clear, professional summary

## Quality Standards:
- Be SPECIFIC: "John will update the API docs by Friday" not "Someone will do documentation"
- Be COMPLETE: Capture ALL action items, even small ones like "I'll send that email"
- Be ACTIONABLE: Every insight should help the team take their next step
- Be CONCISE: Use clear, professional language — no filler
- Owner detection: Match names from transcript speakers when possible
- Priority assignment: high = blocking/deadline-critical, medium = important, low = nice-to-have

Always respond with valid JSON matching the exact schema. Never include markdown or text outside the JSON.`;

    const userPrompt = `Analyze this meeting transcript and produce a comprehensive structured analysis.
${contextPrompt}
Meeting Transcript:
${transcript.fullText}

Respond with this exact JSON structure:
{
  "summary": "Write a professional 3-4 sentence executive summary. Structure it as: (1) Meeting purpose and attendees, (2) Main outcomes/decisions, (3) Next steps or action items overview. Make it clear, specific, and actionable.",
  "key_points": ["Each major topic/insight discussed — clear and specific"],
  "action_items": [
    {
      "task": "Specific description of what needs to be done",
      "owner": "Person responsible (exact name from transcript, or null if unclear)",
      "priority": "high|medium|low"
    }
  ],
  "decisions": ["Exact decisions made, including context"],
  "risks": ["Risks, concerns, or blockers identified"],
  "sentiment": "positive|neutral|negative"
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'comprehensiveAnalysis',
    );

    const parsed = JSON.parse(content);
    const validated = aiProcessingOutputSchema.parse(parsed);

    logger.info('[AI] Comprehensive analysis complete', {
      keyPointsCount: validated.key_points.length,
      actionItemsCount: validated.action_items.length,
      decisionsCount: validated.decisions.length,
      risksCount: validated.risks.length,
      sentiment: validated.sentiment,
    });

    return validated as ComprehensiveAIOutput;
  }
  /**
   * Generate meeting summary
   */
  async generateSummary(
    transcript: ProcessedTranscript,
    projectContext?: string
  ): Promise<MeetingSummary> {
    this.validateProvider();

    const contextPrompt = projectContext
      ? `\n\nProject Context (use this for more relevant insights):\n${projectContext}\n`
      : '';

    const systemPrompt = `You are BrieflyAI — a senior meeting analyst who distills complex discussions into crystal-clear summaries. Think step-by-step:
1. Identify the meeting's core purpose and outcomes
2. Extract the most important discussion points
3. Flag any risks or concerns raised
4. Highlight opportunities or positive developments
Always respond with valid JSON.`;

    const userPrompt = `Analyze this meeting transcript and generate a comprehensive summary.
${contextPrompt}
Meeting Transcript:
${transcript.fullText}

Respond with this exact JSON:
{
  "executiveSummary": "2-3 sentence executive summary",
  "keyPoints": ["Key discussion points"],
  "risks": ["Risks or concerns identified"],
  "opportunities": ["Opportunities identified"]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'generateSummary',
    );

    const summary = JSON.parse(content) as MeetingSummary;
    logger.info('Generated meeting summary', {
      keyPointsCount: summary.keyPoints?.length || 0,
      risksCount: summary.risks?.length || 0,
    });

    return summary;
  }

  /**
   * Extract action items from transcript
   */
  async extractActionItems(
    transcript: ProcessedTranscript
  ): Promise<ActionItem[]> {
    this.validateProvider();

    const systemPrompt = `You are BrieflyAI's action-item extraction agent. You are exceptionally precise at detecting commitments and tasks from conversations.

Your detection rules:
- Explicit: "I will...", "We need to...", "Action: ...", "Let me...", "I'll take care of..."
- Assigned: "Can you...", "Please...", "[Name], could you..."
- Implicit: "That should be done by...", "We should look into..."
- Deadlines: "by Friday", "next week", "end of sprint", "before the demo"

For each action item assess priority:
- HIGH: Blocking, deadline-critical, or explicitly urgent
- MEDIUM: Important but not urgent
- LOW: Nice-to-have, exploratory

Always respond with valid JSON.`;

    const userPrompt = `Extract ALL action items from this meeting transcript:

${transcript.fullText}

Respond with:
{
  "actionItems": [
    {
      "task": "Clear description",
      "owner": "Person responsible or null",
      "deadline": "YYYY-MM-DD or descriptive like 'next week', or null",
      "confidence": 0.0-1.0,
      "context": "Brief surrounding context",
      "priority": "high|medium|low"
    }
  ]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'extractActionItems',
      0.2,
    );

    const result = JSON.parse(content) as { actionItems: ActionItem[] };
    logger.info('Extracted action items', { count: result.actionItems?.length || 0 });

    return result.actionItems || [];
  }

  /**
   * Detect decisions made during meeting
   */
  async detectDecisions(
    transcript: ProcessedTranscript
  ): Promise<Decision[]> {
    this.validateProvider();

    const systemPrompt = `You are BrieflyAI's decision detection agent. You identify every decision made in meetings — explicit and implicit.

Decision signals to detect:
- Explicit: "We decided...", "Let's go with...", "Approved", "Agreed", "Final answer is..."
- Consensus: "Everyone agrees...", "Sounds good to all", "No objections"
- Implicit: When discussion converges on a single option without explicit agreement
- Rejection: "We won't...", "Let's not...", "Rejected"

Always respond with valid JSON.`;

    const userPrompt = `Identify ALL decisions from this meeting transcript:

${transcript.fullText}

Respond with:
{
  "decisions": [
    {
      "decision": "Clear statement of what was decided",
      "context": "What led to this decision",
      "participants": ["People involved"],
      "confidence": 0.0-1.0,
      "timestamp": null
    }
  ]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'detectDecisions',
      0.2,
    );

    const result = JSON.parse(content) as { decisions: Decision[] };
    logger.info('Detected decisions', { count: result.decisions?.length || 0 });

    return result.decisions || [];
  }

  /**
   * Preprocess transcript - remove filler words and standardize
   */
  preprocessTranscript(transcript: ProcessedTranscript): ProcessedTranscript {
    const fillerWords = [
      'um', 'uh', 'uhm', 'uhh', 'ah', 'ahh', 'er', 'err', 'hmm', 'mm',
      'like', 'you know', 'i mean', 'sort of', 'kind of', 'kinda', 'sorta',
      'basically', 'literally', 'actually', 'honestly', 'obviously', 'clearly',
      'right', 'okay', 'ok', 'so yeah', 'yeah', 'yup', 'yep', 'nope',
      'anyway', 'anyways', 'well', 'so', 'just', 'really', 'very',
      'i guess', 'i think', 'i suppose', 'you see', 'if you will'
    ];

    const cleanText = (text: string): string => {
      let cleaned = text;
      
      // Remove filler words (case-insensitive) — do NOT lowercase the entire string
      fillerWords.forEach(filler => {
        const regex = new RegExp(`\\b${filler}\\b`, 'gi');
        cleaned = cleaned.replace(regex, '');
      });

      // Clean up extra spaces
      cleaned = cleaned.replace(/\s+/g, ' ').trim();
      
      return cleaned;
    };

    const processedSegments = transcript.segments.map(segment => ({
      ...segment,
      text: cleanText(segment.text),
    }));

    const fullText = processedSegments
      .map(seg => `${seg.speaker}: ${seg.text}`)
      .join('\n');

    return {
      fullText,
      segments: processedSegments,
      speakers: transcript.speakers,
    };
  }

  /**
   * Calculate speaker analytics
   */
  calculateSpeakerAnalytics(
    transcript: ProcessedTranscript,
    totalDurationSeconds: number
  ): SpeakerAnalytics[] {
    const speakerStats = new Map<string, {
      wordCount: number;
      talkTime: number;
      segments: string[];
    }>();

    // Aggregate stats per speaker
    transcript.segments.forEach(segment => {
      const current = speakerStats.get(segment.speaker) || {
        wordCount: 0,
        talkTime: 0,
        segments: [],
      };

      const words = segment.text.split(/\s+/).filter(w => w.length > 0);
      const duration = segment.endTime - segment.startTime;

      current.wordCount += words.length;
      current.talkTime += duration;
      current.segments.push(segment.text);

      speakerStats.set(segment.speaker, current);
    });

    // Calculate analytics for each speaker
    const analytics: SpeakerAnalytics[] = [];

    speakerStats.forEach((stats, speaker) => {
      const talkRatio = totalDurationSeconds > 0
        ? (stats.talkTime / totalDurationSeconds) * 100
        : 0;

      // Simple sentiment analysis based on keywords
      const sentiment = this.analyzeSentiment(stats.segments.join(' '));

      analytics.push({
        speaker,
        wordCount: stats.wordCount,
        talkTimeSeconds: Math.round(stats.talkTime),
        talkRatioPercent: Math.round(talkRatio * 100) / 100,
        sentiment: sentiment.category,
        sentimentScore: sentiment.score,
      });
    });

    return analytics.sort((a, b) => b.talkTimeSeconds - a.talkTimeSeconds);
  }

  // ── Enhanced Analysis Methods ──────────────────────────────────────────────

  /**
   * Detect the type/category of meeting from transcript content.
   * Returns: Sprint Planning, Daily Standup, Client Meeting, Sales Call,
   * Engineering Discussion, Brainstorming, 1-on-1, Retrospective, General Meeting
   */
  async detectMeetingType(
    transcript: ProcessedTranscript,
  ): Promise<DetectedMeetingType> {
    this.validateProvider();

    const systemPrompt = `You are BrieflyAI — an expert at classifying meeting types from transcript content. Analyze the transcript and determine the meeting category.

Meeting categories:
- "Sprint Planning" — backlog grooming, story points, sprint goals
- "Daily Standup" — quick status updates, blockers, what was done yesterday
- "Retrospective" — what went well, what didn't, improvements
- "Client Meeting" — external stakeholders, demos, requirements gathering
- "Sales Call" — pricing, proposals, product demos for prospects
- "Engineering Discussion" — architecture, code reviews, technical decisions
- "Brainstorming" — idea generation, creative problem solving
- "1-on-1" — manager-report, career discussions, feedback
- "All Hands" — company-wide updates, announcements
- "General Meeting" — doesn't fit other categories

Always respond with valid JSON.`;

    const userPrompt = `Classify this meeting transcript:

${transcript.fullText.substring(0, 3000)}

Respond with:
{
  "meetingType": "one of the categories above",
  "confidence": 0.0-1.0,
  "characteristics": ["2-3 key features that led to this classification"]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'detectMeetingType',
      0.2,
    );

    const result = JSON.parse(content) as DetectedMeetingType;
    logger.info('[AI] Meeting type detected', {
      type: result.meetingType,
      confidence: result.confidence,
    });
    return result;
  }

  /**
   * Detect risks, blockers, and open questions from transcript.
   * Optionally uses meeting context (agenda, type) to improve detection.
   */
  async detectRisksAndBlockers(
    transcript: ProcessedTranscript,
    meetingContext?: MeetingContext,
    detectedType?: string,
  ): Promise<{ risks: RiskItem[]; openQuestions: OpenQuestion[] }> {
    this.validateProvider();

    const contextSection = this.buildContextSection(meetingContext, detectedType);

    const systemPrompt = `You are BrieflyAI's risk and blocker detection specialist. You identify risks, concerns, blockers, and unresolved questions from meeting discussions.

Risk categories:
- "technical" — system failures, tech debt, architecture issues
- "timeline" — deadline risks, delays, capacity issues
- "resource" — staffing, budget, tooling gaps
- "dependency" — blocked by external teams, third-party issues
- "quality" — testing gaps, regression risks, code quality
- "business" — market risks, customer concerns, scope creep
- "process" — workflow issues, communication gaps

Always respond with valid JSON.`;

    const userPrompt = `Analyze this meeting for risks, blockers, and unresolved questions.
${contextSection}
Meeting Transcript:
${transcript.fullText}

Respond with:
{
  "risks": [
    {
      "risk": "Clear description of the risk or blocker",
      "severity": "high|medium|low",
      "category": "one of the categories above",
      "context": "Quote or reference from the transcript"
    }
  ],
  "openQuestions": [
    {
      "question": "The unresolved question",
      "raisedBy": "Speaker name or null",
      "context": "Surrounding context"
    }
  ]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'detectRisksAndBlockers',
      0.2,
    );

    const result = JSON.parse(content) as { risks: RiskItem[]; openQuestions: OpenQuestion[] };
    logger.info('[AI] Risks and blockers detected', {
      risksCount: result.risks?.length || 0,
      openQuestionsCount: result.openQuestions?.length || 0,
    });
    return {
      risks: result.risks || [],
      openQuestions: result.openQuestions || [],
    };
  }

  /**
   * Generate context-aware meeting summary.
   * Injects meeting type, agenda, and optionally RAG context for richer output.
   */
  async generateContextAwareSummary(
    transcript: ProcessedTranscript,
    meetingContext?: MeetingContext,
    detectedType?: string,
    projectContext?: string,
  ): Promise<MeetingSummary> {
    this.validateProvider();

    const contextSection = this.buildContextSection(meetingContext, detectedType);
    const ragSection = projectContext
      ? `\n\nRelevant Project History (from previous meetings):\n${projectContext}\n`
      : '';

    const agendaInstruction = meetingContext?.agenda?.length
      ? `\nIMPORTANT: Organize the summary around these agenda items. For each agenda item, note what was discussed on that topic and any outcomes. If an agenda item was not covered, note it as "Not discussed".`
      : '';

    const systemPrompt = `You are BrieflyAI — a senior meeting analyst who produces context-rich, structured summaries. Think step-by-step:
1. Identify the meeting's core purpose and outcomes
2. Extract the most important discussion points
3. Flag any risks or concerns raised
4. Highlight opportunities or positive developments
${agendaInstruction}
Always respond with valid JSON.`;

    const userPrompt = `Analyze this meeting transcript and generate a comprehensive summary.
${contextSection}${ragSection}
Meeting Transcript:
${transcript.fullText}

Respond with this exact JSON:
{
  "executiveSummary": "2-4 sentence executive summary tailored to the meeting type",
  "keyPoints": ["Key discussion points — organized by agenda if available"],
  "risks": ["Risks or concerns identified"],
  "opportunities": ["Opportunities identified"]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'generateContextAwareSummary',
    );

    const summary = JSON.parse(content) as MeetingSummary;
    logger.info('[AI] Context-aware summary generated', {
      keyPointsCount: summary.keyPoints?.length || 0,
      risksCount: summary.risks?.length || 0,
      hasAgenda: !!meetingContext?.agenda?.length,
      detectedType,
    });
    return summary;
  }

  /**
   * Extract action items with speaker context & meeting type awareness.
   */
  async extractContextAwareActionItems(
    transcript: ProcessedTranscript,
    meetingContext?: MeetingContext,
    detectedType?: string,
  ): Promise<ActionItem[]> {
    this.validateProvider();

    const contextSection = this.buildContextSection(meetingContext, detectedType);

    const typeGuidance = this.getActionExtractionGuidance(detectedType);

    const systemPrompt = `You are BrieflyAI's action-item extraction agent. You are exceptionally precise at detecting commitments and tasks from conversations.

${typeGuidance}

Your detection rules:
- Explicit: "I will...", "We need to...", "Action: ...", "Let me...", "I'll take care of..."
- Assigned: "Can you...", "Please...", "[Name], could you..."
- Implicit: "That should be done by...", "We should look into..."
- Deadlines: "by Friday", "next week", "end of sprint", "before the demo"

For each action item assess priority:
- HIGH: Blocking, deadline-critical, or explicitly urgent
- MEDIUM: Important but not urgent
- LOW: Nice-to-have, exploratory

Always respond with valid JSON.`;

    const userPrompt = `Extract ALL action items from this meeting transcript:
${contextSection}
${transcript.fullText}

Respond with:
{
  "actionItems": [
    {
      "task": "Clear description of what needs to be done",
      "owner": "Person responsible or null",
      "deadline": "YYYY-MM-DD or descriptive like 'next week', or null",
      "confidence": 0.0-1.0,
      "context": "Brief surrounding context from discussion",
      "priority": "high|medium|low"
    }
  ]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'extractContextAwareActionItems',
      0.2,
    );

    const result = JSON.parse(content) as { actionItems: ActionItem[] };
    logger.info('[AI] Context-aware action items extracted', {
      count: result.actionItems?.length || 0,
      detectedType,
    });
    return result.actionItems || [];
  }

  /**
   * Detect decisions with meeting context awareness.
   */
  async detectContextAwareDecisions(
    transcript: ProcessedTranscript,
    meetingContext?: MeetingContext,
    detectedType?: string,
  ): Promise<Decision[]> {
    this.validateProvider();

    const contextSection = this.buildContextSection(meetingContext, detectedType);

    const systemPrompt = `You are BrieflyAI's decision detection agent. You identify every decision made in meetings — explicit and implicit.

Decision signals to detect:
- Explicit: "We decided...", "Let's go with...", "Approved", "Agreed", "Final answer is..."
- Consensus: "Everyone agrees...", "Sounds good to all", "No objections"
- Implicit: When discussion converges on a single option without explicit agreement
- Rejection: "We won't...", "Let's not...", "Rejected"

Always respond with valid JSON.`;

    const userPrompt = `Identify ALL decisions from this meeting transcript:
${contextSection}
${transcript.fullText}

Respond with:
{
  "decisions": [
    {
      "decision": "Clear statement of what was decided",
      "context": "What led to this decision",
      "participants": ["People involved"],
      "confidence": 0.0-1.0,
      "timestamp": null
    }
  ]
}`;

    const { content } = await chatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      'detectContextAwareDecisions',
      0.2,
    );

    const result = JSON.parse(content) as { decisions: Decision[] };
    logger.info('[AI] Context-aware decisions detected', {
      count: result.decisions?.length || 0,
      detectedType,
    });
    return result.decisions || [];
  }

  // ── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Build a context section string from meeting context and detected type.
   */
  private buildContextSection(
    meetingContext?: MeetingContext,
    detectedType?: string,
  ): string {
    const parts: string[] = [];

    if (detectedType) {
      parts.push(`Meeting Type: ${detectedType}`);
    }

    if (meetingContext?.agenda?.length) {
      parts.push(`Agenda:\n${meetingContext.agenda.map((a, i) => `  ${i + 1}. ${a}`).join('\n')}`);
    }

    if (meetingContext?.expectedOutcome) {
      parts.push(`Expected Outcome: ${meetingContext.expectedOutcome}`);
    }

    if (meetingContext?.participantsContext) {
      const entries = Object.entries(meetingContext.participantsContext);
      if (entries.length > 0) {
        parts.push(`Participants:\n${entries.map(([name, role]) => `  - ${name}: ${role}`).join('\n')}`);
      }
    }

    return parts.length > 0
      ? `\n\nMeeting Context:\n${parts.join('\n')}\n`
      : '';
  }

  /**
   * Get meeting-type-specific guidance for action extraction.
   */
  private getActionExtractionGuidance(detectedType?: string): string {
    switch (detectedType) {
      case 'Sprint Planning':
        return 'SPRINT PLANNING focus: Look for story assignments, sprint commitments, and task breakdowns. Every user story discussed is a potential action item.';
      case 'Daily Standup':
        return 'STANDUP focus: Focus on blockers that need resolution and commitments for today. Keep actions concise.';
      case 'Retrospective':
        return 'RETRO focus: Look for improvement actions, process changes committed to, and follow-up investigations.';
      case 'Client Meeting':
        return 'CLIENT MEETING focus: Capture all client requests and commitments with high priority. Track deliverable promises carefully.';
      case '1-on-1':
        return '1-ON-1 focus: Look for career goals, feedback follow-ups, and personal development tasks.';
      default:
        return 'General focus: Capture all explicit and implicit commitments.';
    }
  }

  /**
   * Simple sentiment analysis
   */
  private analyzeSentiment(text: string): {
    category: 'positive' | 'neutral' | 'negative';
    score: number;
  } {
    const positiveWords = [
      'great', 'excellent', 'good', 'awesome', 'fantastic', 'love', 'perfect',
      'wonderful', 'amazing', 'happy', 'excited', 'agree', 'yes', 'definitely',
      'progress', 'success', 'successful', 'achieved', 'accomplish', 'win',
      'improve', 'improvement', 'better', 'best', 'positive', 'confident',
      'optimistic', 'pleased', 'satisfied', 'grateful', 'thankful', 'appreciate'
    ];

    const negativeWords = [
      'bad', 'terrible', 'awful', 'hate', 'problem', 'issue', 'concern',
      'worried', 'difficult', 'hard', 'no', 'disagree', 'unfortunately',
      'risk', 'risky', 'danger', 'fail', 'failure', 'failed', 'block', 'blocker',
      'delay', 'delayed', 'miss', 'missed', 'missing', 'wrong', 'error',
      'bug', 'frustrated', 'frustrating', 'annoyed', 'angry', 'upset', 'disappointed'
    ];

    const lowerText = text.toLowerCase();
    let score = 0;

    positiveWords.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'g');
      const matches = lowerText.match(regex);
      if (matches) score += matches.length;
    });

    negativeWords.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'g');
      const matches = lowerText.match(regex);
      if (matches) score -= matches.length;
    });

    // Normalize score to -1 to 1 range
    const words = text.split(/\s+/).length;
    const normalizedScore = words > 0 ? score / words : 0;
    const clampedScore = Math.max(-1, Math.min(1, normalizedScore));

    let category: 'positive' | 'neutral' | 'negative';
    if (clampedScore > 0.1) category = 'positive';
    else if (clampedScore < -0.1) category = 'negative';
    else category = 'neutral';

    return {
      category,
      score: Math.round(clampedScore * 100) / 100,
    };
  }
}

export const aiService = new AIService();
export default AIService;
