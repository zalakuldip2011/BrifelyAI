"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { AlertTriangle, CheckCircle2, Circle, Clock, Search, Loader2, CheckSquare } from 'lucide-react'
import { motion } from 'framer-motion'
import Link from 'next/link'

interface Action {
  id: string
  title: string
  description: string | null
  status: string
  assignedTo: string | null
  dueDate: string | null
  meeting: { id: string; title: string } | null
  project: { id: string; name: string } | null
}

export default function ActionsPage() {
  const [actions, setActions] = useState<Action[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed' | 'overdue' | 'dueSoon' | 'unassigned'>('all')
  const [sortBy, setSortBy] = useState<'priorityDate' | 'dueDateAsc' | 'dueDateDesc' | 'title'>('priorityDate')
  const [projectFilter, setProjectFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchActions()
  }, [])

  const fetchActions = async () => {
    try {
      const res = await api.get<Action[]>('/actions')
      setActions(res.data)
    } catch (error) {
      console.error('Failed to fetch actions:', error)
    } finally {
      setLoading(false)
    }
  }

  const markComplete = async (id: string) => {
    const previous = actions
    setActions(prev => prev.map(a => (a.id === id ? { ...a, status: 'COMPLETED' } : a)))

    try {
      await api.post<{ status: string }>(`/actions/${id}/complete`, {})
    } catch (error) {
      setActions(previous)
      console.error('Failed to complete action:', error)
    }
  }

  const isCompleted = (status: string) => status.toUpperCase() === 'COMPLETED'
  const isPending = (status: string) => status.toUpperCase() === 'PENDING'

  const now = new Date()
  const dueSoonThreshold = new Date(now)
  dueSoonThreshold.setDate(now.getDate() + 3)

  const projects = useMemo(() => {
    return Array.from(new Set(actions.map(a => a.project?.name).filter((v): v is string => Boolean(v)))).sort((a, b) => a.localeCompare(b))
  }, [actions])

  const filteredActions = useMemo(() => {
    const lowered = search.trim().toLowerCase()

    const filtered = actions.filter((action) => {
      const due = action.dueDate ? new Date(action.dueDate) : null
      const overdue = !!due && due < now && !isCompleted(action.status)
      const dueSoon = !!due && due >= now && due <= dueSoonThreshold && !isCompleted(action.status)
      const unassigned = !action.assignedTo

      const matchesFilter = filter === 'all' ||
        (filter === 'pending' && isPending(action.status)) ||
        (filter === 'completed' && isCompleted(action.status)) ||
        (filter === 'overdue' && overdue) ||
        (filter === 'dueSoon' && dueSoon) ||
        (filter === 'unassigned' && unassigned)

      const matchesProject = projectFilter === 'all' || action.project?.name === projectFilter

      const matchesSearch = !lowered ||
        action.title.toLowerCase().includes(lowered) ||
        action.description?.toLowerCase().includes(lowered) ||
        action.assignedTo?.toLowerCase().includes(lowered) ||
        action.project?.name.toLowerCase().includes(lowered) ||
        action.meeting?.title.toLowerCase().includes(lowered)

      return matchesFilter && matchesProject && matchesSearch
    })

    return filtered.sort((a, b) => {
      const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY
      const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY

      if (sortBy === 'dueDateAsc') return aDue - bDue
      if (sortBy === 'dueDateDesc') return bDue - aDue
      if (sortBy === 'title') return a.title.localeCompare(b.title)

      // priorityDate: pending first, then overdue first, then nearest due date
      const aCompleted = isCompleted(a.status) ? 1 : 0
      const bCompleted = isCompleted(b.status) ? 1 : 0
      if (aCompleted !== bCompleted) return aCompleted - bCompleted

      const aOverdue = a.dueDate && new Date(a.dueDate) < now && !isCompleted(a.status) ? 0 : 1
      const bOverdue = b.dueDate && new Date(b.dueDate) < now && !isCompleted(b.status) ? 0 : 1
      if (aOverdue !== bOverdue) return aOverdue - bOverdue

      return aDue - bDue
    })
  }, [actions, filter, projectFilter, search, sortBy])

  const stats = {
    total: actions.length,
    completed: actions.filter(a => isCompleted(a.status)).length,
    pending: actions.filter(a => isPending(a.status)).length,
    overdue: actions.filter(a => a.dueDate && new Date(a.dueDate) < now && !isCompleted(a.status)).length,
    dueSoon: actions.filter(a => a.dueDate && new Date(a.dueDate) >= now && new Date(a.dueDate) <= dueSoonThreshold && !isCompleted(a.status)).length,
  }

  const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-4xl font-bold mb-2">Actions</h1>
          <p className="text-muted-foreground">
            Track all action items across your meetings
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="glass-panel">
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-sm text-muted-foreground">Total Actions</p>
            </CardContent>
          </Card>
          <Card className="glass-panel">
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-green-500">{stats.completed}</div>
              <p className="text-sm text-muted-foreground">Completed</p>
            </CardContent>
          </Card>
          <Card className="glass-panel">
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-orange-500">{stats.pending}</div>
              <p className="text-sm text-muted-foreground">Pending</p>
            </CardContent>
          </Card>
          <Card className="glass-panel">
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-red-500">{stats.overdue}</div>
              <p className="text-sm text-muted-foreground">Overdue</p>
            </CardContent>
          </Card>
          <Card className="glass-panel">
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-primary">{completionRate}%</div>
              <p className="text-sm text-muted-foreground">Completion Rate</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto] items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by title, meeting, assignee, project..."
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
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-10 rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="priorityDate">Sort: Priority + Date</option>
            <option value="dueDateAsc">Sort: Due Date (Earliest)</option>
            <option value="dueDateDesc">Sort: Due Date (Latest)</option>
            <option value="title">Sort: Title (A-Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
            <Button
              variant={filter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('all')}
            >
              All
            </Button>
            <Button
              variant={filter === 'pending' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('pending')}
            >
              Pending
            </Button>
            <Button
              variant={filter === 'completed' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('completed')}
            >
              Completed
            </Button>
            <Button
              variant={filter === 'overdue' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('overdue')}
            >
              Overdue
            </Button>
            <Button
              variant={filter === 'dueSoon' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('dueSoon')}
            >
              Due Soon
            </Button>
            <Button
              variant={filter === 'unassigned' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter('unassigned')}
            >
              Unassigned
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilter('all')
                setProjectFilter('all')
                setSearch('')
                setSortBy('priorityDate')
              }}
            >
              Reset
            </Button>
        </div>

        {/* Actions List */}
        <Card className="glass-panel">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="w-7 h-7 animate-spin text-primary" />
              </div>
            ) : filteredActions.length === 0 ? (
              <EmptyState
                icon={CheckSquare}
                title="No action items yet"
                description="When meetings are processed, extracted actions will appear here."
                className="border-0 shadow-none"
              />
            ) : (
              <div className="divide-y">
                {filteredActions.map((action, i) => (
                  <motion.div
                    key={action.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="p-4 flex items-center gap-4 hover:bg-background/50 transition-colors"
                  >
                    <button
                      onClick={() => action.status !== 'COMPLETED' && markComplete(action.id)}
                      className="flex-shrink-0"
                    >
                      {action.status === 'COMPLETED' ? (
                        <CheckCircle2 className="w-6 h-6 text-green-500" />
                      ) : (
                        <Circle className="w-6 h-6 text-muted-foreground hover:text-primary" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium ${isCompleted(action.status) ? 'line-through text-muted-foreground' : ''}`}>
                        {action.title}
                      </p>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {action.project && (
                          <Link href={`/projects/${action.project.id}`} className="hover:text-primary">
                            {action.project.name}
                          </Link>
                        )}
                        {action.meeting && (
                          <>
                            <span>•</span>
                            <Link href={`/meetings/${action.meeting.id}`} className="hover:text-primary">
                              {action.meeting.title}
                            </Link>
                          </>
                        )}
                        {action.assignedTo && (
                          <>
                            <span>•</span>
                            <span>{action.assignedTo}</span>
                          </>
                        )}
                        {!action.assignedTo && !isCompleted(action.status) && (
                          <>
                            <span>•</span>
                            <span className="text-amber-500">Needs owner</span>
                          </>
                        )}
                      </div>
                    </div>
                    {action.dueDate && (
                      <div className="flex items-center gap-1 text-sm min-w-[120px] justify-end">
                        <Clock className="w-4 h-4" />
                        <span className={new Date(action.dueDate) < new Date() && !isCompleted(action.status) ? 'text-red-500' : 'text-muted-foreground'}>
                          {new Date(action.dueDate).toLocaleDateString()}
                        </span>
                        {new Date(action.dueDate) < now && !isCompleted(action.status) && (
                          <AlertTriangle className="w-4 h-4 text-red-500" />
                        )}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
