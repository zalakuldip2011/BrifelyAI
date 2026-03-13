-- Enable pgvector extension (idempotent)
CREATE EXTENSION IF NOT EXISTS vector;

-- Create meeting_chunks table with pgvector column
CREATE TABLE IF NOT EXISTS "meeting_chunks" (
    "id"         TEXT        NOT NULL,
    "meetingId"  TEXT        NOT NULL,
    "projectId"  TEXT        NOT NULL,
    "chunkIndex" INTEGER     NOT NULL,
    "content"    TEXT        NOT NULL,
    "embedding"  vector(1536) NOT NULL,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_chunks_pkey" PRIMARY KEY ("id")
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS "meeting_chunks_projectId_idx"
    ON "meeting_chunks" ("projectId");

CREATE INDEX IF NOT EXISTS "meeting_chunks_meetingId_idx"
    ON "meeting_chunks" ("meetingId");

-- Foreign key to meetings table
ALTER TABLE "meeting_chunks"
    ADD CONSTRAINT "meeting_chunks_meetingId_fkey"
    FOREIGN KEY ("meetingId") REFERENCES "meetings"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- HNSW index for fast approximate nearest-neighbour search
-- (much faster than brute-force for >1 000 rows)
CREATE INDEX IF NOT EXISTS "meeting_chunks_embedding_idx"
    ON "meeting_chunks"
    USING hnsw ("embedding" vector_l2_ops)
    WITH (m = 16, ef_construction = 64);
