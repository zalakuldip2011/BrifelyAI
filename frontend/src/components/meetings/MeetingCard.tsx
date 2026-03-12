"use client"

import { memo, useMemo } from 'react'
import { Meeting, MeetingStatus } from '@/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { motion } from 'framer-motion'
import { 
  Video, 
  Clock, 
  CheckSquare, 
  FileText, 
  Circle,
  Loader2,
  Play,
  StopCircle,
  ChevronRight,
  Calendar,
} from 'lucide-react'
import Link from 'next/link'

interface MeetingCardProps {
  meeting: Meeting
  onStopRecording?: (id: string) => void
}

const statusConfig: Record<MeetingStatus, { label: string; color: string; icon: React.ReactNode }> = {
  SCHEDULED: {
    label: 'Scheduled',
    color: 'text-[#8aacb9] bg-[#8aacb9]/10',
    icon: <Calendar className="w-3 h-3" />
  },
  PENDING: { 
    label: 'Pending', 
    color: 'text-[#8aacb9] bg-[#b1c8d2]/15', 
    icon: <Clock className="w-3 h-3" /> 
  },
  RECORDING: { 
    label: 'Recording', 
    color: 'text-[#c97070] bg-[#c97070]/10 animate-pulse', 
    icon: <Circle className="w-3 h-3 fill-current" /> 
  },
  COMPLETED: {
    label: 'Completed',
    color: 'text-[#6a9e8a] bg-[#6a9e8a]/10',
    icon: <CheckSquare className="w-3 h-3" />
  },
  TRANSCRIBED: { 
    label: 'Transcribed', 
    color: 'text-[#7a9eab] bg-[#b1c8d2]/15', 
    icon: <FileText className="w-3 h-3" /> 
  },
  PROCESSING: { 
    label: 'Processing', 
    color: 'text-[#97b7c4] bg-[#bed6e1]/20', 
    icon: <Loader2 className="w-3 h-3 animate-spin" /> 
  },
  PROCESSED: { 
    label: 'Ready', 
    color: 'text-[#6a9e8a] bg-[#6a9e8a]/10', 
    icon: <CheckSquare className="w-3 h-3" /> 
  },
  FAILED: { 
    label: 'Failed', 
    color: 'text-[#c97070] bg-[#c97070]/10', 
    icon: <Circle className="w-3 h-3" /> 
  },
}

const formatDuration = (seconds?: number) => {
  if (!seconds) return null
  const mins = Math.floor(seconds / 60)
  const hrs = Math.floor(mins / 60)
  if (hrs > 0) return `${hrs}h ${mins % 60}m`
  return `${mins}m`
}

export const MeetingCard = memo(function MeetingCard({ meeting, onStopRecording }: MeetingCardProps) {
  const status = statusConfig[meeting.status]
  const actionsCount = meeting._count?.actions || meeting.actions?.length || 0
  const decisionsCount = meeting._count?.decisions || meeting.decisions?.length || 0

  const formattedDate = useMemo(() => new Date(meeting.createdAt).toLocaleDateString(), [meeting.createdAt])
  const duration = useMemo(() => formatDuration(meeting.duration), [meeting.duration])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      style={{ willChange: 'transform' }}
    >
      <Card className="glass-panel hover:border-primary/30 transition-all duration-150 group">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#b1c8d2]/30 to-[#d2e3eb]/30 flex items-center justify-center">
                <Video className="w-5 h-5 text-[#7a9eab]" />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold line-clamp-1">
                  {meeting.title}
                </CardTitle>
                <div className="flex items-center gap-2">
                  {meeting.project ? (
                    <p className="text-sm text-muted-foreground">
                      {meeting.project.name}
                    </p>
                  ) : meeting.meetingType === 'INDIVIDUAL' || !meeting.projectId ? (
                    <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-[#8aacb9]/15 text-[#8aacb9]">
                      Individual
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
              {status.icon}
              {status.label}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formattedDate}
              </span>
              {duration && (
                <span>{duration}</span>
              )}
              {meeting.status === 'PROCESSED' && (
                <>
                  <span className="flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5" />
                    {actionsCount} actions
                  </span>
                  <span className="flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    {decisionsCount} decisions
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {meeting.status === 'RECORDING' && onStopRecording && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => onStopRecording(meeting.id)}
                  className="text-[#c97070] hover:text-[#b85e5e] transition-colors duration-150"
                  aria-label={`Stop recording ${meeting.title}`}
                >
                  <StopCircle className="w-4 h-4 mr-1" aria-hidden="true" />
                  Stop
                </Button>
              )}
              <Link 
                href={`/meetings/${meeting.id}`}
                aria-label={`View meeting: ${meeting.title}`}
              >
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                  tabIndex={-1}
                >
                  View
                  <ChevronRight className="w-4 h-4 ml-1" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
})
