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

interface NormalizedSpeakerEntry {
  name: string;
  words: number;
  talkTimeSeconds: number;
  talkRatioPercent?: number;
  sentiment?: string;
  sentimentScore?: number;
}

interface AdvancedSpeakerStats {
  name: string;
  words: number;
  talkTime: number;
  meetings: number;
  avgWordsPerMeeting: number;
  avgTalkTimePerMeeting: number;
  wordsPerMinute: number;
  avgTalkRatioPercent: number;
  sentimentLabel: string;
  sentimentScore: number;
  engagementScore: number;
}

interface SpeakerAnalyticsOverview {
  totalMeetingsWithSpeakers: number;
  uniqueSpeakers: number;
  totalWordsTracked: number;
  totalTalkTimeSeconds: number;
  averageWordsPerSpeaker: number;
  averageWordsPerMinute: number;
  conversationBalanceScore: number;
}

interface AdvancedSpeakerAnalyticsResponse {
  overview: SpeakerAnalyticsOverview;
  speakers: AdvancedSpeakerStats[];
}

class DashboardService {
  private toNumber(value: unknown, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
  }

  private normalizeSpeakerEntries(
    speakersData: Prisma.JsonValue,
    meetingDurationSeconds: number,
  ): NormalizedSpeakerEntry[] {
    if (!speakersData || typeof speakersData !== 'object' || Array.isArray(speakersData)) {
      return [];
    }

    const data = speakersData as Record<string, unknown>;
    const normalized: NormalizedSpeakerEntry[] = [];

    const analytics = Array.isArray(data.analytics) ? data.analytics : [];
    analytics.forEach((raw) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
      const item = raw as Record<string, unknown>;
      const name = String(item.speaker ?? item.name ?? '').trim();
      if (!name) return;

      const words = this.toNumber(item.wordCount, 0);
      const talkTimeSeconds = this.toNumber(item.talkTimeSeconds, 0);
      const ratioValue = item.talkRatioPercent ?? item.talkRatio;
      const rawRatio = ratioValue !== undefined ? this.toNumber(ratioValue, 0) : undefined;
      const talkRatioPercent = rawRatio === undefined
        ? undefined
        : rawRatio <= 1
          ? rawRatio * 100
          : rawRatio;

      normalized.push({
        name,
        words,
        talkTimeSeconds,
        talkRatioPercent,
        sentiment: typeof item.sentiment === 'string' ? item.sentiment : undefined,
        sentimentScore: item.sentimentScore !== undefined ? this.toNumber(item.sentimentScore, 0) : undefined,
      });
    });

    const speakers = Array.isArray(data.speakers) ? data.speakers : [];
    speakers.forEach((raw) => {
      if (typeof raw === 'string') {
        const name = raw.trim();
        if (!name) return;
        normalized.push({ name, words: 0, talkTimeSeconds: 0 });
        return;
      }

      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;

      const item = raw as Record<string, unknown>;
      const name = String(item.name ?? item.speaker ?? '').trim();
      if (!name) return;

      const words = this.toNumber(item.wordCount, 0);
      const talkTimeSeconds = this.toNumber(item.talkTimeSeconds, 0);
      const ratioValue = item.talkRatioPercent ?? item.talkRatio;
      const rawRatio = ratioValue !== undefined ? this.toNumber(ratioValue, 0) : undefined;
      const talkRatioPercent = rawRatio === undefined
        ? (meetingDurationSeconds > 0 && talkTimeSeconds > 0
          ? (talkTimeSeconds / meetingDurationSeconds) * 100
          : undefined)
        : rawRatio <= 1
          ? rawRatio * 100
          : rawRatio;

      normalized.push({
        name,
        words,
        talkTimeSeconds,
        talkRatioPercent,
        sentiment: typeof item.sentiment === 'string' ? item.sentiment : undefined,
        sentimentScore: item.sentimentScore !== undefined ? this.toNumber(item.sentimentScore, 0) : undefined,
      });
    });

    return normalized;
  }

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
      select: {
        speakersData: true,
        duration: true,
      },
    });

    // Aggregate speaker data across all meetings
    const speakerTotals: Record<string, { words: number; talkTime: number; meetings: number }> = {};

    meetings.forEach((m) => {
      const normalizedEntries = this.normalizeSpeakerEntries(m.speakersData as Prisma.JsonValue, m.duration ?? 0);
      const uniqueSpeakersInMeeting = new Set<string>();

      normalizedEntries.forEach((entry) => {
        if (!speakerTotals[entry.name]) {
          speakerTotals[entry.name] = { words: 0, talkTime: 0, meetings: 0 };
        }

        speakerTotals[entry.name].words += entry.words;
        speakerTotals[entry.name].talkTime += entry.talkTimeSeconds;
        uniqueSpeakersInMeeting.add(entry.name);
      });

      uniqueSpeakersInMeeting.forEach((speakerName) => {
        speakerTotals[speakerName].meetings += 1;
      });
    });

    return Object.entries(speakerTotals)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.words - a.words);
  }

  async getSpeakerAnalyticsAdvanced(userId: string): Promise<AdvancedSpeakerAnalyticsResponse> {
    const meetings = await prisma.meeting.findMany({
      where: {
        userId,
        NOT: { speakersData: { equals: Prisma.JsonNull } },
      },
      select: {
        speakersData: true,
        duration: true,
      },
    });

    const speakerTotals: Record<string, {
      words: number;
      talkTime: number;
      meetings: number;
      talkRatioSum: number;
      talkRatioCount: number;
      sentimentWeightedScore: number;
      sentimentWeightedCount: number;
      sentimentLabels: Record<string, number>;
    }> = {};

    let totalWordsTracked = 0;
    let totalTalkTimeSeconds = 0;
    let meetingsWithSpeakers = 0;

    meetings.forEach((m) => {
      const normalizedEntries = this.normalizeSpeakerEntries(m.speakersData as Prisma.JsonValue, m.duration ?? 0);
      if (normalizedEntries.length === 0) return;

      meetingsWithSpeakers += 1;
      const uniqueSpeakersInMeeting = new Set<string>();

      normalizedEntries.forEach((entry) => {
        if (!speakerTotals[entry.name]) {
          speakerTotals[entry.name] = {
            words: 0,
            talkTime: 0,
            meetings: 0,
            talkRatioSum: 0,
            talkRatioCount: 0,
            sentimentWeightedScore: 0,
            sentimentWeightedCount: 0,
            sentimentLabels: {},
          };
        }

        const bucket = speakerTotals[entry.name];
        bucket.words += entry.words;
        bucket.talkTime += entry.talkTimeSeconds;

        if (entry.talkRatioPercent !== undefined) {
          bucket.talkRatioSum += entry.talkRatioPercent;
          bucket.talkRatioCount += 1;
        }

        if (entry.sentimentScore !== undefined) {
          bucket.sentimentWeightedScore += entry.sentimentScore;
          bucket.sentimentWeightedCount += 1;
        }

        if (entry.sentiment) {
          bucket.sentimentLabels[entry.sentiment] = (bucket.sentimentLabels[entry.sentiment] || 0) + 1;
        }

        totalWordsTracked += entry.words;
        totalTalkTimeSeconds += entry.talkTimeSeconds;
        uniqueSpeakersInMeeting.add(entry.name);
      });

      uniqueSpeakersInMeeting.forEach((speakerName) => {
        speakerTotals[speakerName].meetings += 1;
      });
    });

    const maxWords = Math.max(1, ...Object.values(speakerTotals).map((s) => s.words));
    const maxTalkTime = Math.max(1, ...Object.values(speakerTotals).map((s) => s.talkTime));
    const maxMeetings = Math.max(1, ...Object.values(speakerTotals).map((s) => s.meetings));

    const speakers: AdvancedSpeakerStats[] = Object.entries(speakerTotals)
      .map(([name, stats]) => {
        const wordsPerMinute = stats.talkTime > 0 ? stats.words / (stats.talkTime / 60) : 0;
        const avgWordsPerMeeting = stats.meetings > 0 ? stats.words / stats.meetings : 0;
        const avgTalkTimePerMeeting = stats.meetings > 0 ? stats.talkTime / stats.meetings : 0;
        const avgTalkRatioPercent = stats.talkRatioCount > 0 ? stats.talkRatioSum / stats.talkRatioCount : 0;

        const dominantSentimentLabel = Object.entries(stats.sentimentLabels)
          .sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'neutral';

        const sentimentScore = stats.sentimentWeightedCount > 0
          ? stats.sentimentWeightedScore / stats.sentimentWeightedCount
          : 0;

        const engagementScore = Math.round(
          (
            ((stats.words / maxWords) * 0.4) +
            ((stats.talkTime / maxTalkTime) * 0.4) +
            ((stats.meetings / maxMeetings) * 0.2)
          ) * 100
        );

        return {
          name,
          words: stats.words,
          talkTime: stats.talkTime,
          meetings: stats.meetings,
          avgWordsPerMeeting: Math.round(avgWordsPerMeeting),
          avgTalkTimePerMeeting: Math.round(avgTalkTimePerMeeting),
          wordsPerMinute: Math.round(wordsPerMinute * 10) / 10,
          avgTalkRatioPercent: Math.round(avgTalkRatioPercent * 10) / 10,
          sentimentLabel: dominantSentimentLabel,
          sentimentScore: Math.round(sentimentScore * 100) / 100,
          engagementScore,
        };
      })
      .sort((a, b) => b.engagementScore - a.engagementScore);

    const topSpeakerShare = speakers.length > 0 && totalWordsTracked > 0
      ? (speakers[0].words / totalWordsTracked) * 100
      : 0;

    const conversationBalanceScore = Math.max(0, Math.round(100 - topSpeakerShare));

    return {
      overview: {
        totalMeetingsWithSpeakers: meetingsWithSpeakers,
        uniqueSpeakers: speakers.length,
        totalWordsTracked,
        totalTalkTimeSeconds,
        averageWordsPerSpeaker: speakers.length > 0
          ? Math.round(totalWordsTracked / speakers.length)
          : 0,
        averageWordsPerMinute: totalTalkTimeSeconds > 0
          ? Math.round((totalWordsTracked / (totalTalkTimeSeconds / 60)) * 10) / 10
          : 0,
        conversationBalanceScore,
      },
      speakers,
    };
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
