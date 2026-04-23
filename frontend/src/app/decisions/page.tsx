"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { Download, Calendar, FileText, Search, Users, Loader2 } from 'lucide-react'
import { motion } from 'framer-motion'
import Link from 'next/link'

interface Decision {
  id: string
  title: string
  description: string | null
  participants: string[] | string | null
  createdAt: string
  meeting: { id: string; title: string } | null
  project: { id: string; name: string } | null
}

export default function DecisionsPage() {
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState<string>('all')
  const [timeFilter, setTimeFilter] = useState<'all' | '7d' | '30d' | '90d'>('all')

  useEffect(() => {
    fetchDecisions()
  }, [])

  const fetchDecisions = async () => {
    try {
      const res = await api.get<Decision[]>('/decisions')
      setDecisions(res.data)
    } catch (error) {
      console.error('Failed to fetch decisions:', error)
    } finally {
      setLoading(false)
    }
  }

  const normalizeParticipants = (participants: Decision['participants']): string[] => {
    if (!participants) return []
    if (Array.isArray(participants)) return participants.filter(Boolean)
    return participants
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
  }

  const filteredDecisions = useMemo(() => {
    const lowered = search.trim().toLowerCase()
    const now = Date.now()
    const thresholds: Record<'7d' | '30d' | '90d', number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
    }

    return decisions
      .filter((d) => {
        const participants = normalizeParticipants(d.participants)
        const matchesSearch = !lowered ||
          d.title.toLowerCase().includes(lowered) ||
          d.description?.toLowerCase().includes(lowered) ||
          d.meeting?.title.toLowerCase().includes(lowered) ||
          d.project?.name.toLowerCase().includes(lowered) ||
          participants.some((p) => p.toLowerCase().includes(lowered))

        const matchesProject = projectFilter === 'all' || d.project?.name === projectFilter

        let matchesTime = true
        if (timeFilter !== 'all') {
          const ageMs = now - new Date(d.createdAt).getTime()
          matchesTime = ageMs <= thresholds[timeFilter] * 24 * 60 * 60 * 1000
        }

        return matchesSearch && matchesProject && matchesTime
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [decisions, projectFilter, search, timeFilter])

  const projects = useMemo(() => {
    return Array.from(new Set(decisions.map(d => d.project?.name).filter((v): v is string => Boolean(v)))).sort((a, b) => a.localeCompare(b))
  }, [decisions])

  const stats = useMemo(() => {
    const withParticipants = decisions.filter(d => normalizeParticipants(d.participants).length > 0).length
    const thisMonth = decisions.filter(d => {
      const date = new Date(d.createdAt)
      const now = new Date()
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
    }).length

    return {
      total: decisions.length,
      withParticipants,
      thisMonth,
      visible: filteredDecisions.length,
    }
  }, [decisions, filteredDecisions])

  const exportFilteredJson = () => {
    const blob = new Blob([JSON.stringify(filteredDecisions, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `decisions-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportFilteredCsv = () => {
    const header = ['Title', 'Description', 'Project', 'Meeting', 'Participants', 'Date']
    const rows = filteredDecisions.map((d) => [
      d.title,
      d.description || '',
      d.project?.name || '',
      d.meeting?.title || '',
      normalizeParticipants(d.participants).join('; '),
      new Date(d.createdAt).toISOString(),
    ])

    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `decisions-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2">Decisions</h1>
            <p className="text-muted-foreground">
              Important decisions made across all meetings
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={exportFilteredJson} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Export JSON
            </Button>
            <Button onClick={exportFilteredCsv} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="glass-panel"><CardContent className="pt-6"><div className="text-2xl font-bold">{stats.total}</div><p className="text-sm text-muted-foreground">Total Decisions</p></CardContent></Card>
          <Card className="glass-panel"><CardContent className="pt-6"><div className="text-2xl font-bold text-primary">{stats.visible}</div><p className="text-sm text-muted-foreground">Visible</p></CardContent></Card>
          <Card className="glass-panel"><CardContent className="pt-6"><div className="text-2xl font-bold text-emerald-500">{stats.withParticipants}</div><p className="text-sm text-muted-foreground">With Participants</p></CardContent></Card>
          <Card className="glass-panel"><CardContent className="pt-6"><div className="text-2xl font-bold text-blue-500">{stats.thisMonth}</div><p className="text-sm text-muted-foreground">This Month</p></CardContent></Card>
        </div>

        {/* Search */}
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search decisions, participants, projects, meetings..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-10 rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="all">All Projects</option>
            {projects.map((project) => (
              <option key={project} value={project}>{project}</option>
            ))}
          </select>
          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value as typeof timeFilter)}
            className="h-10 rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="all">All Time</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
        </div>

        {/* Decisions List */}
        {loading ? (
          <Card className="glass-panel">
            <CardContent className="flex items-center justify-center h-64">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
            </CardContent>
          </Card>
        ) : filteredDecisions.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No decisions recorded yet"
            description="Decisions extracted from processed meetings will appear here."
          />
        ) : (
          <div className="grid gap-4">
            {filteredDecisions.map((decision, i) => (
              <motion.div
                key={decision.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card className="glass-panel card-lift">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-lg mb-1">{decision.title}</h3>
                        {decision.description && (
                          <p className="text-muted-foreground mb-3">{decision.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          {decision.project && (
                            <Link href={`/projects/${decision.project.id}`} className="hover:text-primary">
                              {decision.project.name}
                            </Link>
                          )}
                          {decision.meeting && (
                            <Link href={`/meetings/${decision.meeting.id}`} className="hover:text-primary">
                              {decision.meeting.title}
                            </Link>
                          )}
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            <span>{new Date(decision.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        {normalizeParticipants(decision.participants).length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {normalizeParticipants(decision.participants).map((p, idx) => (
                              <span key={idx} className="px-2 py-1 text-xs bg-primary/10 rounded-full">
                                <Users className="inline w-3 h-3 mr-1" />
                                {p}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
