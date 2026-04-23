import { PrismaClient, Meeting, MeetingStatus, MeetingType } from '@prisma/client';
import { ProcessedTranscript } from './recall.service';
import logger from '../config/logger';

const prisma = new PrismaClient();

// ── State Machine ──────────────────────────────────────────────────────────
// Defines every legal status transition.  Any transition not listed here
// (except → FAILED which is always allowed) will be rejected with a warning.
const ALLOWED_TRANSITIONS: Record<MeetingStatus, MeetingStatus[]> = {
  SCHEDULED:   ['PENDING', 'FAILED'],                    // cron triggers → PENDING
  PENDING:     ['RECORDING', 'COMPLETED', 'FAILED'],
  RECORDING:   ['COMPLETED', 'PROCESSING', 'FAILED'],
  COMPLETED:   ['PROCESSING', 'FAILED'],
  PROCESSING:  ['TRANSCRIBED', 'FAILED'],
  TRANSCRIBED: ['PROCESSED', 'PROCESSING', 'FAILED'],   // allow re-trigger of AI
  PROCESSED:   ['FAILED'],
  FAILED:      ['PROCESSING'],                           // allow reprocessing after failure
};

export { MeetingType };

/**
 * Guard that checks whether a transition is allowed.
 * Returns true if it is, false (with a warning log) if it isn't.
 * FAILED is always reachable from any state.
 */
function isTransitionAllowed(
  from: MeetingStatus,
  to: MeetingStatus,
  meetingId: string,
): boolean {
  if (from === to) {
    // Idempotent no-op – not an error, just skip.
    logger.debug(`[STATE] No-op transition ${from} → ${to} for meeting ${meetingId}`);
    return false;
  }
  // FAILED is always reachable
  if (to === 'FAILED') return true;

  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    logger.warn(`[STATE] ⛔ Illegal transition ${from} → ${to} blocked for meeting ${meetingId}`);
    return false;
  }
  return true;
}

interface CreateMeetingData {
  projectId?: string | null;
  userId: string;
  meetingUrl?: string;
  recallBotId?: string;
  title?: string;
  scheduledAt?: Date;
  meetingType?: MeetingType;
  status?: MeetingStatus;
  meetingContext?: object;
}

interface UpdateMeetingData {
  title?: string;
  status?: MeetingStatus;
  transcript?: string;
  transcriptJson?: object;
  summary?: string;
  videoUrl?: string;
  duration?: number;
  speakersData?: object;
  meetingContext?: object;
}

class MeetingService {
  /**
   * Create a new meeting
   */
  async create(data: CreateMeetingData): Promise<Meeting> {
    const meetingType = data.meetingType || (data.projectId ? 'PROJECT' : 'INDIVIDUAL');

    // Enforce constraint: INDIVIDUAL meetings must not have projectId
    if (meetingType === 'INDIVIDUAL' && data.projectId) {
      throw new Error('Individual meetings cannot be linked to a project');
    }
    // Enforce constraint: PROJECT meetings must have projectId
    if (meetingType === 'PROJECT' && !data.projectId) {
      throw new Error('Project meetings must have a projectId');
    }

    return prisma.meeting.create({
      data: {
        projectId: data.projectId || null,
        userId: data.userId,
        meetingType,
        meetingUrl: data.meetingUrl,
        recallBotId: data.recallBotId,
        title: data.title || 'Untitled Meeting',
        status: data.status || 'PENDING',
        scheduledAt: data.scheduledAt,
        meetingContext: data.meetingContext || undefined,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * Get meeting by ID
   */
  async getById(meetingId: string, userId: string, userEmail?: string): Promise<Meeting | null> {
    const normalizedEmail = userEmail?.toLowerCase();

    // First check if user created the meeting or is a current member
    let meeting = await prisma.meeting.findFirst({
      where: {
        id: meetingId,
        OR: [
          { userId },
          ...(normalizedEmail
            ? [
                {
                  project: {
                    members: {
                      some: ({
                        email: normalizedEmail,
                        removedAt: null,
                      } as any),
                    },
                  },
                },
              ]
            : []),
        ],
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
        actions: true,
        decisions: true,
      },
    });

    // If not found, check if this was a past meeting (created before removal)
    if (!meeting && normalizedEmail) {
      meeting = await prisma.meeting.findFirst({
        where: {
          id: meetingId,
          project: {
            members: {
              some: {
                email: normalizedEmail,
              },
            },
          },
        },
        include: {
          project: {
            select: {
              id: true,
              name: true,
            },
          },
          actions: true,
          decisions: true,
        },
      });

      // If found, verify it's a historical meeting (created before removal)
      if (meeting) {
        const member = await prisma.projectMember.findFirst({
          where: {
            projectId: meeting.projectId!,
            email: normalizedEmail,
          },
          select: ({
            removedAt: true,
          } as any),
        });
        const removedAt = (member as any)?.removedAt as Date | null | undefined;

        // Only allow if meeting was created before member was removed
        if (!member || !removedAt || meeting.createdAt < removedAt) {
          return meeting;
        }
        meeting = null;
      }
    }

    return meeting;
  }

  /**
   * Get meeting by Recall bot ID
   */
  async getByBotId(botId: string): Promise<Meeting | null> {
    return prisma.meeting.findFirst({
      where: {
        recallBotId: botId,
      },
    });
  }

  /**
   * Get all meetings for a project
   */
  async getByProject(projectId: string, userId: string, userEmail?: string): Promise<Meeting[]> {
    const normalizedEmail = userEmail?.toLowerCase();

    // Get meetings where user is current owner or current member
    const meetings = await prisma.meeting.findMany({
      where: {
        projectId,
        OR: [
          { userId },
          ...(normalizedEmail
            ? [
                {
                  project: {
                    members: {
                      some: ({
                        email: normalizedEmail,
                        removedAt: null,
                      } as any),
                    },
                  },
                },
              ]
            : []),
        ],
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
              project: {
                select: {
                  id: true,
                  name: true,
                },
              },
              actions: true,
              decisions: true,
      },
    });

    // If user is not an active member, check if they have removed historical meetings
    if (meetings.length === 0 && normalizedEmail) {
      const member = await prisma.projectMember.findFirst({
        where: ({
          projectId,
          email: normalizedEmail,
          removedAt: { not: null },
        } as any),
        select: ({ removedAt: true } as any),
      });

      if (member?.removedAt) {
        // User was removed, get only meetings created before removal
        const historicalMeetings = await prisma.meeting.findMany({
          where: {
            projectId,
            createdAt: {
              lt: member.removedAt,
            },
          },
          orderBy: {
            updatedAt: 'desc',
          },
          include: {
            project: {
              select: {
                id: true,
                name: true,
              },
            },
            actions: true,
            decisions: true,
          },
        });
        return historicalMeetings;
      }
    }

    return meetings;
  }

  /**
   * Get all meetings for a user
   */
  async getByUser(userId: string, userEmail?: string, limit?: number, meetingType?: MeetingType): Promise<Meeting[]> {
    const normalizedEmail = userEmail?.toLowerCase();

    const where =
      meetingType === 'INDIVIDUAL'
        ? {
            userId,
            meetingType,
          }
        : meetingType === 'PROJECT'
          ? {
              meetingType,
              OR: [
                { userId },
                ...(normalizedEmail
                  ? [
                      {
                        project: {
                          members: {
                            some: ({
                              email: normalizedEmail,
                              removedAt: null,
                            } as any),
                          },
                        },
                      },
                    ]
                  : []),
              ],
            }
          : {
              OR: [
                { userId },
                ...(normalizedEmail
                  ? [
                      {
                        meetingType: 'PROJECT' as MeetingType,
                        project: {
                          members: {
                            some: ({
                              email: normalizedEmail,
                              removedAt: null,
                            } as any),
                          },
                        },
                      },
                    ]
                  : []),
              ],
            };

    let meetings = await prisma.meeting.findMany({
      where,
      orderBy: {
        updatedAt: 'desc',
      },
      take: limit,
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
            actions: true,
            decisions: true,
      },
    });

    // Add historical meetings for removed members
    if (normalizedEmail && meetingType !== 'INDIVIDUAL') {
      const removedFromProjects = await prisma.projectMember.findMany({
        where: ({
          email: normalizedEmail,
          removedAt: { not: null },
        } as any),
        select: ({
          projectId: true,
          removedAt: true,
        } as any),
      });

      if (removedFromProjects.length > 0) {
        const historicalWhere = removedFromProjects
          .filter((member) => member.removedAt)
          .map((member) => ({
            projectId: member.projectId,
            createdAt: { lt: member.removedAt! },
          }));

        const historicalMeetings = await prisma.meeting.findMany({
          where: {
            OR: historicalWhere,
          },
          orderBy: {
            updatedAt: 'desc',
          },
          include: {
            project: {
              select: {
                id: true,
                name: true,
              },
            },
            actions: true,
            decisions: true,
          },
        });

        // Combine and deduplicate
        const meetingIds = new Set(meetings.map(m => m.id));
        const deduped = [
          ...meetings,
          ...historicalMeetings.filter(m => !meetingIds.has(m.id)),
        ];
        deduped.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        meetings = limit ? deduped.slice(0, limit) : deduped;
      }
    }

    return meetings;
  }

  /**
   * Update meeting
   */
  async update(meetingId: string, data: UpdateMeetingData): Promise<Meeting> {
    return prisma.meeting.update({
      where: { id: meetingId },
      data: {
        ...data,
        processedAt: data.status === 'PROCESSED' ? new Date() : undefined,
      },
    });
  }

  /**
   * Store transcript from webhook
   */
  async storeTranscript(
    meetingId: string,
    transcript: ProcessedTranscript
  ): Promise<Meeting> {
    return prisma.meeting.update({
      where: { id: meetingId },
      data: {
        transcript: transcript.fullText,
        transcriptJson: transcript as unknown as object,
        speakersData: { speakers: transcript.speakers },
        status: 'TRANSCRIBED',
      },
    });
  }

  /**
   * Store transcript with timestamp and idempotency check
   * 
   * This method:
   * 1. Stores transcript in JSONB format
   * 2. Updates status to TRANSCRIBED (transcript_ready)
   * 3. Sets processedAt timestamp
   * 4. Is idempotent - won't duplicate if called twice
   */
  async storeTranscriptWithTimestamp(
    meetingId: string,
    transcript: ProcessedTranscript
  ): Promise<Meeting> {
    // Check if already has transcript (idempotency)
    const existing = await prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { status: true, transcript: true },
    });

    if (existing?.transcript && existing.transcript.length > 0) {
      // Transcript already exists, just return the meeting
      const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
      return meeting!;
    }

    return prisma.meeting.update({
      where: { id: meetingId },
      data: {
        transcript: transcript.fullText,
        transcriptJson: {
          fullText: transcript.fullText,
          segments: transcript.segments,
          speakers: transcript.speakers,
          fetchedAt: new Date().toISOString(),
        } as unknown as object,
        speakersData: { 
          speakers: transcript.speakers,
          count: transcript.speakers.length,
        },
        status: 'TRANSCRIBED',
        // Note: We don't set processedAt here - that's for AI processing completion
      },
    });
  }

  /**
   * Update meeting status with state-machine guard.
   * Rejects illegal transitions and returns the meeting unchanged.
   */
  async updateStatus(meetingId: string, status: MeetingStatus): Promise<Meeting> {
    // Fetch current status for guard check
    const current = await prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { status: true },
    });

    if (current && !isTransitionAllowed(current.status, status, meetingId)) {
      // Return the meeting as-is – don't mutate.
      const unchanged = await prisma.meeting.findUnique({ where: { id: meetingId } });
      return unchanged!;
    }

    logger.info(`[STATE] ✅ Transition ${current?.status ?? 'NEW'} → ${status}`, { meetingId });

    return prisma.meeting.update({
      where: { id: meetingId },
      data: {
        status,
        processedAt: status === 'PROCESSED' ? new Date() : undefined,
      },
    });
  }

  /**
   * Check if a meeting already has a stored transcript (idempotency helper).
   */
  async hasTranscript(meetingId: string): Promise<boolean> {
    const m = await prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { transcript: true },
    });
    return !!(m?.transcript && m.transcript.length > 0);
  }

  /**
   * Delete meeting
   */
  async delete(meetingId: string, userId: string): Promise<void> {
    await prisma.meeting.deleteMany({
      where: {
        id: meetingId,
        userId,
      },
    });
  }

  /**
   * Get recent meetings needing processing
   */
  async getPendingProcessing(limit = 10): Promise<Meeting[]> {
    return prisma.meeting.findMany({
      where: {
        status: 'TRANSCRIBED',
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: limit,
    });
  }

  /**
   * Get scheduled meetings that are ready to start (scheduledAt <= now)
   */
  async getScheduledReady(): Promise<Array<Pick<Meeting, 'id' | 'meetingUrl' | 'scheduledAt'>>> {
    return prisma.meeting.findMany({
      select: {
        id: true,
        meetingUrl: true,
        scheduledAt: true,
      },
      where: {
        status: 'SCHEDULED',
        scheduledAt: {
          lte: new Date(),
        },
      },
      orderBy: {
        scheduledAt: 'asc',
      },
    });
  }

  /**
   * Get all scheduled meetings for a user
   */
  async getScheduledByUser(userId: string): Promise<Meeting[]> {
    return prisma.meeting.findMany({
      where: {
        userId,
        status: 'SCHEDULED',
      },
      orderBy: {
        scheduledAt: 'asc',
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * Check for duplicate scheduled meeting (same user, same URL, same time)
   */
  async isDuplicate(userId: string, meetingUrl: string, scheduledAt: Date): Promise<boolean> {
    const existing = await prisma.meeting.findFirst({
      where: {
        userId,
        meetingUrl,
        scheduledAt,
        status: 'SCHEDULED',
      },
    });
    return !!existing;
  }
}

export const meetingService = new MeetingService();
