-- AlterTable
ALTER TABLE "meetings" ADD COLUMN "detectedMeetingType" TEXT;
ALTER TABLE "meetings" ADD COLUMN "meetingContext" JSONB;
ALTER TABLE "meetings" ADD COLUMN "openQuestions" TEXT[] DEFAULT ARRAY[]::TEXT[];
