"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { motion } from 'framer-motion'
import { Video, CheckSquare, FileText, TrendingUp, Clock, FolderOpen } from 'lucide-react'
import { useEffect, useState, memo, useMemo } from 'react'
import { api } from '@/lib/api'
import Link from 'next/link'

interface DashboardStats {
  totalMeetings: number
  totalActions: number
  completedActions: number
  pendingActions: number
  totalDecisions: number
  totalProjects: number
  recentMeetings: any[]
  upcomingDeadlines: any[]
}

const StatCard = memo(function StatCard({ 
  stat, 
  index 
}: { 
  stat: { title: string; value: number; icon: any; color: string }
  index: number 
}) {
  const Icon = stat.icon
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, delay: index * 0.03, ease: 'easeOut' }}
      style={{ willChange: 'transform, opacity' }}
    >
      <Card className="glass-panel hover:shadow-lg transition-shadow duration-150 cursor-pointer">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {stat.title}
          </CardTitle>
          <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
            <Icon className="w-5 h-5 text-[#1e3747]" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{stat.value}</div>
        </CardContent>
      </Card>
    </motion.div>
  )
})

export default memo(function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get<DashboardStats>('/dashboard/stats')
        setStats(res.data)
      } catch (error) {
        console.error('Failed to fetch stats:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchStats()
  }, [])

  const statCards = useMemo(() => [
    { title: 'Total Meetings', value: stats?.totalMeetings || 0, icon: Video, color: 'from-[#8aacb9] to-[#b1c8d2]' },
    { title: 'Total Actions', value: stats?.totalActions || 0, icon: CheckSquare, color: 'from-[#97b7c4] to-[#bed6e1]' },
    { title: 'Completed Tasks', value: stats?.completedActions || 0, icon: TrendingUp, color: 'from-[#b1c8d2] to-[#d2e3eb]' },
    { title: 'Decisions Made', value: stats?.totalDecisions || 0, icon: FileText, color: 'from-[#a3c0cc] to-[#d2e3eb]' },
  ], [stats])

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-4xl font-bold mb-2">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back! Here's your meeting intelligence overview.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {loading ? (
            statCards.map((_, i) => (
              <Card key={i} className="glass-panel animate-pulse">
                <CardHeader className="pb-2">
                  <div className="h-4 bg-muted rounded w-24" />
                </CardHeader>
                <CardContent>
                  <div className="h-8 bg-muted rounded w-16" />
                </CardContent>
              </Card>
            ))
          ) : (
            statCards.map((stat, i) => (
              <StatCard key={stat.title} stat={stat} index={i} />
            ))
          )}
        </div>

        {/* Recent Activity */}
        <div className="grid lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15, delay: 0.12, ease: 'easeOut' }}
            style={{ willChange: 'transform, opacity' }}
          >
            <Card className="glass-panel">
              <CardHeader>
                <CardTitle>Recent Meetings</CardTitle>
                <CardDescription>Your latest meeting insights</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-40 text-muted-foreground">Loading...</div>
                ) : stats?.recentMeetings && stats.recentMeetings.length > 0 ? (
                  <div className="space-y-3">
                    {stats.recentMeetings.map((meeting: any) => (
                      <Link
                        key={meeting.id}
                        href={`/meetings/${meeting.id}`}
                        className="flex items-center justify-between p-3 rounded-lg bg-background/50 hover:bg-background/80 transition-colors duration-150"
                      >
                        <div className="flex items-center gap-3">
                          <Video className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium">{meeting.title}</p>
                            <p className="text-sm text-muted-foreground">{meeting.project?.name}</p>
                          </div>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {new Date(meeting.createdAt).toLocaleDateString()}
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-40 text-muted-foreground">
                    No meetings yet. Start by creating a project!
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15, delay: 0.15, ease: 'easeOut' }}
            style={{ willChange: 'transform, opacity' }}
          >
            <Card className="glass-panel">
              <CardHeader>
                <CardTitle>Upcoming Deadlines</CardTitle>
                <CardDescription>Actions due soon</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center h-40 text-muted-foreground">Loading...</div>
                ) : stats?.upcomingDeadlines && stats.upcomingDeadlines.length > 0 ? (
                  <div className="space-y-3">
                    {stats.upcomingDeadlines.map((action: any) => (
                      <Link
                        key={action.id}
                        href="/actions"
                        className="flex items-center justify-between p-3 rounded-lg bg-background/50 hover:bg-background/80 transition-colors duration-150"
                      >
                        <div className="flex items-center gap-3">
                          <Clock className="w-4 h-4 text-orange-500" />
                          <div>
                            <p className="font-medium">{action.title}</p>
                            <p className="text-sm text-muted-foreground">{action.meeting?.title}</p>
                          </div>
                        </div>
                        <div className="text-sm text-orange-500">
                          {action.dueDate ? new Date(action.dueDate).toLocaleDateString() : 'No due date'}
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-40 text-muted-foreground">
                    No pending actions
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </DashboardLayout>
  )
})
