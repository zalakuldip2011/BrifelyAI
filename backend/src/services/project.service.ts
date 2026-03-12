import prisma from '../config/database';
import { CreateProjectInput, UpdateProjectInput } from '../validators/project.validator';

export class ProjectService {
  static async create(userId: string, data: CreateProjectInput) {
    const project = await prisma.project.create({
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

    return project;
  }

  static async getAll(userId: string) {
    const projects = await prisma.project.findMany({
      where: { userId },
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
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId,
      },
      include: {
        meetings: {
          orderBy: { createdAt: 'desc' },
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
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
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
}

export const projectService = new ProjectService();
