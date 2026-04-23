-- Add removedAt field to ProjectMember for soft delete tracking
ALTER TABLE "project_members" ADD COLUMN "removedAt" TIMESTAMP(3);

-- Create index on removedAt for efficient queries
CREATE INDEX "project_members_removedAt_idx" ON "project_members"("removedAt");
