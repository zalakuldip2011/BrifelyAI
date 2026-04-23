import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Prisma } from '@prisma/client';
import prisma from '../config/database';
import { emailService, MeetingSummaryEmailInput, MeetingSummaryEmailData } from '../services/email.service';

dotenv.config({ path: path.join(process.cwd(), '.env') });

interface CliOptions {
  meetingId?: string;
  send: boolean;
}

interface Recipient {
  email: string;
  userId: string | null;
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { send: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--meetingId' && argv[i + 1]) {
      options.meetingId = argv[i + 1];
      i += 1;
      continue;
    }

    if (arg.startsWith('--meetingId=')) {
      options.meetingId = arg.split('=')[1];
      continue;
    }

    if (arg === '--send') {
      options.send = true;
    }
  }

  return options;
}

function toIsoString(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function parseSpeakers(transcriptJson: unknown): string[] {
  if (!transcriptJson || typeof transcriptJson !== 'object') return [];

  const json = transcriptJson as { speakers?: unknown };
  if (!Array.isArray(json.speakers)) return [];

  return json.speakers
    .map((speaker) => (typeof speaker === 'string' ? speaker.trim() : ''))
    .filter((speaker) => speaker.length > 0);
}

async function getProjectRecipients(projectId: string): Promise<Recipient[]> {
  return prisma.$queryRaw<Recipient[]>(
    Prisma.sql`
      SELECT src."email", src."userId"
      FROM (
        SELECT LOWER(pm."email") AS "email", pm."userId" AS "userId", pm."addedAt" AS "addedAt"
        FROM "project_members" pm
        WHERE pm."projectId" = ${projectId}
          AND pm."email" IS NOT NULL
          AND pm."email" <> ''
          AND pm."removedAt" IS NULL

        UNION ALL

        SELECT LOWER(u."email") AS "email", u."id" AS "userId", p."createdAt" AS "addedAt"
        FROM "projects" p
        JOIN "users" u ON u."id" = p."userId"
        WHERE p."id" = ${projectId}
          AND u."email" IS NOT NULL
          AND u."email" <> ''
      ) src
      ORDER BY src."email" ASC, src."addedAt" ASC
    `
  );
}

function buildEmailData(meeting: any): MeetingSummaryEmailData {
  const keyPoints = Array.isArray(meeting.keyPoints) ? meeting.keyPoints.filter((k: unknown) => typeof k === 'string') : [];

  const decisions = Array.isArray(meeting.decisions)
    ? meeting.decisions.map((decision: any) => ({
        decision: decision.title,
        context: decision.description || undefined,
        participants:
          typeof decision.participants === 'string' && decision.participants.trim().length > 0
            ? decision.participants.split(',').map((p: string) => p.trim()).filter((p: string) => p.length > 0)
            : undefined,
      }))
    : [];

  const actionItems = Array.isArray(meeting.actions)
    ? meeting.actions.map((action: any) => ({
        task: action.title,
        owner: action.assignedTo || null,
        deadline: toIsoString(action.dueDate) || null,
        priority: undefined,
      }))
    : [];

  return {
    meetingId: meeting.id,
    meetingTitle: meeting.title || 'Untitled Meeting',
    projectName: meeting.project?.name || undefined,
    meetingDateTime: toIsoString(meeting.scheduledAt) || toIsoString(meeting.createdAt),
    participants: parseSpeakers(meeting.transcriptJson),
    executiveSummary: meeting.summary || 'No summary available',
    keyPoints,
    actionItems,
    decisions,
  };
}

async function buildEmailInput(meetingId?: string): Promise<{ input: MeetingSummaryEmailInput; recipients: string[] }> {
  const meeting = meetingId
    ? await prisma.meeting.findUnique({
        where: { id: meetingId },
        include: {
          project: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
          actions: true,
          decisions: true,
        },
      })
    : await prisma.meeting.findFirst({
        where: {
          status: 'PROCESSED',
          summary: { not: null },
        },
        orderBy: { processedAt: 'desc' },
        include: {
          project: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
          actions: true,
          decisions: true,
        },
      });

  if (!meeting) {
    throw new Error('No meeting found. Provide --meetingId or process at least one meeting first.');
  }

  const data = buildEmailData(meeting);

  if (meeting.meetingType === 'PROJECT' && meeting.projectId) {
    const recipients = Array.from(
      new Set((await getProjectRecipients(meeting.projectId)).map((recipient) => recipient.email))
    );

    return {
      input: {
        meetingType: 'PROJECT',
        projectId: meeting.projectId,
        data,
      },
      recipients,
    };
  }

  const userEmail = meeting.user?.email?.toLowerCase();

  if (!userEmail) {
    throw new Error(`Meeting ${meeting.id} has no valid user email for individual notification.`);
  }

  return {
    input: {
      meetingType: 'INDIVIDUAL',
      userId: meeting.userId,
      recipientName: meeting.user?.name || undefined,
      data,
    },
    recipients: [userEmail],
  };
}

function readNewLogChunk(startPos: number): string {
  const logPath = path.join(process.cwd(), 'logs', 'combined.log');
  if (!fs.existsSync(logPath)) return '';

  const stats = fs.statSync(logPath);
  if (stats.size <= startPos) return '';

  const fd = fs.openSync(logPath, 'r');
  try {
    const length = stats.size - startPos;
    const buffer = Buffer.alloc(length);
    fs.readSync(fd, buffer, 0, length, startPos);
    return buffer.toString('utf8');
  } finally {
    fs.closeSync(fd);
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const logPath = path.join(process.cwd(), 'logs', 'combined.log');
  const logStartPos = fs.existsSync(logPath) ? fs.statSync(logPath).size : 0;

  const { input, recipients } = await buildEmailInput(options.meetingId);

  console.log('----- Meeting Summary Email Test -----');
  console.log(`Meeting ID: ${input.data.meetingId}`);
  console.log(`Meeting Type: ${input.meetingType}`);
  console.log(`Subject Preview: Meeting Summary - ${input.data.meetingTitle || 'Untitled Meeting'}`);
  console.log(`Recipients (${recipients.length}): ${recipients.join(', ') || '(none)'}`);

  if (!options.send) {
    console.log('Mode: DRY RUN (no email sent). Use --send to send a real email.');
    return;
  }

  console.log('Mode: SEND (dispatching emails now)');
  await emailService.sendMeetingSummaryEmail(input);

  // Give logger a brief moment to flush file transport.
  await new Promise((resolve) => setTimeout(resolve, 700));

  const newLogs = readNewLogChunk(logStartPos);
  const relevant = newLogs
    .split(/\r?\n/)
    .filter((line) => line.includes(input.data.meetingId) && line.includes('[Email]'));

  if (relevant.length === 0) {
    console.log('Result: email dispatch attempted; no new [Email] log lines captured in this run.');
    return;
  }

  console.log('Result logs:');
  for (const line of relevant) {
    console.log(line);
  }
}

main()
  .catch((error) => {
    console.error('Email test script failed:', (error as Error).message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
