"use client"

import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMeetings } from '@/hooks/useMeetings'
import { motion } from 'framer-motion'
import { Video, Loader2, AlertCircle, ExternalLink } from 'lucide-react'

interface AddMeetingModalProps {
  open: boolean
  onClose: () => void
  projectId: string
  projectName: string
}

export function AddMeetingModal({ open, onClose, projectId, projectName }: AddMeetingModalProps) {
  const [meetingUrl, setMeetingUrl] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const { createBot, isLoading } = useMeetings()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!meetingUrl.trim()) {
      setError('Please enter a meeting URL')
      return
    }

    // Auto-prepend https:// if no protocol is provided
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

    try {
      await createBot({
        meetingUrl: normalizedUrl,
        projectId,
        title: title.trim() || undefined,
      })
      setMeetingUrl('')
      setTitle('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create bot')
    }
  }

  const platforms = [
    { name: 'Zoom', pattern: 'zoom.us/j/...', color: 'bg-[#8aacb9]' },
    { name: 'Google Meet', pattern: 'meet.google.com/...', color: 'bg-[#97b7c4]' },
    { name: 'Teams', pattern: 'teams.microsoft.com/...', color: 'bg-[#b1c8d2]' },
    { name: 'Webex', pattern: 'webex.com/...', color: 'bg-[#a3c0cc]' },
  ]

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] glass-panel border-white/10">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center">
              <Video className="w-4 h-4 text-[#1e3747]" />
            </div>
            Add Meeting Recording
          </DialogTitle>
          <DialogDescription>
            BrieflyAI will join your meeting and record the transcript automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div>
            <label className="text-sm text-muted-foreground mb-1.5 block">
              Project
            </label>
            <div className="px-3 py-2 rounded-lg bg-muted/50 text-sm">
              {projectName}
            </div>
          </div>

          <div>
            <label htmlFor="title" className="text-sm text-muted-foreground mb-1.5 block">
              Meeting Title (optional)
            </label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Weekly Sprint Planning"
              className="glass-panel"
            />
          </div>

          <div>
            <label htmlFor="meetingUrl" className="text-sm text-muted-foreground mb-1.5 block">
              Meeting URL *
            </label>
            <Input
              id="meetingUrl"
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="Paste your meeting link here"
              className="glass-panel"
              required
            />
          </div>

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
                  Creating Bot...
                </>
              ) : (
                <>
                  <Video className="w-4 h-4 mr-2" />
                  Add to Meeting
                </>
              )}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            The bot will appear in your meeting as "BrieflyAI Bot"
          </p>
        </form>
      </DialogContent>
    </Dialog>
  )
}
