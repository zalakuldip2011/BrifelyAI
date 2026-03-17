import prisma from '../config/database';
import { Prisma } from '@prisma/client';
import { cacheService } from '../utils/cache';

interface DashboardStats {
  totalMeetings: number;
  totalActions: number;
  completedActions: number;
  pendingActions: number;
  totalDecisions: number;
  totalProjects: number;
  recentMeetings: any[];
  upcomingDeadlines: any[];
}

interface ActionStats {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completionRate: number;
}

interface MeetingTrend {
  date: string;
  count: number;
}

class DashboardService {
  async getStats(userId: string): Promise<DashboardStats> {
    // Try cache first
    const cacheKey = `dashboard:stats:${userId}`;
    const cached = cacheService.get<DashboardStats>(cacheKey);
    if (cached) return cached;

    const [
      totalMeetings,
      totalActions,
      completedActions,
      pendingActions,
      totalDecisions,
      totalProjects,
      recentMeetings,
      upcomingDeadlines,
    ] = await Promise.all([
      prisma.meeting.count({ where: { userId } }),
      prisma.action.count({ where: { userId } }),
      prisma.action.count({ where: { userId, status: 'COMPLETED' } }),
      prisma.action.count({ where: { userId, status: 'PENDING' } }),
      prisma.decision.count({ where: { meeting: { userId } } }),
      prisma.project.count({ where: { userId } }),
      prisma.meeting.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          title: true,
          createdAt: true,
          project: { select: { name: true } },
          _count: { select: { actions: true, decisions: true } },
        },
      }),
      prisma.action.findMany({
        where: {
          userId,
          status: 'PENDING',
          dueDate: { not: null },
        },
        orderBy: { dueDate: 'asc' },
        take: 5,
        include: {
          meeting: { select: { title: true } },
        },
      }),
    ]);

    const stats = {
      totalMeetings,
      totalActions,
      completedActions,
      pendingActions,
      totalDecisions,
      totalProjects,
      recentMeetings,
      upcomingDeadlines,
    };

    // Cache for 2 minutes
    cacheService.set(cacheKey, stats, 120000);

    return stats;
  }

  async getActionStats(userId: string): Promise<ActionStats> {
    const cacheKey = `dashboard:actionStats:${userId}`;
    const cached = cacheService.get<ActionStats>(cacheKey);
    if (cached) return cached;

    const now = new Date();
    
    const [total, completed, pending, overdue] = await Promise.all([
      prisma.action.count({ where: { userId } }),
      prisma.action.count({ where: { userId, status: 'COMPLETED' } }),
      prisma.action.count({ where: { userId, status: 'PENDING' } }),
      prisma.action.count({
        where: {
          userId,
          status: 'PENDING',
          dueDate: { lt: now },
        },
      }),
    ]);

    const stats = {
      total,
      completed,
      pending,
      overdue,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    };

    // Cache for 1 minute
    cacheService.set(cacheKey, stats, 60000);

    return stats;
  }

  async getMeetingTrends(userId: string, days: number = 30): Promise<MeetingTrend[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const meetings = await prisma.meeting.findMany({
      where: {
        userId,
        createdAt: { gte: startDate },
      },
      select: { createdAt: true },
    });

    // Group by date
    const trends: Record<string, number> = {};
    meetings.forEach((m) => {
      const date = m.createdAt.toISOString().split('T')[0];
      trends[date] = (trends[date] || 0) + 1;
    });

    return Object.entries(trends)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async getSpeakerAnalytics(userId: string): Promise<any[]> {
    const meetings = await prisma.meeting.findMany({
      where: {
        userId,
        NOT: { speakersData: { equals: Prisma.JsonNull } },
      },
      select: { speakersData: true },
    });

    // Aggregate speaker data across all meetings
    const speakerTotals: Record<string, { words: number; talkTime: number; meetings: number }> = {};

    meetings.forEach((m) => {
      const data = m.speakersData as any;
      if (data?.speakers) {
        data.speakers.forEach((s: any) => {
          if (!speakerTotals[s.name]) {
            speakerTotals[s.name] = { words: 0, talkTime: 0, meetings: 0 };
          }
          speakerTotals[s.name].words += s.wordCount || 0;
          speakerTotals[s.name].talkTime += s.talkTimeSeconds || 0;
          speakerTotals[s.name].meetings += 1;
        });
      }
    });

    return Object.entries(speakerTotals)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.words - a.words);
  }

  async getProjectStats(userId: string, projectId: string) {
    const [meetings, actions, decisions] = await Promise.all([
      prisma.meeting.count({ where: { projectId, userId } }),
      prisma.action.groupBy({
        by: ['status'],
        where: { projectId, userId },
        _count: true,
      }),
      prisma.decision.count({ where: { projectId } }),
    ]);

    const actionStats = actions.reduce(
      (acc, curr) => {
        acc[curr.status.toLowerCase()] = curr._count;
        return acc;
      },
      { pending: 0, completed: 0 } as Record<string, number>
    );

    return {
      meetings,
      actions: actionStats,
      decisions,
    };
  }
}

export default new DashboardService();
