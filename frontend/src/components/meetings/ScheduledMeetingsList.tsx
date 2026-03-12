"use client"

import { useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useMeetings } from '@/hooks/useMeetings'
import { Meeting } from '@/types'
import { Calendar, Clock, X, Loader2, FolderKanban } from 'lucide-react'

function formatScheduledTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function timeUntil(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now()
  if (diff <= 0) return 'Starting soon...'
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `in ${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `in ${hrs}h ${mins % 60}m`
  const days = Math.floor(hrs / 24)
  return `in ${days}d ${hrs % 24}h`
}

export function ScheduledMeetingsList() {
  const { scheduledMeetings, fetchScheduledMeetings, cancelScheduledMeeting, isLoading } = useMeetings()

  useEffect(() => {
    fetchScheduledMeetings()
    // Refresh every 30 seconds to update "time until" display
    const interval = setInterval(fetchScheduledMeetings, 30000)
    return () => clearInterval(interval)
  }, [fetchScheduledMeetings])

  if (scheduledMeetings.length === 0) {
    return null
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Calendar className="w-4 h-4 text-[#8aacb9]" />
        <h3 className="text-sm font-medium">
          Upcoming Scheduled ({scheduledMeetings.length})
        </h3>
      </div>
      <div className="grid gap-3">
        {scheduledMeetings.map((meeting: Meeting) => (
          <Card key={meeting.id} className="glass-panel border-[#8aacb9]/20">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#8aacb9]/10 text-[#8aacb9] border border-[#8aacb9]/20">
                      Scheduled
                    </span>
                    {meeting.project && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <FolderKanban className="w-3 h-3" />
                        {meeting.project.name}
                      </span>
                    )}
                  </div>
                  <p className="font-medium truncate">{meeting.title}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {meeting.scheduledAt ? formatScheduledTime(meeting.scheduledAt) : 'No time set'}
                    </span>
                    {meeting.scheduledAt && (
                      <span className="text-[#8aacb9]">
                        {timeUntil(meeting.scheduledAt)}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => cancelScheduledMeeting(meeting.id)}
                  disabled={isLoading}
                  className="text-muted-foreground hover:text-destructive"
                  title="Cancel scheduled meeting"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <X className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
