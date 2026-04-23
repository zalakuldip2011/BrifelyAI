"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { BarChart3, Loader2, Users, Activity, GaugeCircle, Timer } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts'

interface ActionStats {
  total: number
  completed: number
  pending: number
  overdue: number
  completionRate: number
}

interface MeetingTrend {
  date: string
  count: number
}

interface SpeakerData {
  name: string
  words: number
  talkTime: number
  meetings: number
}

interface AdvancedSpeakerData extends SpeakerData {
  avgWordsPerMeeting: number
  avgTalkTimePerMeeting: number
  wordsPerMinute: number
  avgTalkRatioPercent: number
  sentimentLabel: string
  sentimentScore: number
  engagementScore: number
}

interface AdvancedSpeakerOverview {
  totalMeetingsWithSpeakers: number
  uniqueSpeakers: number
  totalWordsTracked: number
  totalTalkTimeSeconds: number
  averageWordsPerSpeaker: number
  averageWordsPerMinute: number
  conversationBalanceScore: number
}

interface AdvancedSpeakerAnalyticsResponse {
  overview: AdvancedSpeakerOverview
  speakers: AdvancedSpeakerData[]
}

const COLORS = ['#8aacb9', '#97b7c4', '#b1c8d2', '#a3c0cc', '#bed6e1']

export default function AnalyticsPage() {
  const [actionStats, setActionStats] = useState<ActionStats | null>(null)
  const [meetingTrends, setMeetingTrends] = useState<MeetingTrend[]>([])
  const [speakerData, setSpeakerData] = useState<SpeakerData[]>([])
  const [advancedSpeakerOverview, setAdvancedSpeakerOverview] = useState<AdvancedSpeakerOverview | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [actionsRes, trendsRes, speakersRes, advancedSpeakersRes] = await Promise.all([
          api.get<ActionStats>('/dashboard/actions/stats'),
          api.get<MeetingTrend[]>('/dashboard/trends/meetings?days=30'),
          api.get<SpeakerData[]>('/dashboard/analytics/speakers'),
          api.get<AdvancedSpeakerAnalyticsResponse>('/dashboard/analytics/speakers/advanced'),
        ])
        setActionStats(actionsRes.data)
        setMeetingTrends(trendsRes.data)
        setSpeakerData(advancedSpeakersRes.data.speakers.length > 0 ? advancedSpeakersRes.data.speakers : speakersRes.data)
        setAdvancedSpeakerOverview(advancedSpeakersRes.data.overview)
      } catch (error) {
        console.error('Failed to fetch analytics:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const actionPieData = actionStats ? [
    { name: 'Completed', value: actionStats.completed },
    { name: 'Pending', value: actionStats.pending },
    { name: 'Overdue', value: actionStats.overdue },
  ].filter(d => d.value > 0) : []

  const speakerShareData = speakerData.slice(0, 6).map((speaker) => ({
    name: speaker.name,
    share: advancedSpeakerOverview && advancedSpeakerOverview.totalWordsTracked > 0
      ? Number(((speaker.words / advancedSpeakerOverview.totalWordsTracked) * 100).toFixed(1))
      : 0,
  }))

  const engagementRadarData = speakerData.slice(0, 5).map((speaker) => {
    const talkShare = advancedSpeakerOverview && advancedSpeakerOverview.totalTalkTimeSeconds > 0
      ? (speaker.talkTime / advancedSpeakerOverview.totalTalkTimeSeconds) * 100
      : 0

    return {
      speaker: speaker.name,
      engagement: (speaker as AdvancedSpeakerData).engagementScore ?? 0,
      talkShare: Number(talkShare.toFixed(1)),
      wpm: Number(((speaker as AdvancedSpeakerData).wordsPerMinute ?? 0).toFixed(1)),
    }
  })

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-4xl font-bold mb-2">Analytics</h1>
          <p className="text-muted-foreground">
            Insights and trends from your meetings
          </p>
        </div>

        {loading ? (
          <Card className="glass-panel">
            <CardContent className="flex items-center justify-center h-64">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6">
            {/* Speaker KPIs */}
            {advancedSpeakerOverview && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="glass-panel">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Conversation Balance</p>
                        <p className="text-3xl font-semibold mt-1">{advancedSpeakerOverview.conversationBalanceScore}</p>
                        <p className="text-xs text-muted-foreground mt-1">Higher is more balanced</p>
                      </div>
                      <GaugeCircle className="h-5 w-5 text-primary/80" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-panel">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Tracked Speakers</p>
                        <p className="text-3xl font-semibold mt-1">{advancedSpeakerOverview.uniqueSpeakers}</p>
                        <p className="text-xs text-muted-foreground mt-1">Across {advancedSpeakerOverview.totalMeetingsWithSpeakers} meetings</p>
                      </div>
                      <Users className="h-5 w-5 text-primary/80" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-panel">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Avg Words / Minute</p>
                        <p className="text-3xl font-semibold mt-1">{advancedSpeakerOverview.averageWordsPerMinute}</p>
                        <p className="text-xs text-muted-foreground mt-1">Speaking velocity baseline</p>
                      </div>
                      <Activity className="h-5 w-5 text-primary/80" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-panel">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Total Talk Time</p>
                        <p className="text-3xl font-semibold mt-1">{Math.round(advancedSpeakerOverview.totalTalkTimeSeconds / 60)}m</p>
                        <p className="text-xs text-muted-foreground mt-1">Captured speaking time</p>
                      </div>
                      <Timer className="h-5 w-5 text-primary/80" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Action Completion Stats */}
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle>Action Completion</CardTitle>
                  <CardDescription>Task completion rate: {actionStats?.completionRate || 0}%</CardDescription>
                </CardHeader>
                <CardContent>
                  {actionPieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={actionPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                        >
                          {actionPieData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[250px] flex items-center">
                      <EmptyState
                        icon={BarChart3}
                        title="No action data yet"
                        description="Complete and pending actions will be visualized here."
                        className="w-full border-0 shadow-none"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle>Meeting Frequency</CardTitle>
                  <CardDescription>Meetings over the last 30 days</CardDescription>
                </CardHeader>
                <CardContent>
                  {meetingTrends.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <LineChart data={meetingTrends}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="count" stroke="#8aacb9" strokeWidth={2} dot={{ fill: '#8aacb9' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[250px] flex items-center">
                      <EmptyState
                        icon={BarChart3}
                        title="No meeting data yet"
                        description="Meeting trend lines will appear as your history grows."
                        className="w-full border-0 shadow-none"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Speaker Analytics */}
            <div className="grid xl:grid-cols-2 gap-6">
              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle>Speaker Distribution</CardTitle>
                  <CardDescription>Words spoken by each participant across all meetings</CardDescription>
                </CardHeader>
                <CardContent>
                  {speakerData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={speakerData.slice(0, 10)} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis type="number" tick={{ fontSize: 12 }} />
                        <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="words" fill="#8aacb9" name="Words" />
                        <Bar dataKey="talkTime" fill="#bed6e1" name="Talk Time (sec)" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[320px] flex items-center">
                      <EmptyState
                        icon={Users}
                        title="No speaker data yet"
                        description="Process meetings with transcripts to unlock speaker analytics."
                        className="w-full border-0 shadow-none"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle>Conversation Share</CardTitle>
                  <CardDescription>Top participants by word contribution (%)</CardDescription>
                </CardHeader>
                <CardContent>
                  {speakerShareData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={320}>
                      <PieChart>
                        <Pie
                          data={speakerShareData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={110}
                          dataKey="share"
                          nameKey="name"
                          label={({ name, share }) => `${name}: ${share}%`}
                        >
                          {speakerShareData.map((_, index) => (
                            <Cell key={`speaker-share-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[320px] flex items-center">
                      <EmptyState
                        icon={Users}
                        title="No share data available"
                        description="Speaker contribution share appears after transcript analytics are available."
                        className="w-full border-0 shadow-none"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid xl:grid-cols-2 gap-6">
              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle>Engagement Radar</CardTitle>
                  <CardDescription>Top speaker engagement and speaking profile</CardDescription>
                </CardHeader>
                <CardContent>
                  {engagementRadarData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={320}>
                      <RadarChart data={engagementRadarData}>
                        <PolarGrid stroke="#42506b" />
                        <PolarAngleAxis dataKey="speaker" tick={{ fontSize: 11 }} />
                        <PolarRadiusAxis tick={{ fontSize: 10 }} />
                        <Radar name="Engagement" dataKey="engagement" stroke="#8aacb9" fill="#8aacb9" fillOpacity={0.45} />
                        <Tooltip />
                        <Legend />
                      </RadarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[320px] flex items-center">
                      <EmptyState
                        icon={BarChart3}
                        title="No engagement data yet"
                        description="Advanced speaker metrics will appear as more meetings are processed."
                        className="w-full border-0 shadow-none"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle>Top Speaker Intelligence</CardTitle>
                  <CardDescription>Actionable speaker performance details</CardDescription>
                </CardHeader>
                <CardContent>
                  {speakerData.length > 0 ? (
                    <div className="space-y-3">
                      {speakerData.slice(0, 5).map((speaker, index) => {
                        const advancedSpeaker = speaker as AdvancedSpeakerData
                        return (
                          <div key={`${speaker.name}-${index}`} className="rounded-xl border border-white/10 bg-muted/20 p-4">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-semibold">{speaker.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {advancedSpeaker.meetings ?? speaker.meetings} meetings • {advancedSpeaker.sentimentLabel ?? 'neutral'} sentiment
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-medium">Engagement {advancedSpeaker.engagementScore ?? 0}</p>
                                <p className="text-xs text-muted-foreground">WPM {advancedSpeaker.wordsPerMinute ?? 0}</p>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-3 text-xs text-muted-foreground">
                              <div>
                                <p className="uppercase tracking-wide">Words</p>
                                <p className="text-sm text-foreground font-medium">{speaker.words.toLocaleString()}</p>
                              </div>
                              <div>
                                <p className="uppercase tracking-wide">Talk Time</p>
                                <p className="text-sm text-foreground font-medium">{Math.round(speaker.talkTime / 60)}m</p>
                              </div>
                              <div>
                                <p className="uppercase tracking-wide">Avg Share</p>
                                <p className="text-sm text-foreground font-medium">{advancedSpeaker.avgTalkRatioPercent ?? 0}%</p>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="h-[320px] flex items-center">
                      <EmptyState
                        icon={Users}
                        title="No speaker intelligence yet"
                        description="Once transcript analytics are processed, advanced speaker profiling appears here."
                        className="w-full border-0 shadow-none"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
