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

class ProjectMemoryService {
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

    if (!contextBlock) {
      return {
        answer: 'No meeting data is available for this project yet. Schedule and process some meetings first.',
        sources: [],
        provider: 'none',
      };
    }

    // Step 4: Build RAG prompt
    const systemPrompt = `You are an AI assistant for a meeting intelligence platform called BrieflyAI.
You answer questions about project meetings using ONLY the provided meeting context.
If the context does not contain enough information to answer, say so honestly.
Be concise, specific, and cite which meeting(s) your answer is based on when possible.`;

    const userPrompt = `Context from past meetings:\n${contextBlock}\nQuestion:\n${question}\n\nAnswer using only the meeting context above.`;

    // Step 5: Call LLM (Groq first, OpenAI fallback)
    const { answer, provider } = await this.callLLM(systemPrompt, userPrompt);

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
