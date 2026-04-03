/*
  Warnings:

  - You are about to drop the column `deadline` on the `actions` table. All the data in the column will be lost.
  - You are about to drop the column `owner` on the `actions` table. All the data in the column will be lost.
  - You are about to drop the column `task` on the `actions` table. All the data in the column will be lost.
  - You are about to drop the column `context` on the `decisions` table. All the data in the column will be lost.
  - You are about to drop the column `decisionText` on the `decisions` table. All the data in the column will be lost.
  - Added the required column `projectId` to the `actions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `actions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `actions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `projectId` to the `decisions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `decisions` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "actions" DROP COLUMN "deadline",
DROP COLUMN "owner",
DROP COLUMN "task",
ADD COLUMN     "assignedTo" TEXT,
ADD COLUMN     "context" TEXT,
ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "projectId" TEXT NOT NULL,
ADD COLUMN     "title" TEXT NOT NULL,
ADD COLUMN     "userId" TEXT NOT NULL,
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "decisions" DROP COLUMN "context",
DROP COLUMN "decisionText",
ADD COLUMN     "confidence" DOUBLE PRECISION,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "participants" TEXT,
ADD COLUMN     "projectId" TEXT NOT NULL,
ADD COLUMN     "title" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "actions_projectId_idx" ON "actions"("projectId");

-- CreateIndex
CREATE INDEX "actions_userId_idx" ON "actions"("userId");

-- CreateIndex
CREATE INDEX "decisions_projectId_idx" ON "decisions"("projectId");
