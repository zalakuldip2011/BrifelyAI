import OpenAI from 'openai';
import { PrismaClient, Prisma } from '@prisma/client';
import config from '../config';
import logger from '../config/logger';
import { chunkTranscript } from '../utils/chunker';

const openai = new OpenAI({
  apiKey: config.openai.apiKey,
});

const prisma = new PrismaClient();

export interface EmbeddingVector {
  id: string;
  content: string;
  referenceType: string;
  referenceId: string;
  similarity?: number;
}

class EmbeddingService {
  private readonly EMBEDDING_MODEL = 'text-embedding-3-small';

  /**
   * Generate embedding vector for text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await openai.embeddings.create({
        model: this.EMBEDDING_MODEL,
        input: text.substring(0, 8000), // Limit to 8k chars for safety
      });

      return response.data[0].embedding;
    } catch (error) {
      logger.error('Failed to generate embedding:', error);
      throw new Error('Failed to generate embedding');
    }
  }

  /**
   * Store embedding in database
   */
  async storeEmbedding(
    projectId: string,
    content: string,
    referenceType: 'summary' | 'action' | 'decision' | 'meeting',
    referenceId: string
  ): Promise<void> {
    try {
      const vector = await this.generateEmbedding(content);

      await prisma.embedding.create({
        data: {
          projectId,
          content,
          referenceType,
          referenceId,
          vector: vector,
        },
      });

      logger.info(`Stored embedding for ${referenceType} ${referenceId}`);
    } catch (error) {
      logger.error(`Failed to store embedding for ${referenceType}:`, error);
      // Don't throw - embeddings are nice-to-have, not critical
    }
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      throw new Error('Vectors must have same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    return dotProduct / denominator;
  }

  /**
   * Search for similar content using embeddings
   */
  async searchSimilar(
    projectId: string,
    query: string,
    limit: number = 5,
    referenceTypes?: string[]
  ): Promise<EmbeddingVector[]> {
    try {
      // Generate embedding for query
      const queryVector = await this.generateEmbedding(query);

      // Get all embeddings for this project
      const whereClause: any = { projectId };
      if (referenceTypes && referenceTypes.length > 0) {
        whereClause.referenceType = { in: referenceTypes };
      }

      const embeddings = await prisma.embedding.findMany({
        where: whereClause,
        select: {
          id: true,
          content: true,
          referenceType: true,
          referenceId: true,
          vector: true,
        },
      });

      // Calculate similarities
      const results = embeddings.map(emb => {
        const vector = emb.vector as number[];
        const similarity = this.cosineSimilarity(queryVector, vector);

        return {
          id: emb.id,
          content: emb.content,
          referenceType: emb.referenceType,
          referenceId: emb.referenceId,
          similarity,
        };
      });

      // Sort by similarity (highest first) and limit
      results.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));
      return results.slice(0, limit);
    } catch (error) {
      logger.error('Failed to search embeddings:', error);
      return [];
    }
  }

  /**
   * Generate and store embeddings for a meeting
   */
  async embedMeeting(
    meetingId: string,
    projectId: string,
    summary: string,
    transcript: string
  ): Promise<void> {
    try {
      // Embed the full summary
      if (summary) {
        await this.storeEmbedding(projectId, summary, 'summary', meetingId);
      }

      // Embed key excerpts from transcript (chunked)
      if (transcript) {
        const chunks = this.chunkText(transcript, 1000);
        for (let i = 0; i < Math.min(chunks.length, 5); i++) {
          await this.storeEmbedding(
            projectId,
            chunks[i],
            'meeting',
            `${meetingId}_chunk_${i}`
          );
        }
      }
    } catch (error) {
      logger.error(`Failed to embed meeting ${meetingId}:`, error);
    }
  }

  /**
   * Generate and store embedding for an action
   */
  async embedAction(
    actionId: string,
    projectId: string,
    title: string,
    context?: string
  ): Promise<void> {
    const content = context ? `${title}\n${context}` : title;
    await this.storeEmbedding(projectId, content, 'action', actionId);
  }

  /**
   * Generate and store embedding for a decision
   */
  async embedDecision(
    decisionId: string,
    projectId: string,
    title: string,
    description?: string
  ): Promise<void> {
    const content = description ? `${title}\n${description}` : title;
    await this.storeEmbedding(projectId, content, 'decision', decisionId);
  }

  /**
   * Get relevant context for a new meeting.
   * Combines pgvector chunk search (primary) with legacy embedding search (fallback).
   */
  async getRelevantContext(
    projectId: string,
    meetingContext: string,
    limit: number = 5
  ): Promise<string> {
    try {
      // Primary: pgvector chunk search
      const chunks = await this.searchChunks(projectId, meetingContext, limit);

      // Fallback: legacy embedding search for summaries & decisions
      const similar = await this.searchSimilar(
        projectId,
        meetingContext,
        Math.max(3, limit - chunks.length),
        ['summary', 'decision']
      );

      if (chunks.length === 0 && similar.length === 0) {
        return '';
      }

      let context = 'Relevant project context:\n\n';

      // Chunk results first (higher fidelity)
      chunks.forEach((chunk, index) => {
        context += `${index + 1}. [TRANSCRIPT CHUNK, meeting: ${chunk.meetingId}]\n`;
        context += `${chunk.content}\n\n`;
      });

      // Then legacy embedding results
      similar.forEach((item, index) => {
        const score = ((item.similarity || 0) * 100).toFixed(0);
        context += `${chunks.length + index + 1}. [${item.referenceType.toUpperCase()}, relevance: ${score}%]\n`;
        context += `${item.content.substring(0, 300)}\n\n`;
      });

      return context;
    } catch (error) {
      logger.error('Failed to get relevant context:', error);
      return '';
    }
  }

  /**
   * Chunk text into smaller pieces
   */
  private chunkText(text: string, maxLength: number): string[] {
    const chunks: string[] = [];
    const sentences = text.split(/[.!?]\s+/);
    let currentChunk = '';

    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > maxLength) {
        if (currentChunk) {
          chunks.push(currentChunk.trim());
        }
        currentChunk = sentence;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + sentence;
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk.trim());
    }

    return chunks;
  }

  /**
   * Delete embeddings for a reference
   */
  async deleteEmbeddings(referenceType: string, referenceId: string): Promise<void> {
    try {
      await prisma.embedding.deleteMany({
        where: {
          referenceType,
          referenceId,
        },
      });

      logger.info(`Deleted embeddings for ${referenceType} ${referenceId}`);
    } catch (error) {
      logger.error('Failed to delete embeddings:', error);
    }
  }

  /**
   * Update embedding when content changes
   */
  async updateEmbedding(
    projectId: string,
    content: string,
    referenceType: 'summary' | 'action' | 'decision' | 'meeting',
    referenceId: string
  ): Promise<void> {
    // Delete old embedding
    await this.deleteEmbeddings(referenceType, referenceId);

    // Create new embedding
    await this.storeEmbedding(projectId, content, referenceType, referenceId);
  }

  // ── MeetingChunk-based RAG (JSON embedding fallback) ───────────────────

  /**
   * Chunk a transcript, embed each chunk, and store in MeetingChunk table.
    * Stores embedding as JSON for broad PostgreSQL compatibility.
   */
  async embedTranscriptChunks(
    meetingId: string,
    projectId: string,
    transcript: string
  ): Promise<number> {
    try {
      const chunks = chunkTranscript(transcript, meetingId, projectId);
      if (chunks.length === 0) {
        logger.warn(`[RAG-CHUNKS] No chunks produced for meeting ${meetingId}`);
        return 0;
      }

      logger.info(`[RAG-CHUNKS] Embedding ${chunks.length} chunks for meeting ${meetingId}`);

      // Delete any previous chunks for this meeting (supports reprocessing)
      await this.deleteChunks(meetingId);

      let stored = 0;
      for (const chunk of chunks) {
        try {
          const vector = await this.generateEmbedding(chunk.content);

          await prisma.$executeRaw(
            Prisma.sql`
              INSERT INTO "meeting_chunks" ("id", "meetingId", "projectId", "chunkIndex", "content", "embedding", "createdAt")
              VALUES (
                ${this.cuid()},
                ${chunk.meetingId},
                ${chunk.projectId},
                ${chunk.chunkIndex},
                ${chunk.content},
                ${JSON.stringify(vector)}::jsonb,
                NOW()
              )
            `
          );
          stored++;
        } catch (err) {
          logger.warn(`[RAG-CHUNKS] Failed to embed chunk ${chunk.chunkIndex}:`, err);
        }
      }

      logger.info(`[RAG-CHUNKS] Stored ${stored}/${chunks.length} chunks for meeting ${meetingId}`);
      return stored;
    } catch (error) {
      logger.error(`[RAG-CHUNKS] embedTranscriptChunks failed for meeting ${meetingId}:`, error);
      return 0;
    }
  }

  /**
   * Similarity search over MeetingChunk table using cosine similarity in app.
   */
  async searchChunks(
    projectId: string,
    query: string,
    limit: number = 5
  ): Promise<{ content: string; meetingId: string; chunkIndex: number; distance: number }[]> {
    try {
      const queryVector = await this.generateEmbedding(query);

      const rows: any[] = await prisma.$queryRaw(
        Prisma.sql`
          SELECT "content", "meetingId", "chunkIndex", "embedding"
          FROM "meeting_chunks"
          WHERE "projectId" = ${projectId}
        `
      );

      const scored = rows
        .map((r) => {
          const embedding = Array.isArray(r.embedding)
            ? r.embedding
            : typeof r.embedding === 'string'
              ? JSON.parse(r.embedding)
              : [];

          if (!Array.isArray(embedding) || embedding.length !== queryVector.length) {
            return null;
          }

          const similarity = this.cosineSimilarity(queryVector, embedding as number[]);
          return {
            content: r.content,
            meetingId: r.meetingId,
            chunkIndex: r.chunkIndex,
            distance: 1 - similarity,
          };
        })
        .filter((row): row is { content: string; meetingId: string; chunkIndex: number; distance: number } => row !== null)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, limit);

      return scored;
    } catch (error) {
      logger.error('[RAG-CHUNKS] searchChunks failed:', error);
      return [];
    }
  }

  /**
   * Delete all chunks for a meeting (used during reprocessing).
   */
  async deleteChunks(meetingId: string): Promise<void> {
    try {
      await prisma.$executeRaw`
        DELETE FROM "meeting_chunks" WHERE "meetingId" = ${meetingId}
      `;
    } catch (error) {
      logger.warn(`[RAG-CHUNKS] deleteChunks failed for meeting ${meetingId}:`, error);
    }
  }

  /**
   * Generate a cuid-like ID for raw SQL inserts.
   */
  private cuid(): string {
    // Simple cuid-compatible random id
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let id = 'c';
    for (let i = 0; i < 24; i++) {
      id += chars[Math.floor(Math.random() * chars.length)];
    }
    return id;
  }

  /**
   * Get project knowledge base as context
   */
  async getProjectKnowledge(projectId: string, topic?: string): Promise<string> {
    try {
      let embeddings;

      if (topic) {
        // Semantic search for topic
        embeddings = await this.searchSimilar(projectId, topic, 10);
      } else {
        // Get recent embeddings
        const recent = await prisma.embedding.findMany({
          where: { projectId },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            content: true,
            referenceType: true,
          },
        });

        embeddings = recent.map(e => ({
          content: e.content,
          referenceType: e.referenceType,
          id: '',
          referenceId: '',
        }));
      }

      if (embeddings.length === 0) {
        return 'No prior knowledge available for this project.';
      }

      let knowledge = 'Project Knowledge:\n\n';
      embeddings.forEach((item, index) => {
        knowledge += `${index + 1}. [${item.referenceType.toUpperCase()}]\n`;
        knowledge += `${item.content.substring(0, 150)}...\n\n`;
      });

      return knowledge;
    } catch (error) {
      logger.error('Failed to get project knowledge:', error);
      return '';
    }
  }
}

export const embeddingService = new EmbeddingService();
export default EmbeddingService;
