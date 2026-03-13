/**
 * Transcript chunking utility for RAG embeddings.
 *
 * Splits a meeting transcript into overlapping, speaker-aware chunks
 * suitable for embedding with text-embedding-3-small (8 191 token limit).
 */

export interface TranscriptChunk {
  meetingId: string;
  projectId: string;
  chunkIndex: number;
  content: string;
}

/** Rough token estimate: 1 token ≈ 4 chars for English text */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const MIN_CHUNK_TOKENS = 60;   // skip tiny tail chunks
const MAX_CHUNK_TOKENS = 800;  // hard upper bound per chunk
const TARGET_CHUNK_TOKENS = 600;

/**
 * Split a full transcript (multi-speaker text) into chunks of ~500-800 tokens.
 *
 * Strategy:
 *  1. Split on speaker turns ("Speaker: …").
 *  2. Accumulate turns until we hit the target size.
 *  3. Flush and start next chunk — never break mid-turn when possible.
 *  4. Deduplicate identical consecutive chunks.
 */
export function chunkTranscript(
  transcript: string,
  meetingId: string,
  projectId: string,
): TranscriptChunk[] {
  if (!transcript || transcript.trim().length === 0) return [];

  // Split on speaker turns: lines that start with a name followed by a colon
  // e.g.  "John: Hello everyone"
  const turnPattern = /^([A-Za-z][A-Za-z0-9 ._-]{0,40}):\s*/;
  const lines = transcript.split('\n');

  // Group lines into speaker turns
  const turns: string[] = [];
  let currentTurn = '';

  for (const line of lines) {
    if (turnPattern.test(line) && currentTurn.length > 0) {
      turns.push(currentTurn.trim());
      currentTurn = line;
    } else {
      currentTurn += (currentTurn ? '\n' : '') + line;
    }
  }
  if (currentTurn.trim()) turns.push(currentTurn.trim());

  // If no speaker turns detected, fall back to sentence-level splitting
  if (turns.length <= 1) {
    return chunkPlainText(transcript, meetingId, projectId);
  }

  const chunks: TranscriptChunk[] = [];
  let buffer = '';
  let chunkIndex = 0;
  const seen = new Set<string>();

  for (const turn of turns) {
    const combinedTokens = estimateTokens(buffer + '\n' + turn);

    if (buffer && combinedTokens > TARGET_CHUNK_TOKENS) {
      // Flush current buffer as a chunk
      const content = buffer.trim();
      if (estimateTokens(content) >= MIN_CHUNK_TOKENS && !seen.has(content)) {
        seen.add(content);
        chunks.push({ meetingId, projectId, chunkIndex, content });
        chunkIndex++;
      }
      buffer = turn;
    } else {
      buffer += (buffer ? '\n' : '') + turn;
    }

    // Safety: if a single turn exceeds max, force-split it
    if (estimateTokens(buffer) > MAX_CHUNK_TOKENS) {
      const subChunks = splitLongText(buffer, MAX_CHUNK_TOKENS);
      for (const sc of subChunks) {
        if (estimateTokens(sc) >= MIN_CHUNK_TOKENS && !seen.has(sc)) {
          seen.add(sc);
          chunks.push({ meetingId, projectId, chunkIndex, content: sc });
          chunkIndex++;
        }
      }
      buffer = '';
    }
  }

  // Flush remaining buffer
  if (buffer.trim()) {
    const content = buffer.trim();
    if (estimateTokens(content) >= MIN_CHUNK_TOKENS && !seen.has(content)) {
      seen.add(content);
      chunks.push({ meetingId, projectId, chunkIndex, content });
    }
  }

  return chunks;
}

/**
 * Fallback: chunk plain text (no speaker turns) by sentence boundaries.
 */
function chunkPlainText(
  text: string,
  meetingId: string,
  projectId: string,
): TranscriptChunk[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: TranscriptChunk[] = [];
  let buffer = '';
  let chunkIndex = 0;
  const seen = new Set<string>();

  for (const sentence of sentences) {
    if (buffer && estimateTokens(buffer + ' ' + sentence) > TARGET_CHUNK_TOKENS) {
      const content = buffer.trim();
      if (estimateTokens(content) >= MIN_CHUNK_TOKENS && !seen.has(content)) {
        seen.add(content);
        chunks.push({ meetingId, projectId, chunkIndex, content });
        chunkIndex++;
      }
      buffer = sentence;
    } else {
      buffer += (buffer ? ' ' : '') + sentence;
    }
  }

  if (buffer.trim()) {
    const content = buffer.trim();
    if (estimateTokens(content) >= MIN_CHUNK_TOKENS && !seen.has(content)) {
      seen.add(content);
      chunks.push({ meetingId, projectId, chunkIndex, content });
    }
  }

  return chunks;
}

/**
 * Force-split a long block of text at sentence boundaries.
 */
function splitLongText(text: string, maxTokens: number): string[] {
  const parts: string[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let buffer = '';

  for (const sentence of sentences) {
    if (buffer && estimateTokens(buffer + ' ' + sentence) > maxTokens) {
      parts.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer += (buffer ? ' ' : '') + sentence;
    }
  }
  if (buffer.trim()) parts.push(buffer.trim());

  // If we still have oversized parts (no sentence breaks), hard-split by chars
  const result: string[] = [];
  const charLimit = maxTokens * 4;
  for (const part of parts) {
    if (part.length <= charLimit) {
      result.push(part);
    } else {
      for (let i = 0; i < part.length; i += charLimit) {
        result.push(part.substring(i, i + charLimit));
      }
    }
  }

  return result;
}
