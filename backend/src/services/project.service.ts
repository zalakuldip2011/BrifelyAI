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
              DO UPDATE SET "role" = 'OWNER'::"ProjectMemberRole", "userId" = ${userId}
            `
          );
        } else {
          await tx.$executeRaw(
            Prisma.sql`
              INSERT INTO "project_members" ("id", "projectId", "email", "role", "addedAt")
              VALUES (gen_random_uuid()::text, ${created.id}, ${owner.email.toLowerCase()}, 'OWNER'::"ProjectMemberRole", NOW())
              ON CONFLICT ("projectId", "email")
              DO UPDATE SET "role" = 'OWNER'::"ProjectMemberRole"
            `
          );
        }
      }

      return created;
    });

    return project;
  }

  static async addMember(userId: string, projectId: string, email: string): Promise<ProjectMemberView> {
    const normalizedEmail = email.trim().toLowerCase();
    const supportsUserId = await this.supportsProjectMemberUserId();

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        userId: true,
        user: {
          select: {
            email: true,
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

    if (project.user?.email) {
      if (supportsUserId) {
        await prisma.$executeRaw(
          Prisma.sql`
            INSERT INTO "project_members" ("id", "projectId", "userId", "email", "role", "addedAt")
            VALUES (gen_random_uuid()::text, ${projectId}, ${project.userId}, ${project.user.email.toLowerCase()}, 'OWNER'::"ProjectMemberRole", NOW())
            ON CONFLICT ("projectId", "email")
            DO UPDATE SET "role" = 'OWNER'::"ProjectMemberRole", "userId" = ${project.userId}
          `
        );
      } else {
        await prisma.$executeRaw(
          Prisma.sql`
            INSERT INTO "project_members" ("id", "projectId", "email", "role", "addedAt")
            VALUES (gen_random_uuid()::text, ${projectId}, ${project.user.email.toLowerCase()}, 'OWNER'::"ProjectMemberRole", NOW())
            ON CONFLICT ("projectId", "email")
            DO UPDATE SET "role" = 'OWNER'::"ProjectMemberRole"
          `
        );
      }
    }

    const invitedUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    const existing = supportsUserId
      ? await prisma.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`
            SELECT "id"
            FROM "project_members"
            WHERE "projectId" = ${projectId}
              AND (
                "email" = ${normalizedEmail}
                OR (${invitedUser?.id ?? null} IS NOT NULL AND "userId" = ${invitedUser?.id ?? null})
              )
            LIMIT 1
          `
        )
      : await prisma.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`
            SELECT "id"
            FROM "project_members"
            WHERE "projectId" = ${projectId}
              AND "email" = ${normalizedEmail}
            LIMIT 1
          `
        );

    if (existing.length > 0) {
      throw new Error('MEMBER_EXISTS');
    }

    const inserted = supportsUserId
      ? await prisma.$queryRaw<Array<ProjectMemberView>>(
          Prisma.sql`
            INSERT INTO "project_members" ("id", "projectId", "userId", "email", "role", "addedAt")
            VALUES (gen_random_uuid()::text, ${projectId}, ${invitedUser?.id ?? null}, ${normalizedEmail}, 'MEMBER'::"ProjectMemberRole", NOW())
            RETURNING "id", "projectId", "userId", "email", "role", "addedAt"
          `
        )
      : await prisma.$queryRaw<Array<ProjectMemberView>>(
          Prisma.sql`
            INSERT INTO "project_members" ("id", "projectId", "email", "role", "addedAt")
            VALUES (gen_random_uuid()::text, ${projectId}, ${normalizedEmail}, 'MEMBER'::"ProjectMemberRole", NOW())
            RETURNING "id", "projectId", "email", "role", "addedAt"
          `
        );

    const member = inserted[0];

    return member;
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
            ORDER BY "role" ASC, "addedAt" ASC
          `
        )
      : await prisma.$queryRaw<ProjectMemberView[]>(
          Prisma.sql`
            SELECT "id", "projectId", "email", "role", "addedAt"
            FROM "project_members"
            WHERE "projectId" = ${projectId}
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
          requesterEmail
            ? {
                members: {
                  some: {
                    email: requesterEmail,
                  },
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
          requesterEmail
            ? {
                members: {
                  some: {
                    email: requesterEmail,
                  },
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
          requesterEmail
            ? {
                members: {
                  some: {
                    email: requesterEmail,
                  },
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

  static async addMemberByEmail(userId: string, projectId: string, email: string): Promise<ProjectMemberView> {
    const normalizedEmail = email.trim().toLowerCase();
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

    try {
      const member = await prisma.$transaction(async (tx) => {
        const existing = supportsUserId
          ? await tx.$queryRaw<Array<{ id: string }>>(
              Prisma.sql`
                SELECT "id"
                FROM "project_members"
                WHERE "projectId" = ${projectId}
                  AND "userId" = ${user.id}
                LIMIT 1
              `
            )
          : await tx.$queryRaw<Array<{ id: string }>>(
              Prisma.sql`
                SELECT "id"
                FROM "project_members"
                WHERE "projectId" = ${projectId}
                  AND "email" = ${normalizedEmail}
                LIMIT 1
              `
            );

        if (existing.length > 0) {
          throw new Error('MEMBER_EXISTS');
        }

        const inserted = supportsUserId
          ? await tx.$queryRaw<Array<ProjectMemberView>>(
              Prisma.sql`
                INSERT INTO "project_members" ("id", "projectId", "userId", "email", "role", "addedAt")
                VALUES (gen_random_uuid()::text, ${projectId}, ${user.id}, ${normalizedEmail}, 'MEMBER'::"ProjectMemberRole", NOW())
                RETURNING "id", "projectId", "userId", "email", "role", "addedAt"
              `
            )
          : await tx.$queryRaw<Array<ProjectMemberView>>(
              Prisma.sql`
                INSERT INTO "project_members" ("id", "projectId", "email", "role", "addedAt")
                VALUES (gen_random_uuid()::text, ${projectId}, ${normalizedEmail}, 'MEMBER'::"ProjectMemberRole", NOW())
                RETURNING "id", "projectId", "email", "role", "addedAt"
              `
            );

        return inserted[0];
      });

      return {
        ...member,
        userId: user.id,
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'MEMBER_EXISTS') {
        throw error;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new Error('MEMBER_EXISTS');
      }

      throw error;
    }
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
              LIMIT 1
            `
          )
        : await tx.$queryRaw<Array<{ id: string }>>(
            Prisma.sql`
              SELECT "id"
              FROM "project_members"
              WHERE "projectId" = ${projectId}
                AND "email" = ${normalizedEmail}
              LIMIT 1
            `
          );

      if (existing.length === 0) {
        throw new Error('MEMBER_NOT_FOUND');
      }

      if (supportsUserId) {
        await tx.$executeRaw(
          Prisma.sql`
            DELETE FROM "project_members"
            WHERE "projectId" = ${projectId}
              AND "userId" = ${targetUserId}
          `
        );
      } else {
        await tx.$executeRaw(
          Prisma.sql`
            DELETE FROM "project_members"
            WHERE "projectId" = ${projectId}
              AND "email" = ${normalizedEmail}
          `
        );
      }

      return { removedUserId: targetUserId, projectId };
    });

    return result;
  }
}

export const projectService = new ProjectService();
