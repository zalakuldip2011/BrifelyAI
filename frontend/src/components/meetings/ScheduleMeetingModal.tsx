"use client"

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMeetings } from '@/hooks/useMeetings'
import { useProjects } from '@/hooks/useProjects'
import { motion } from 'framer-motion'
import { Calendar, Clock, Loader2, AlertCircle } from 'lucide-react'

interface ScheduleMeetingModalProps {
  open: boolean
  onClose: () => void
  defaultProjectId?: string
  lockProject?: boolean
}

export function ScheduleMeetingModal({ open, onClose, defaultProjectId, lockProject = false }: ScheduleMeetingModalProps) {
  const [title, setTitle] = useState('')
  const [meetingUrl, setMeetingUrl] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [projectId, setProjectId] = useState('')
  const [error, setError] = useState('')
  const { scheduleMeeting, isLoading } = useMeetings()
  const { projects, fetchProjects } = useProjects()

  useEffect(() => {
    if (open) {
      if (!lockProject) {
        fetchProjects()
      }
      if (defaultProjectId) {
        setProjectId(defaultProjectId)
      }
    }
  }, [open, fetchProjects, defaultProjectId, lockProject])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!meetingUrl.trim()) {
      setError('Please enter a meeting URL')
      return
    }

    if (!date || !time) {
      setError('Please select both date and time')
      return
    }

    if (lockProject && !projectId) {
      setError('Project is required for this scheduled meeting')
      return
    }

    // Auto-prepend https:// if no protocol
    let normalizedUrl = meetingUrl.trim()
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl
    }

    // Validate URL format
    const urlPatterns = [
      /zoom\.us\/j\//,
      /meet\.google\.com\//,
      /teams\.microsoft\.com\//,
      /webex\.com\//,
    ]

    const isValidUrl = urlPatterns.some(pattern => pattern.test(normalizedUrl))
    if (!isValidUrl) {
      setError('Please enter a valid meeting URL (Zoom, Google Meet, Teams, or Webex)')
      return
    }

    // Combine date and time into ISO string
    const scheduledTime = new Date(`${date}T${time}`).toISOString()

    // Check if in the future
    if (new Date(scheduledTime) <= new Date()) {
      setError('Scheduled time must be in the future')
      return
    }

    try {
      await scheduleMeeting({
        title: title.trim() || undefined,
        meetingUrl: normalizedUrl,
        scheduledTime,
        projectId: projectId || undefined,
      })
      // Reset form
      setTitle('')
      setMeetingUrl('')
      setDate('')
      setTime('')
      setProjectId(defaultProjectId || '')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule meeting')
    }
  }

  // Set minimum date to today
  const today = new Date().toISOString().split('T')[0]

  const platforms = [
    { name: 'Zoom', color: 'bg-[#8aacb9]' },
    { name: 'Google Meet', color: 'bg-[#97b7c4]' },
    { name: 'Teams', color: 'bg-[#b1c8d2]' },
    { name: 'Webex', color: 'bg-[#a3c0cc]' },
  ]

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[520px] glass-panel border-white/10">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center">
              <Calendar className="w-4 h-4 text-[#1e3747]" />
            </div>
            Schedule Meeting
          </DialogTitle>
          <DialogDescription>
            Schedule a meeting and BrieflyAI will automatically join at the scheduled time.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div>
            <label htmlFor="sched-title" className="text-sm text-muted-foreground mb-1.5 block">
              Meeting Title
            </label>
            <Input
              id="sched-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Weekly Team Meeting"
              className="glass-panel"
            />
          </div>

          <div>
            <label htmlFor="sched-url" className="text-sm text-muted-foreground mb-1.5 block">
              Meeting URL *
            </label>
            <Input
              id="sched-url"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="Paste your meeting link here"
              className="glass-panel"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sched-date" className="text-sm text-muted-foreground mb-1.5 block">
                Date *
              </label>
              <Input
                id="sched-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={today}
                className="glass-panel"
                required
              />
            </div>
            <div>
              <label htmlFor="sched-time" className="text-sm text-muted-foreground mb-1.5 block">
                Time *
              </label>
              <Input
                id="sched-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="glass-panel"
                required
              />
            </div>
          </div>

          {!lockProject ? (
            <div>
              <label htmlFor="sched-project" className="text-sm text-muted-foreground mb-1.5 block">
                Project (optional)
              </label>
              <select
                id="sched-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm glass-panel"
              >
                <option value="">No project (Individual)</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-muted/30 border border-white/5">
              <p className="text-xs text-muted-foreground">This meeting will be scheduled for the current project.</p>
            </div>
          )}

          {/* Supported platforms */}
          <div className="p-3 rounded-lg bg-muted/30 border border-white/5">
            <p className="text-xs text-muted-foreground mb-2">Supported platforms:</p>
            <div className="flex flex-wrap gap-2">
              {platforms.map((platform) => (
                <div
                  key={platform.name}
                  className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-md bg-black/20"
                >
                  <div className={`w-2 h-2 rounded-full ${platform.color}`} />
                  {platform.name}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive"
            >
              <AlertCircle className="w-4 h-4" />
              {error}
            </motion.div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="gradient"
              className="flex-1"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Scheduling...
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 mr-2" />
                  Schedule Meeting
                </>
              )}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            The bot will automatically join your meeting at the scheduled time
          </p>
        </form>
      </DialogContent>
    </Dialog>
  )
}
