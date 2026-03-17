-- Add userId to support user-based membership management while keeping email compatibility.
ALTER TABLE "project_members"
ADD COLUMN IF NOT EXISTS "userId" TEXT;

-- Backfill userId from users table by matching normalized email.
UPDATE "project_members" pm
SET "userId" = u."id"
FROM "users" u
WHERE lower(pm."email") = lower(u."email")
  AND pm."userId" IS NULL;

-- Add FK for referential integrity.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'project_members_userId_fkey'
      AND table_name = 'project_members'
  ) THEN
    ALTER TABLE "project_members"
    ADD CONSTRAINT "project_members_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Unique membership enforcement for user-based APIs.
CREATE UNIQUE INDEX IF NOT EXISTS "project_members_projectId_userId_key"
ON "project_members"("projectId", "userId")
WHERE "userId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "project_members_userId_idx"
ON "project_members"("userId");
