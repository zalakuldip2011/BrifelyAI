-- CreateEnum
CREATE TYPE "MeetingType" AS ENUM ('PROJECT', 'INDIVIDUAL');

-- AlterTable: Add meetingType column with default PROJECT
ALTER TABLE "meetings" ADD COLUMN "meetingType" "MeetingType" NOT NULL DEFAULT 'PROJECT';

-- AlterTable: Add sentiment column
ALTER TABLE "meetings" ADD COLUMN "sentiment" TEXT;

-- AlterTable: Make projectId nullable on meetings
ALTER TABLE "meetings" ALTER COLUMN "projectId" DROP NOT NULL;

-- AlterTable: Make projectId nullable on actions
ALTER TABLE "actions" ALTER COLUMN "projectId" DROP NOT NULL;

-- AlterTable: Make projectId nullable on decisions
ALTER TABLE "decisions" ALTER COLUMN "projectId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "meetings_meetingType_idx" ON "meetings"("meetingType");

-- Add constraint: INDIVIDUAL meetings must have NULL projectId
-- PROJECT meetings must have non-NULL projectId
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_type_project_check" 
  CHECK (
    ("meetingType" = 'INDIVIDUAL' AND "projectId" IS NULL) OR
    ("meetingType" = 'PROJECT' AND "projectId" IS NOT NULL)
  );
