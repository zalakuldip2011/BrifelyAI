"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts'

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

const COLORS = ['#8aacb9', '#97b7c4', '#b1c8d2', '#a3c0cc', '#bed6e1']

export default function AnalyticsPage() {
  const [actionStats, setActionStats] = useState<ActionStats | null>(null)
  const [meetingTrends, setMeetingTrends] = useState<MeetingTrend[]>([])
  const [speakerData, setSpeakerData] = useState<SpeakerData[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [actionsRes, trendsRes, speakersRes] = await Promise.all([
          api.get<ActionStats>('/dashboard/actions/stats'),
          api.get<MeetingTrend[]>('/dashboard/trends/meetings?days=30'),
          api.get<SpeakerData[]>('/dashboard/analytics/speakers'),
        ])
        setActionStats(actionsRes.data)
        setMeetingTrends(trendsRes.data)
        setSpeakerData(speakersRes.data)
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
              <p className="text-muted-foreground">Loading analytics...</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6">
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
                    <div className="flex items-center justify-center h-[250px] text-muted-foreground">
                      No action data yet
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
                    <div className="flex items-center justify-center h-[250px] text-muted-foreground">
                      No meeting data yet
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Speaker Analytics */}
            <Card className="glass-panel">
              <CardHeader>
                <CardTitle>Speaker Distribution</CardTitle>
                <CardDescription>Words spoken by each participant across all meetings</CardDescription>
              </CardHeader>
              <CardContent>
                {speakerData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={speakerData.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis type="number" tick={{ fontSize: 12 }} />
                      <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="words" fill="#8aacb9" name="Words" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    No speaker data yet. Process some meetings to see analytics.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
