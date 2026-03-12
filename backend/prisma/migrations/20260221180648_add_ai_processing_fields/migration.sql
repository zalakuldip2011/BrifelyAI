emon] 3.1.11
[nodemon] to restart at any time, enter `rs`       
[nodemon] watching path(s): src\**\*
[nodemon] watching extensions: ts
[nodemon] starting `ts-node src/server.ts src/server.ts`
info: Recall API configured for region: ap-northeast-1 {"service":"brieflyai-backend","timestamp":"2026-02-22 00:42:05"}
info: ✓ Database connected successfully {"service":"brieflyai-backend","timestamp":"2026-02-22 00:42:06"}
Error: listen EADDRINUSE: address already in use :::5000
    at Server.setupListenHandle [as _listen2] (node:net:1940:16)
    at listenInCluster (node:net:1997:12)
    at Server.listen (node:net:2102:7)
    at Function.listen (K:\SEM-6\SGP\BrifelyAI\backend\node_modules\express\lib\application.js:635:24)
    at startServer (K:\SEM-6\SGP\BrifelyAI\backend\src\server.ts:13:9) {
  code: 'EADDRINUSE',
  errno: -4091,
  syscall: 'listen',
  address: '::',
  port: 5000
}
[nodemon] app crashed - waiting for file changes before starting...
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
