"use client"

import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { FileText, Search, Download, Calendar } from 'lucide-react'
import { motion } from 'framer-motion'
import Link from 'next/link'

interface Decision {
  id: string
  title: string
  description: string | null
  participants: string[]
  createdAt: string
  meeting: { id: string; title: string } | null
  project: { id: string; name: string } | null
}

export default function DecisionsPage() {
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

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

  const exportDecisions = async () => {
    try {
      const res = await api.get<Decision[]>('/decisions/export')
      const data = res.data
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `decisions-${new Date().toISOString().split('T')[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Failed to export:', error)
    }
  }

  const filteredDecisions = decisions.filter(d =>
    !search ||
    d.title.toLowerCase().includes(search.toLowerCase()) ||
    d.description?.toLowerCase().includes(search.toLowerCase())
  )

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
          <Button onClick={exportDecisions} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search decisions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Decisions List */}
        {loading ? (
          <Card className="glass-panel">
            <CardContent className="flex items-center justify-center h-64">
              <p className="text-muted-foreground">Loading...</p>
            </CardContent>
          </Card>
        ) : filteredDecisions.length === 0 ? (
          <Card className="glass-panel">
            <CardContent className="flex items-center justify-center h-64">
              <p className="text-muted-foreground">No decisions recorded yet</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredDecisions.map((decision, i) => (
              <motion.div
                key={decision.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="glass-panel hover:shadow-lg transition-all">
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
                        {decision.participants && decision.participants.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {decision.participants.map((p, idx) => (
                              <span key={idx} className="px-2 py-1 text-xs bg-primary/10 rounded-full">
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
