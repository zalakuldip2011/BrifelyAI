-- Drop old notification settings table as it's now part of the proper Notification model
DROP TABLE IF EXISTS "user_notification_settings" CASCADE;

-- Create ProjectInvitation table
CREATE TABLE IF NOT EXISTS "project_invitations" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "receiverId" TEXT NOT NULL,
  "status" VARCHAR(255) NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_invitations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects" ("id") ON DELETE CASCADE,
  CONSTRAINT "project_invitations_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users" ("id") ON DELETE CASCADE,
  CONSTRAINT "project_invitations_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "users" ("id") ON DELETE CASCADE,
  CONSTRAINT "project_invitations_projectId_receiverId_key" UNIQUE ("projectId", "receiverId")
);

-- Create indexes for ProjectInvitation
CREATE INDEX "project_invitations_projectId_idx" ON "project_invitations" ("projectId");
CREATE INDEX "project_invitations_receiverId_idx" ON "project_invitations" ("receiverId");
CREATE INDEX "project_invitations_senderId_idx" ON "project_invitations" ("senderId");
CREATE INDEX "project_invitations_status_idx" ON "project_invitations" ("status");

-- Create Notification table
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "type" VARCHAR(255) NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "data" JSONB,
  "read" BOOLEAN NOT NULL DEFAULT false,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
);

-- Create indexes for Notification
CREATE INDEX "notifications_userId_idx" ON "notifications" ("userId");
CREATE INDEX "notifications_read_idx" ON "notifications" ("read");
CREATE INDEX "notifications_type_idx" ON "notifications" ("type");
CREATE INDEX "notifications_createdAt_idx" ON "notifications" ("createdAt");

-- Recreate user_notification_settings as a normal table for backward compatibility
CREATE TABLE IF NOT EXISTS "user_notification_settings" (
  "userId" TEXT NOT NULL PRIMARY KEY,
  "emailSummaryEnabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_notification_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
);
