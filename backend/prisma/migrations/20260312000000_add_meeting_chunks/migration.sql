-- Create meeting_chunks table with JSON embedding payload.
-- This keeps the feature working even when pgvector extension is unavailable.
CREATE TABLE IF NOT EXISTS "meeting_chunks" (
    "id"         TEXT        NOT NULL,
    "meetingId"  TEXT        NOT NULL,
    "projectId"  TEXT        NOT NULL,
    "chunkIndex" INTEGER     NOT NULL,
    "content"    TEXT        NOT NULL,
    "embedding"  JSONB       NOT NULL,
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

-- Note: vector index intentionally omitted for compatibility.
