import { Prisma } from '@prisma/client';
import prisma from '../config/database';
import { CreateProjectInput, UpdateProjectInput } from '../validators/project.validator';

interface ProjectMemberView {
  id: string;
  projectId: string;
  userId?: string;
  email: string;
  role: 'OWNER' | 'MEMBER';
  addedAt: Date;
}

interface ProjectInvitationView {
  id: string;
  projectId: string;
  receiverId: string;
  receiverEmail: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  expiresAt: Date | null;
  createdAt: Date;
  projectName: string;
  senderName: string;
}

export class ProjectService {
  private static hasProjectMemberUserIdColumn: boolean | null = null;

  private static async supportsProjectMemberUserId(): Promise<boolean> {
    if (this.hasProjectMemberUserIdColumn !== null) {
      return this.hasProjectMemberUserIdColumn;
    }

    const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>(
      Prisma.sql`
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'project_members'
            AND column_name = 'userId'
        ) AS "exists"
      `
    );

    this.hasProjectMemberUserIdColumn = rows[0]?.exists === true;
    return this.hasProjectMemberUserIdColumn;
  }

  static async create(userId: string, data: CreateProjectInput) {
    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          userId,
          name: data.name,
          description: data.description,
        },
        include: {
          _count: {
            select: {
              meetings: true,
            },
          },
        },
      });

      const owner = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });

      if (owner?.email) {
        const supportsUserId = await this.supportsProjectMemberUserId();
        if (supportsUserId) {
          await tx.$executeRaw(
            Prisma.sql`
              INSERT INTO "project_members" ("id", "projectId", "userId", "email", "role", "addedAt")
              VALUES (gen_random_uuid()::text, ${created.id}, ${userId}, ${owner.email.toLowerCase()}, 'OWNER'::"ProjectMemberRole", NOW())
              ON CONFLICT ("projectId", "email")
              DO UPDATE SET "role" = 'OWNER'::"ProjectMemberRole", "userId" = ${userId}, "removedAt" = NULL
            `
          );
        } else {
          await tx.$executeRaw(
            Prisma.sql`
              INSERT INTO "project_members" ("id", "projectId", "email", "role", "addedAt")
              VALUES (gen_random_uuid()::text, ${created.id}, ${owner.email.toLowerCase()}, 'OWNER'::"ProjectMemberRole", NOW())
              ON CONFLICT ("projectId", "email")
              DO UPDATE SET "role" = 'OWNER'::"ProjectMemberRole", "removedAt" = NULL
            `
          );
        }
      }

      return created;
    });

    return project;
  }

  static async addMember(userId: string, projectId: string, email: string): Promise<ProjectInvitationView> {
    return this.addMemberByEmail(userId, projectId, email);
  }

  static async listMembers(userId: string, projectId: string): Promise<ProjectMemberView[]> {
    const supportsUserId = await this.supportsProjectMemberUserId();
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { userId: true },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    if (project.userId !== userId) {
      throw new Error('FORBIDDEN');
    }

    const members = supportsUserId
      ? await prisma.$queryRaw<ProjectMemberView[]>(
          Prisma.sql`
            SELECT "id", "projectId", "userId", "email", "role", "addedAt"
            FROM "project_members"
            WHERE "projectId" = ${projectId}
              AND "removedAt" IS NULL
            ORDER BY "role" ASC, "addedAt" ASC
          `
        )
      : await prisma.$queryRaw<ProjectMemberView[]>(
          Prisma.sql`
            SELECT "id", "projectId", "email", "role", "addedAt"
            FROM "project_members"
            WHERE "projectId" = ${projectId}
              AND "removedAt" IS NULL
            ORDER BY "role" ASC, "addedAt" ASC
          `
        );

    return members;
  }

  static async getAll(userId: string) {
    const requester = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    const requesterEmail = requester?.email?.toLowerCase();

    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { userId },
          {
            members: {
              some: ({
                userId,
                removedAt: null,
              } as any),
            },
          },
          requesterEmail
            ? {
                members: {
                  some: ({
                    email: requesterEmail,
                    removedAt: null,
                  } as any),
                },
              }
            : { id: '__NO_MATCH__' },
        ],
      },
      include: {
        _count: {
          select: {
            meetings: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return projects;
  }

  static async getById(userId: string, projectId: string) {
    const requester = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    const requesterEmail = requester?.email?.toLowerCase();

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { userId },
          {
            members: {
              some: ({
                userId,
                removedAt: null,
              } as any),
            },
          },
          requesterEmail
            ? {
                members: {
                  some: ({
                    email: requesterEmail,
                    removedAt: null,
                  } as any),
                },
              }
            : { id: '__NO_MATCH__' },
        ],
      },
      include: {
        meetings: {
          orderBy: { updatedAt: 'desc' },
          take: 10,
          include: {
            _count: {
              select: {
                actions: true,
                decisions: true,
              },
            },
          },
        },
        _count: {
          select: {
            meetings: true,
            embeddings: true,
          },
        },
      },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    return project;
  }

  static async update(userId: string, projectId: string, data: UpdateProjectInput) {
    const existing = await prisma.project.findFirst({
      where: { id: projectId, userId },
    });

    if (!existing) {
      throw new Error('Project not found');
    }

    const project = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
      },
      include: {
        _count: {
          select: {
            meetings: true,
          },
        },
      },
    });

    return project;
  }

  static async delete(userId: string, projectId: string) {
    const existing = await prisma.project.findFirst({
      where: { id: projectId, userId },
    });

    if (!existing) {
      throw new Error('Project not found');
    }

    await prisma.project.delete({
      where: { id: projectId },
    });

    return { message: 'Project deleted successfully' };
  }

  static async getStats(userId: string, projectId: string) {
    const requester = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    const requesterEmail = requester?.email?.toLowerCase();

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { userId },
          {
            members: {
              some: ({
                userId,
                removedAt: null,
              } as any),
            },
          },
          requesterEmail
            ? {
                members: {
                  some: ({
                    email: requesterEmail,
                    removedAt: null,
                  } as any),
                },
              }
            : { id: '__NO_MATCH__' },
        ],
      },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    const [meetingCount, actionStats, decisionCount] = await Promise.all([
      prisma.meeting.count({ where: { projectId } }),
      prisma.action.groupBy({
        by: ['status'],
        where: { meeting: { projectId } },
        _count: true,
      }),
      prisma.decision.count({ where: { meeting: { projectId } } }),
    ]);

    type ActionStat = { status: string; _count: number };

    const stats = {
      totalMeetings: meetingCount,
      totalDecisions: decisionCount,
      actions: {
        total: (actionStats as ActionStat[]).reduce((acc: number, curr: ActionStat) => acc + curr._count, 0),
        pending: (actionStats as ActionStat[]).find((s: ActionStat) => s.status === 'pending')?._count || 0,
        completed: (actionStats as ActionStat[]).find((s: ActionStat) => s.status === 'completed')?._count || 0,
      },
    };

    return stats;
  }

  static async addMemberByEmail(userId: string, projectId: string, email: string): Promise<ProjectInvitationView> {
    const normalizedEmail = email.trim().toLowerCase();
    const supportsUserId = await this.supportsProjectMemberUserId();

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        name: true,
        userId: true,
        user: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    if (project.userId !== userId) {
      throw new Error('FORBIDDEN');
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    if (user.id === userId) {
      throw new Error('CANNOT_ADD_SELF');
    }

    const invitation = await prisma.$transaction(async (tx) => {
        const existing = supportsUserId
          ? await tx.$queryRaw<Array<{ id: string }>>(
              Prisma.sql`
                SELECT "id"
                FROM "project_members"
                WHERE "projectId" = ${projectId}
                  AND "userId" = ${user.id}
                  AND "removedAt" IS NULL
                LIMIT 1
              `
            )
          : await tx.$queryRaw<Array<{ id: string }>>(
              Prisma.sql`
                SELECT "id"
                FROM "project_members"
                WHERE "projectId" = ${projectId}
                  AND "email" = ${normalizedEmail}
                  AND "removedAt" IS NULL
                LIMIT 1
              `
            );

        if (existing.length > 0) {
          throw new Error('MEMBER_EXISTS');
        }

        const existingInvitation = await tx.projectInvitation.findUnique({
          where: {
            projectId_receiverId: {
              projectId,
              receiverId: user.id,
            },
          },
        });

        if (existingInvitation?.status === 'PENDING') {
          throw new Error('INVITATION_PENDING');
        }

        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        if (existingInvitation) {
          return tx.projectInvitation.update({
            where: { id: existingInvitation.id },
            data: {
              status: 'PENDING',
              senderId: userId,
              expiresAt,
            },
          });
        }

        return tx.projectInvitation.create({
          data: {
            projectId,
            senderId: userId,
            receiverId: user.id,
            expiresAt,
          },
        });
      });

    return {
      id: invitation.id,
      projectId: invitation.projectId,
      receiverId: invitation.receiverId,
      receiverEmail: normalizedEmail,
      status: invitation.status as 'PENDING' | 'ACCEPTED' | 'REJECTED',
      expiresAt: invitation.expiresAt,
      createdAt: invitation.createdAt,
      projectName: project.name,
      senderName: project.user?.name || 'Project owner',
    };
  }

  static async removeMember(requesterId: string, projectId: string, targetUserId: string) {
    const supportsUserId = await this.supportsProjectMemberUserId();
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    if (project.userId !== requesterId) {
      throw new Error('FORBIDDEN');
    }

    if (targetUserId === project.userId) {
      throw new Error('CANNOT_REMOVE_OWNER');
    }

    if (targetUserId === requesterId) {
      throw new Error('CANNOT_REMOVE_SELF');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    });

    if (!targetUser) {
      throw new Error('USER_NOT_FOUND');
    }

    const normalizedEmail = targetUser.email.toLowerCase();

    const result = await prisma.$transaction(async (tx) => {
      const existing = supportsUserId
        ? await tx.$queryRaw<Array<{ id: string }>>(
            Prisma.sql`
              SELECT "id"
              FROM "project_members"
              WHERE "projectId" = ${projectId}
                AND "userId" = ${targetUserId}
                AND "removedAt" IS NULL
              LIMIT 1
            `
          )
        : await tx.$queryRaw<Array<{ id: string }>>(
            Prisma.sql`
              SELECT "id"
              FROM "project_members"
              WHERE "projectId" = ${projectId}
                AND "email" = ${normalizedEmail}
                AND "removedAt" IS NULL
              LIMIT 1
            `
          );

      if (existing.length === 0) {
        throw new Error('MEMBER_NOT_FOUND');
      }

      if (supportsUserId) {
        await tx.$executeRaw(
          Prisma.sql`
            UPDATE "project_members"
            SET "removedAt" = NOW()
            WHERE "projectId" = ${projectId}
              AND "userId" = ${targetUserId}
          `
        );
      } else {
        await tx.$executeRaw(
          Prisma.sql`
            UPDATE "project_members"
            SET "removedAt" = NOW()
            WHERE "projectId" = ${projectId}
              AND "email" = ${normalizedEmail}
          `
        );
      }

      return { removedUserId: targetUserId, projectId };
    });

    return result;
  }

  static async removeMemberById(requesterId: string, projectId: string, memberId: string) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!project) {
      throw new Error('Project not found');
    }

    if (project.userId !== requesterId) {
      throw new Error('FORBIDDEN');
    }

    const memberRows = await prisma.$queryRaw<Array<{ id: string; role: 'OWNER' | 'MEMBER'; userId: string | null }>>(
      Prisma.sql`
        SELECT "id", "role", "userId"
        FROM "project_members"
        WHERE "id" = ${memberId}
          AND "projectId" = ${projectId}
          AND "removedAt" IS NULL
        LIMIT 1
      `
    );

    const member = memberRows[0];
    if (!member) {
      throw new Error('MEMBER_NOT_FOUND');
    }

    if (member.role === 'OWNER') {
      throw new Error('CANNOT_REMOVE_OWNER');
    }

    if (member.userId && member.userId === requesterId) {
      throw new Error('CANNOT_REMOVE_SELF');
    }

    await prisma.$executeRaw(
      Prisma.sql`
        UPDATE "project_members"
        SET "removedAt" = NOW()
        WHERE "id" = ${memberId}
          AND "projectId" = ${projectId}
      `
    );

    return {
      removedMemberId: memberId,
      removedUserId: member.userId,
      projectId,
    };
  }
}

export const projectService = new ProjectService();
