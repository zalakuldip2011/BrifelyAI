import OpenAI from 'openai';
import Groq from 'groq-sdk';
import { PrismaClient } from '@prisma/client';
import config from '../config';
import logger from '../config/logger';
import { embeddingService } from './embedding.service';

const prisma = new PrismaClient();

// ── AI provider setup (mirrors ai.service.ts) ─────────────────────────────
const groq = config.groq.apiKey
  ? new Groq({ apiKey: config.groq.apiKey })
  : null;

const openai = config.openai.apiKey
  ? new OpenAI({ apiKey: config.openai.apiKey })
  : null;

const GROQ_MODEL = 'llama-3.3-70b-versatile';
const OPENAI_MODEL = 'gpt-4o-mini';
const MAX_CONTEXT_CHUNKS = 8;

interface AskResult {
  answer: string;
  sources: { meetingId: string; chunkIndex: number; excerpt: string }[];
  provider: string;
}

interface StructuredProjectContext {
  projectName: string;
  projectDescription: string | null;
  recentMeetings: Array<{
    id: string;
    title: string;
    createdAt: Date;
    status: string;
    summary: string | null;
    transcript: string | null;
  }>;
  actions: Array<{
    id: string;
    title: string;
    description: string | null;
    assignedTo: string | null;
    dueDate: Date | null;
    status: string;
    meetingTitle: string | null;
  }>;
  decisions: Array<{
    id: string;
    title: string;
    description: string | null;
    meetingTitle: string | null;
  }>;
}

class ProjectMemoryService {
  private excerpt(text: string | null | undefined, length = 500): string {
    if (!text) return '';
    const normalized = text.replace(/\s+/g, ' ').trim();
    return normalized.length > length ? `${normalized.slice(0, length)}...` : normalized;
  }

  private hasUsefulProjectContext(
    context: StructuredProjectContext | null,
    chunks: Array<{ content: string; meetingId: string; chunkIndex: number; distance: number }>,
    legacyResults: Array<{ content: string; referenceType: string }>,
  ): boolean {
    return Boolean(
      chunks.length > 0 ||
      legacyResults.length > 0 ||
      (context && (
        context.recentMeetings.length > 0 ||
        context.actions.length > 0 ||
        context.decisions.length > 0
      ))
    );
  }

  private buildFallbackAnswer(question: string, context: StructuredProjectContext): string {
    const lowered = question.toLowerCase();
    const pendingActions = context.actions.filter((action) => action.status.toUpperCase() !== 'COMPLETED');
    const relevantActions = (pendingActions.length > 0 ? pendingActions : context.actions).slice(0, 5);
    const relevantDecisions = context.decisions.slice(0, 5);
    const recentMeetings = context.recentMeetings.slice(0, 3);

    const formatAction = (action: StructuredProjectContext['actions'][number]) => {
      const parts = [action.title];
      if (action.assignedTo) parts.push(`owner: ${action.assignedTo}`);
      if (action.dueDate) parts.push(`due: ${this.formatDueDate(action.dueDate)}`);
      parts.push(`status: ${action.status}`);
      if (action.meetingTitle) parts.push(`from: ${action.meetingTitle}`);
      return `- ${parts.join(' | ')}`;
    };

    const formatDecision = (decision: StructuredProjectContext['decisions'][number]) => {
      const parts = [decision.title];
      if (decision.meetingTitle) parts.push(`from: ${decision.meetingTitle}`);
      if (decision.description) parts.push(this.excerpt(decision.description, 180));
      return `- ${parts.join(' | ')}`;
    };

    if (/(action|actions|task|todo|pending|deadline|due|owner|assign)/.test(lowered)) {
      if (relevantActions.length === 0) {
        return `I found no action items recorded yet for ${context.projectName}.`;
      }

      return [
        `I found ${context.actions.length} action item(s) in ${context.projectName}.`,
        'Most relevant action items:',
        ...relevantActions.map(formatAction),
      ].join('\n');
    }

    if (/(decision|decisions|decide|approved|choose|selected|agreed)/.test(lowered)) {
      if (relevantDecisions.length === 0) {
        return `I found no decisions recorded yet for ${context.projectName}.`;
      }

      return [
        `I found ${context.decisions.length} decision(s) in ${context.projectName}.`,
        'Most relevant decisions:',
        ...relevantDecisions.map(formatDecision),
      ].join('\n');
    }

    if (/(summary|summarize|overview|what happened|status|progress)/.test(lowered)) {
      const latestMeeting = recentMeetings[0];
      const lines = [
        `Here is a project summary for ${context.projectName}:`,
        `Meetings processed: ${context.recentMeetings.length}`,
        `Action items recorded: ${context.actions.length}`,
        `Decisions recorded: ${context.decisions.length}`,
      ];

      if (latestMeeting) {
        lines.push(`Latest meeting: ${latestMeeting.title} (${latestMeeting.createdAt.toISOString().slice(0, 10)})`);
        if (latestMeeting.summary) {
          lines.push(`Latest summary: ${this.excerpt(latestMeeting.summary, 320)}`);
        }
      }

      if (relevantActions.length > 0) {
        lines.push('Top open action items:');
        lines.push(...relevantActions.slice(0, 3).map(formatAction));
      }

      if (relevantDecisions.length > 0) {
        lines.push('Recent decisions:');
        lines.push(...relevantDecisions.slice(0, 3).map(formatDecision));
      }

      return lines.join('\n');
    }

    const lines = [
      `I found project context for ${context.projectName}.`,
      `Meetings processed: ${context.recentMeetings.length}`,
      `Action items recorded: ${context.actions.length}`,
      `Decisions recorded: ${context.decisions.length}`,
    ];

    if (relevantActions.length > 0) {
      lines.push('Relevant action items:');
      lines.push(...relevantActions.slice(0, 3).map(formatAction));
    }

    if (relevantDecisions.length > 0) {
      lines.push('Relevant decisions:');
      lines.push(...relevantDecisions.slice(0, 3).map(formatDecision));
    }

    if (recentMeetings.length > 0 && recentMeetings[0].summary) {
      lines.push(`Latest meeting summary: ${this.excerpt(recentMeetings[0].summary, 320)}`);
    }

    return lines.join('\n');
  }

  private formatDueDate(value: Date | null): string {
    return value ? value.toISOString().slice(0, 10) : 'No deadline';
  }

  private async buildStructuredProjectContext(projectId: string): Promise<StructuredProjectContext | null> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        name: true,
        description: true,
      },
    });

    if (!project) {
      return null;
    }

    const [recentMeetings, actions, decisions] = await Promise.all([
      prisma.meeting.findMany({
        where: { projectId },
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          title: true,
          createdAt: true,
          status: true,
          summary: true,
          transcript: true,
        },
      }),
      prisma.action.findMany({
        where: { projectId },
        orderBy: [
          { status: 'asc' },
          { dueDate: 'asc' },
          { createdAt: 'desc' },
        ],
        take: 20,
        select: {
          id: true,
          title: true,
          context: true,
          assignedTo: true,
          dueDate: true,
          status: true,
          meeting: {
            select: { title: true },
          },
        },
      }),
      prisma.decision.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          title: true,
          description: true,
          meeting: {
            select: { title: true },
          },
        },
      }),
    ]);

    return {
      projectName: project.name,
      projectDescription: project.description ?? null,
      recentMeetings,
      actions: actions.map((action) => ({
        id: action.id,
        title: action.title,
        description: action.context ?? null,
        assignedTo: action.assignedTo,
        dueDate: action.dueDate,
        status: action.status,
        meetingTitle: action.meeting?.title ?? null,
      })),
      decisions: decisions.map((decision) => ({
        ...decision,
        meetingTitle: decision.meeting?.title ?? null,
      })),
    };
  }

  private buildStructuredContextBlock(context: StructuredProjectContext): string {
    let block = `Project: ${context.projectName}\n`;

    if (context.projectDescription) {
      block += `Project description: ${context.projectDescription}\n`;
    }

    if (context.recentMeetings.length > 0) {
      block += `\nRecent meetings:\n`;
      context.recentMeetings.forEach((meeting, index) => {
        block += `${index + 1}. ${meeting.title} (${meeting.createdAt.toISOString().slice(0, 10)} | ${meeting.status})\n`;
        if (meeting.summary) {
          block += `   Summary: ${this.excerpt(meeting.summary, 350)}\n`;
        }
        if (meeting.transcript) {
          block += `   Transcript excerpt: ${this.excerpt(meeting.transcript, 350)}\n`;
        }
      });
    }

    if (context.actions.length > 0) {
      block += `\nProject action items:\n`;
      context.actions.forEach((action, index) => {
        block += `${index + 1}. ${action.title} | status: ${action.status} | owner: ${action.assignedTo || 'Unassigned'} | due: ${this.formatDueDate(action.dueDate)}\n`;
        if (action.description) {
          block += `   Details: ${this.excerpt(action.description, 250)}\n`;
        }
        if (action.meetingTitle) {
          block += `   Source meeting: ${action.meetingTitle}\n`;
        }
      });
    }

    if (context.decisions.length > 0) {
      block += `\nProject decisions:\n`;
      context.decisions.forEach((decision, index) => {
        block += `${index + 1}. ${decision.title}\n`;
        if (decision.description) {
          block += `   Details: ${this.excerpt(decision.description, 250)}\n`;
        }
        if (decision.meetingTitle) {
          block += `   Source meeting: ${decision.meetingTitle}\n`;
        }
      });
    }

    return block.trim();
  }

  /**
   * Ask an AI question grounded in project meeting history.
   *
   * Flow:
   *  1. Embed the question
   *  2. Retrieve relevant transcript chunks (pgvector)
   *  3. Optionally include legacy embeddings (decisions, actions)
   *  4. Build a RAG prompt and call the LLM
   *  5. Return the answer with source references
   */
  async askProjectQuestion(
    projectId: string,
    question: string,
  ): Promise<AskResult> {
    logger.info('[PROJECT-MEMORY] Answering question', { projectId, question: question.substring(0, 120) });

    // Step 1+2: Retrieve relevant chunks via pgvector
    const chunks = await embeddingService.searchChunks(projectId, question, MAX_CONTEXT_CHUNKS);

    // Step 3: Also pull in summary/decision embeddings for breadth
    const legacyResults = await embeddingService.searchSimilar(
      projectId,
      question,
      3,
      ['summary', 'decision', 'action'],
    );

    // Structured fallback from project meetings/actions/decisions for cases where embeddings are sparse.
    const structuredContext = await this.buildStructuredProjectContext(projectId);

    if (!this.hasUsefulProjectContext(structuredContext, chunks, legacyResults)) {
      return {
        answer: 'No meeting data is available for this project yet. Schedule and process some meetings first.',
        sources: [],
        provider: 'none',
      };
    }

    // Build context block
    let contextBlock = '';

    if (chunks.length > 0) {
      contextBlock += 'Transcript excerpts from project meetings:\n\n';
      chunks.forEach((c, i) => {
        contextBlock += `--- Chunk ${i + 1} (meeting: ${c.meetingId}) ---\n${c.content}\n\n`;
      });
    }

    if (legacyResults.length > 0) {
      contextBlock += 'Additional project knowledge:\n\n';
      legacyResults.forEach((item, i) => {
        contextBlock += `--- ${item.referenceType.toUpperCase()} ${i + 1} ---\n${item.content.substring(0, 400)}\n\n`;
      });
    }

    if (structuredContext) {
      contextBlock += 'Structured project records:\n\n';
      contextBlock += `${this.buildStructuredContextBlock(structuredContext)}\n\n`;
    }

    // Step 4: Build RAG prompt
    const systemPrompt = `You are an AI assistant for a meeting intelligence platform called BrieflyAI.
  You answer questions about project meetings using ONLY the provided project context.
  Prefer structured project records, then transcript excerpts, then embeddings.
  If the context does not contain enough information to answer, say so honestly and mention what is missing.
Be concise, specific, and cite which meeting(s) your answer is based on when possible.`;

    const userPrompt = `Context from past meetings:\n${contextBlock}\nQuestion:\n${question}\n\nAnswer using only the meeting context above.`;

    // Step 5: Call LLM (Groq first, OpenAI fallback)
    let answer: string;
    let provider: string;

    try {
      const result = await this.callLLM(systemPrompt, userPrompt);
      answer = result.answer;
      provider = result.provider;
    } catch (error) {
      logger.warn('[PROJECT-MEMORY] Falling back to deterministic project summary', {
        projectId,
        reason: error instanceof Error ? error.message : 'Unknown AI error',
      });
      answer = this.buildFallbackAnswer(question, structuredContext ?? {
        projectName: projectId,
        projectDescription: null,
        recentMeetings: [],
        actions: [],
        decisions: [],
      });
      provider = 'fallback';
    }

    const sources = chunks.map(c => ({
      meetingId: c.meetingId,
      chunkIndex: c.chunkIndex,
      excerpt: c.content.substring(0, 150),
    }));

    logger.info('[PROJECT-MEMORY] Question answered', {
      projectId,
      provider,
      chunksUsed: chunks.length,
      legacyUsed: legacyResults.length,
    });

    return { answer, sources, provider };
  }

  /**
   * Unified LLM call (free-text response, not JSON-forced).
   */
  private async callLLM(
    system: string,
    user: string,
  ): Promise<{ answer: string; provider: string }> {
    const messages: { role: 'system' | 'user'; content: string }[] = [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ];

    // Try Groq first
    if (groq) {
      try {
        const response = await groq.chat.completions.create({
          model: GROQ_MODEL,
          messages,
          temperature: 0.3,
        });
        const content = response.choices[0]?.message?.content;
        if (content) return { answer: content, provider: 'groq' };
      } catch (err: any) {
        logger.warn('[PROJECT-MEMORY] Groq failed, falling back to OpenAI', { error: err.message });
      }
    }

    // Fallback to OpenAI
    if (openai) {
      const response = await openai.chat.completions.create({
        model: OPENAI_MODEL,
        messages,
        temperature: 0.3,
      });
      const content = response.choices[0]?.message?.content;
      if (content) return { answer: content, provider: 'openai' };
    }

    throw new Error('No AI provider available — set GROQ_API_KEY or OPENAI_API_KEY');
  }

  /**
   * Get chunk statistics for a project (useful for debugging/dashboard).
   */
  async getProjectChunkStats(projectId: string) {
    const totalChunks = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM "meeting_chunks" WHERE "projectId" = ${projectId}
    `;

    const meetingsWithChunks = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(DISTINCT "meetingId")::bigint AS count FROM "meeting_chunks" WHERE "projectId" = ${projectId}
    `;

    return {
      totalChunks: Number(totalChunks[0]?.count ?? 0),
      meetingsWithChunks: Number(meetingsWithChunks[0]?.count ?? 0),
    };
  }
}

export const projectMemoryService = new ProjectMemoryService();
export default ProjectMemoryService;
