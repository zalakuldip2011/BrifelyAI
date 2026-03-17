-- CreateEnum
CREATE TYPE "ProjectMemberRole" AS ENUM ('OWNER', 'MEMBER');

-- CreateTable
CREATE TABLE "project_members" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "role" "ProjectMemberRole" NOT NULL DEFAULT 'MEMBER',
  "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_members_projectId_email_key" ON "project_members"("projectId", "email");
CREATE INDEX "project_members_projectId_idx" ON "project_members"("projectId");
CREATE INDEX "project_members_email_idx" ON "project_members"("email");

-- AddForeignKey
ALTER TABLE "project_members"
ADD CONSTRAINT "project_members_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "projects"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill existing project owners so ownership checks work immediately.
INSERT INTO "project_members" ("id", "projectId", "email", "role", "addedAt")
SELECT gen_random_uuid()::text, p.id, lower(u.email), 'OWNER'::"ProjectMemberRole", NOW()
FROM "projects" p
JOIN "users" u ON u.id = p."userId"
ON CONFLICT ("projectId", "email") DO NOTHING;
