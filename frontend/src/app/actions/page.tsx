"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { CheckCircle2, Circle, Clock, Filter, Search } from 'lucide-react'
import { motion } from 'framer-motion'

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
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all')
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
    try {
      await api.post<{ status: string }>(`/actions/${id}/complete`, {})
      setActions(actions.map(a => a.id === id ? { ...a, status: 'COMPLETED' } : a))
    } catch (error) {
      console.error('Failed to complete action:', error)
    }
  }

  const filteredActions = actions.filter(action => {
    const matchesFilter = filter === 'all' || 
      (filter === 'pending' && action.status === 'PENDING') ||
      (filter === 'completed' && action.status === 'COMPLETED')
    const matchesSearch = !search || 
      action.title.toLowerCase().includes(search.toLowerCase()) ||
      action.assignedTo?.toLowerCase().includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  const stats = {
    total: actions.length,
    completed: actions.filter(a => a.status === 'COMPLETED').length,
    pending: actions.filter(a => a.status === 'PENDING').length,
  }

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
        <div className="grid grid-cols-3 gap-4">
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
        </div>

        {/* Filters */}
        <div className="flex gap-4 items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search actions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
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
          </div>
        </div>

        {/* Actions List */}
        <Card className="glass-panel">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <p className="text-muted-foreground">Loading...</p>
              </div>
            ) : filteredActions.length === 0 ? (
              <div className="flex items-center justify-center h-64">
                <p className="text-muted-foreground">No action items yet</p>
              </div>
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
                      <p className={`font-medium ${action.status === 'COMPLETED' ? 'line-through text-muted-foreground' : ''}`}>
                        {action.title}
                      </p>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {action.project && <span>{action.project.name}</span>}
                        {action.assignedTo && (
                          <>
                            <span>•</span>
                            <span>{action.assignedTo}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {action.dueDate && (
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="w-4 h-4" />
                        <span className={new Date(action.dueDate) < new Date() && action.status !== 'COMPLETED' ? 'text-red-500' : 'text-muted-foreground'}>
                          {new Date(action.dueDate).toLocaleDateString()}
                        </span>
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
