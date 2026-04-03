"use client"

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useMeetings } from '@/hooks/useMeetings'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Video,
  CheckSquare,
  FileText,
  Users,
  Clock,
  Calendar,
  Loader2,
  Trash2,
  Download,
  Play,
  Circle,
  RefreshCw,
  Sparkles,
  AlertTriangle,
  Target,
} from 'lucide-react'
import Link from 'next/link'
import { SpeakerChart } from '@/components/meetings/SpeakerChart'
import type { MeetingStatus } from '@/types'

const statusColors: Record<MeetingStatus, string> = {
  SCHEDULED: 'text-[#8aacb9] bg-[#b1c8d2]/15',
  PENDING: 'text-[#8aacb9] bg-[#b1c8d2]/15',
  RECORDING: 'text-[#c97070] bg-[#c97070]/10',
  COMPLETED: 'text-[#6a9e8a] bg-[#6a9e8a]/10',
  TRANSCRIBED: 'text-[#7a9eab] bg-[#b1c8d2]/15',
  PROCESSING: 'text-[#97b7c4] bg-[#bed6e1]/20',
  PROCESSED: 'text-[#6a9e8a] bg-[#6a9e8a]/10',
  FAILED: 'text-[#c97070] bg-[#c97070]/10',
}

export default function MeetingDetailPage() {
  const params = useParams()
  const router = useRouter()
  const meetingId = params.id as string
  const { currentMeeting, isLoading, isSyncing, isFetchingTranscript, fetchMeeting, deleteMeeting, stopRecording, syncMeeting, processMeeting, fetchTranscript } = useMeetings()
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [syncCount, setSyncCount] = useState(0)

  useEffect(() => {
    if (meetingId) {
      fetchMeeting(meetingId)
    }
  }, [meetingId, fetchMeeting])

  // Auto-sync for pending/recording/processing meetings (webhook fallback)
  // Stops polling after MAX_SYNC_ATTEMPTS to prevent infinite loops
  const MAX_SYNC_ATTEMPTS = 60 // stop after ~5-10 minutes depending on interval
  useEffect(() => {
    if (!currentMeeting) return
    
    const activeStates = ['PENDING', 'RECORDING', 'COMPLETED', 'PROCESSING']
    if (!activeStates.includes(currentMeeting.status)) return

    // Stop polling if we've exceeded the max attempts
    if (syncCount >= MAX_SYNC_ATTEMPTS) {
      setSyncMessage('Auto-sync stopped — meeting may need manual attention.')
      return
    }

    // Determine poll interval based on status
    const pollInterval = currentMeeting.status === 'PROCESSING' ? 10000 : 10000
    
    const interval = setInterval(() => {
      handleSync()
      setSyncCount(prev => prev + 1)
    }, pollInterval)
    
    return () => clearInterval(interval)
  }, [currentMeeting?.status, syncCount])

  // Auto-trigger AI processing when transcript is ready
  useEffect(() => {
    if (currentMeeting?.status === 'TRANSCRIBED' && currentMeeting.transcript) {
      // Transcript is ready, show option to process
      setSyncMessage('Transcript ready! Click "Process with AI" to analyze.')
    }
  }, [currentMeeting?.status, currentMeeting?.transcript])

  const handleSync = useCallback(async () => {
    if (!meetingId || isSyncing) return
    try {
      const result = await syncMeeting(meetingId)
      setSyncMessage(result.message)
      setTimeout(() => setSyncMessage(null), 5000)
    } catch (error) {
      console.error('Sync failed:', error)
    }
  }, [meetingId, isSyncing, syncMeeting])

  const handleProcess = async () => {
    try {
      await processMeeting(meetingId)
      setSyncMessage('AI processing started...')
      setTimeout(() => setSyncMessage(null), 5000)
    } catch (error) {
      console.error('Process failed:', error)
    }
  }

  const handleFetchTranscript = async () => {
    try {
      const result = await fetchTranscript(meetingId)
      setSyncMessage(result.message)
      setTimeout(() => setSyncMessage(null), 5000)
    } catch (error) {
      console.error('Fetch transcript failed:', error)
      setSyncMessage('Failed to fetch transcript. Please try again.')
      setTimeout(() => setSyncMessage(null), 5000)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this meeting?')) return
    try {
      await deleteMeeting(meetingId)
      router.push('/meetings')
    } catch (error) {
      console.error('Failed to delete meeting:', error)
    }
  }

  const handleExportPDF = async () => {
    if (!currentMeeting) return
    
    // Create a formatted text document
    const content = `
MEETING REPORT
${'-'.repeat(80)}

Title: ${currentMeeting.title}
Type: ${currentMeeting.meetingType === 'INDIVIDUAL' ? 'Individual Meeting' : `Project Meeting${currentMeeting.project ? ` (${currentMeeting.project.name})` : ''}`}
Date: ${new Date(currentMeeting.createdAt).toLocaleDateString()}
Duration: ${formatDuration(currentMeeting.duration)}
Status: ${currentMeeting.status}
${currentMeeting.sentiment ? `Sentiment: ${currentMeeting.sentiment}` : ''}

${currentMeeting.summary ? `
EXECUTIVE SUMMARY
${'-'.repeat(80)}
${currentMeeting.summary}
` : ''}

${currentMeeting.actions && currentMeeting.actions.length > 0 ? `
ACTION ITEMS
${'-'.repeat(80)}
${currentMeeting.actions.map((a, i) => `
${i + 1}. ${a.task}
   Assigned to: ${a.owner || 'Unassigned'}
   Due: ${a.deadline ? new Date(a.deadline).toLocaleDateString() : 'No deadline'}
   Status: ${a.status}
`).join('\n')}
` : ''}

${currentMeeting.decisions && currentMeeting.decisions.length > 0 ? `
DECISIONS
${'-'.repeat(80)}
${currentMeeting.decisions.map((d, i) => `${i + 1}. ${d.decisionText}${d.context ? `\n   Context: ${d.context}` : ''}`).join('\n\n')}
` : ''}

${currentMeeting.transcript ? `
FULL TRANSCRIPT
${'-'.repeat(80)}
${currentMeeting.transcript}
` : ''}
`.trim()

    // Create a Blob and download
    const blob = new Blob([content], { type: 'text/plain' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meeting-${currentMeeting.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.txt`
    document.body.appendChild(a)
    a.click()
    window.URL.revokeObjectURL(url)
    document.body.removeChild(a)
  }

  const handleExportMarkdown = () => {
    if (!currentMeeting) return

    const md = [
      `# Meeting Report: ${currentMeeting.title}`,
      '',
      `**Type:** ${currentMeeting.meetingType === 'INDIVIDUAL' ? 'Individual Meeting' : `Project Meeting${currentMeeting.project ? ` (${currentMeeting.project.name})` : ''}`}`,
      `**Date:** ${new Date(currentMeeting.createdAt).toLocaleDateString()}`,
      `**Duration:** ${formatDuration(currentMeeting.duration)}`,
      `**Status:** ${currentMeeting.status}`,
      currentMeeting.sentiment ? `**Sentiment:** ${currentMeeting.sentiment}` : '',
      '',
    ]

    if (currentMeeting.summary) {
      md.push('## Executive Summary', '', currentMeeting.summary, '')
    }

    if (currentMeeting.keyPoints?.length > 0) {
      md.push('## Key Points', '', ...currentMeeting.keyPoints.map(p => `- ${p}`), '')
    }

    if (currentMeeting.risks?.length > 0) {
      md.push('## Risks', '', ...currentMeeting.risks.map(r => `- ${r}`), '')
    }

    if (currentMeeting.actions && currentMeeting.actions.length > 0) {
      md.push('## Action Items', '')
      currentMeeting.actions.forEach((a, i) => {
        md.push(`${i + 1}. **${a.task}**`)
        if (a.owner) md.push(`   - Assigned to: ${a.owner}`)
        if (a.deadline) md.push(`   - Due: ${new Date(a.deadline).toLocaleDateString()}`)
        md.push(`   - Status: ${a.status}`)
        md.push('')
      })
    }

    if (currentMeeting.decisions && currentMeeting.decisions.length > 0) {
      md.push('## Decisions', '')
      currentMeeting.decisions.forEach((d, i) => {
        md.push(`${i + 1}. ${d.decisionText}`)
        if (d.context) md.push(`   > ${d.context}`)
        md.push('')
      })
    }

    if (currentMeeting.transcript) {
      md.push('## Full Transcript', '', currentMeeting.transcript)
    }

    const blob = new Blob([md.join('\n')], { type: 'text/markdown' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meeting-${currentMeeting.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.md`
    document.body.appendChild(a)
    a.click()
    window.URL.revokeObjectURL(url)
    document.body.removeChild(a)
  }

  const formatDuration = (seconds?: number) => {
    if (!seconds) return 'N/A'
    const mins = Math.floor(seconds / 60)
    const hrs = Math.floor(mins / 60)
    if (hrs > 0) return `${hrs}h ${mins % 60}m`
    return `${mins}m`
  }

  if (isLoading || !currentMeeting) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    )
  }

  const statusClass = statusColors[currentMeeting.status] || statusColors.PENDING

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <Link 
              href={currentMeeting.project ? `/projects/${currentMeeting.project.id}` : '/meetings'}
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to {currentMeeting.project?.name || 'Meetings'}
            </Link>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-bold">{currentMeeting.title}</h1>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusClass}`}>
                {currentMeeting.status}
              </span>
              {/* Meeting type badge */}
              {(currentMeeting.meetingType === 'INDIVIDUAL' || !currentMeeting.projectId) && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#8aacb9]/15 text-[#8aacb9]">
                  Individual
                </span>
              )}
              {/* Sentiment badge */}
              {currentMeeting.sentiment && (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  currentMeeting.sentiment === 'positive' 
                    ? 'bg-green-500/15 text-green-500' 
                    : currentMeeting.sentiment === 'negative' 
                    ? 'bg-red-500/15 text-red-500' 
                    : 'bg-gray-500/15 text-gray-400'
                }`}>
                  {currentMeeting.sentiment}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {new Date(currentMeeting.createdAt).toLocaleDateString()}
              </span>
              {currentMeeting.duration && (
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatDuration(currentMeeting.duration)}
                </span>
              )}
              {currentMeeting.speakersData?.speakers && (
                <span className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  {currentMeeting.speakersData.speakers.length} speakers
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Sync button for pending/recording/completed/transcribed */}
            {(currentMeeting.status === 'PENDING' || currentMeeting.status === 'RECORDING' || currentMeeting.status === 'COMPLETED' || currentMeeting.status === 'TRANSCRIBED') && (
              <Button 
                variant="outline" 
                onClick={handleSync}
                disabled={isSyncing}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync Status'}
              </Button>
            )}
            {/* Process button for transcribed meetings */}
            {currentMeeting.status === 'TRANSCRIBED' && (
              <Button 
                variant="gradient" 
                onClick={handleProcess}
              >
                <Loader2 className="w-4 h-4 mr-2" />
                Process with AI
              </Button>
            )}
            {currentMeeting.status === 'RECORDING' && (
              <Button 
                variant="outline" 
                onClick={() => stopRecording(meetingId)}
                className="text-[#c97070]"
              >
                <Circle className="w-4 h-4 mr-2 fill-current animate-pulse" />
                Stop Recording
              </Button>
            )}
            {currentMeeting.videoUrl && (
              <Button variant="outline">
                <Play className="w-4 h-4 mr-2" />
                Watch Recording
              </Button>
            )}
            <Button variant="outline" onClick={handleExportPDF}>
              <Download className="w-4 h-4 mr-2" />
              Export PDF
            </Button>
            <Button variant="outline" onClick={handleExportMarkdown}>
              <FileText className="w-4 h-4 mr-2" />
              Export MD
            </Button>
            <Button variant="outline" size="icon" onClick={handleDelete}>
              <Trash2 className="w-4 h-4 text-destructive" />
            </Button>
          </div>
        </div>

        {/* Sync message */}
        {syncMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 rounded-lg bg-primary/10 border border-primary/20 text-sm"
          >
            {syncMessage}
          </motion.div>
        )}

        {/* Status Banner for Active Meetings */}
        {(currentMeeting.status === 'PENDING' || currentMeeting.status === 'RECORDING' || currentMeeting.status === 'COMPLETED' || currentMeeting.status === 'PROCESSING') && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-lg border flex items-center justify-between ${
              currentMeeting.status === 'RECORDING' 
                ? 'bg-red-500/10 border-red-500/20' 
                : currentMeeting.status === 'PROCESSING'
                ? 'bg-blue-500/10 border-blue-500/20'
                : currentMeeting.status === 'COMPLETED'
                ? 'bg-green-500/10 border-green-500/20'
                : 'bg-yellow-500/10 border-yellow-500/20'
            }`}
          >
            <div className="flex items-center gap-3">
              {currentMeeting.status === 'RECORDING' ? (
                <Circle className="w-4 h-4 fill-red-500 text-red-500 animate-pulse" />
              ) : currentMeeting.status === 'PROCESSING' ? (
                <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
              ) : currentMeeting.status === 'COMPLETED' ? (
                <CheckSquare className="w-4 h-4 text-green-500" />
              ) : (
                <Clock className="w-4 h-4 text-yellow-500" />
              )}
              <div>
                <p className="font-medium">
                  {currentMeeting.status === 'RECORDING' && 'Meeting is being recorded...'}
                  {currentMeeting.status === 'PROCESSING' && 'AI is analyzing your meeting...'}
                  {currentMeeting.status === 'COMPLETED' && 'Meeting completed!'}
                  {currentMeeting.status === 'PENDING' && 'Waiting for meeting to start...'}
                </p>
                <p className="text-sm text-muted-foreground">
                  {currentMeeting.status === 'RECORDING' && 'Transcript will be available after the meeting ends.'}
                  {currentMeeting.status === 'PROCESSING' && 'This may take a few minutes. Page will auto-refresh.'}
                  {currentMeeting.status === 'COMPLETED' && 'Transcript is being processed. This will update automatically.'}
                  {currentMeeting.status === 'PENDING' && 'Bot is joining the meeting. Auto-syncing every 10 seconds.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Manual fetch transcript button for PENDING meetings (when webhook fails) */}
              {currentMeeting.status === 'PENDING' && currentMeeting.recallBotId && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleFetchTranscript}
                  disabled={isFetchingTranscript}
                  className="text-yellow-600"
                >
                  {isFetchingTranscript ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      Fetching...
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3 mr-1" />
                      Fetch Transcript
                    </>
                  )}
                </Button>
              )}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Auto-sync active</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Transcript Ready Banner */}
        {currentMeeting.status === 'TRANSCRIBED' && !currentMeeting.summary && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 rounded-lg border bg-green-500/10 border-green-500/20 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-4 h-4 text-green-500" />
              <div>
                <p className="font-medium">Transcript is ready!</p>
                <p className="text-sm text-muted-foreground">
                  Click &quot;Process with AI&quot; to generate summary, action items, and decisions.
                </p>
              </div>
            </div>
            <Button variant="gradient" onClick={handleProcess} size="sm">
              Process with AI
            </Button>
          </motion.div>
        )}

        {/* Status Banner for Recording/Completed/Processing */}
        {(currentMeeting.status === 'RECORDING' || currentMeeting.status === 'COMPLETED' || currentMeeting.status === 'PROCESSING') && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-lg border ${
              currentMeeting.status === 'RECORDING' 
                ? 'bg-[#c97070]/10 border-[#c97070]/20' 
                : currentMeeting.status === 'COMPLETED'
                ? 'bg-[#6a9e8a]/10 border-[#6a9e8a]/20'
                : 'bg-[#bed6e1]/15 border-[#bed6e1]/30'
            }`}
          >
            <div className="flex items-center gap-3">
              {currentMeeting.status === 'COMPLETED' ? (
                <CheckSquare className="w-5 h-5 text-[#6a9e8a]" />
              ) : (
                <Loader2 className="w-5 h-5 animate-spin" />
              )}
              <div>
                <p className="font-medium">
                  {currentMeeting.status === 'RECORDING' 
                    ? 'Recording in progress...' 
                    : currentMeeting.status === 'COMPLETED'
                    ? 'Meeting completed!'
                    : 'Processing meeting with AI...'}
                </p>
                <p className="text-sm text-muted-foreground">
                  {currentMeeting.status === 'RECORDING'
                    ? 'The bot is currently in the meeting capturing the conversation.'
                    : currentMeeting.status === 'COMPLETED'
                    ? 'Transcript is being processed. Results will appear shortly.'
                    : 'Generating summary, extracting actions, and building knowledge base.'}
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Tabs */}
        <Tabs defaultValue="summary" className="w-full">
          <TabsList className="glass-panel">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="transcript">Transcript</TabsTrigger>
            <TabsTrigger value="actions">Actions</TabsTrigger>
            <TabsTrigger value="decisions">Decisions</TabsTrigger>
            <TabsTrigger value="analytics">Speaker Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="summary">
            <Card className="glass-panel">
              <CardHeader>
                <CardTitle>Meeting Summary</CardTitle>
                <CardDescription>AI-generated summary of key discussion points</CardDescription>
              </CardHeader>
              <CardContent>
                {currentMeeting.summary ? (
                  <div className="space-y-6">
                    {/* Executive Summary Section */}
                    <div className="p-4 rounded-lg bg-primary/5 border border-primary/10">
                      <h3 className="text-lg font-semibold text-primary mb-3 flex items-center gap-2">
                        <Sparkles className="w-5 h-5" />
                        Executive Summary
                      </h3>
                      <p className="text-base leading-relaxed text-foreground/90">
                        {currentMeeting.summary.split('\n\n')[0]}
                      </p>
                    </div>

                    {/* Key Points Section */}
                    {currentMeeting.keyPoints?.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-lg font-semibold flex items-center gap-2">
                          <CheckSquare className="w-5 h-5 text-[#6a9e8a]" />
                          Key Discussion Points
                        </h3>
                        <div className="space-y-2">
                          {currentMeeting.keyPoints.map((point, i) => (
                            <div 
                              key={i} 
                              className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                            >
                              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center mt-0.5">
                                <span className="text-xs font-semibold text-primary">{i + 1}</span>
                              </div>
                              <p className="text-sm leading-relaxed flex-1">{point}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Risks Section */}
                    {currentMeeting.risks?.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-orange-500">
                          <AlertTriangle className="w-5 h-5" />
                          Risks & Concerns
                        </h3>
                        <div className="space-y-2">
                          {currentMeeting.risks.map((risk, i) => (
                            <div 
                              key={i} 
                              className="flex items-start gap-3 p-3 rounded-lg bg-orange-500/5 border border-orange-500/10"
                            >
                              <Circle className="w-2 h-2 fill-orange-500 text-orange-500 flex-shrink-0 mt-2" />
                              <p className="text-sm leading-relaxed flex-1">{risk}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Opportunities Section */}
                    {currentMeeting.opportunities?.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-lg font-semibold flex items-center gap-2 text-green-500">
                          <Target className="w-5 h-5" />
                          Opportunities
                        </h3>
                        <div className="space-y-2">
                          {currentMeeting.opportunities.map((opp, i) => (
                            <div 
                              key={i} 
                              className="flex items-start gap-3 p-3 rounded-lg bg-green-500/5 border border-green-500/10"
                            >
                              <Circle className="w-2 h-2 fill-green-500 text-green-500 flex-shrink-0 mt-2" />
                              <p className="text-sm leading-relaxed flex-1">{opp}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <FileText className="w-10 h-10 text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">
                      {currentMeeting.status === 'PROCESSED' 
                        ? 'No summary available' 
                        : 'Summary will be generated after processing'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="transcript">
            <Card className="glass-panel">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Full Transcript</CardTitle>
                  <CardDescription>Complete conversation transcript</CardDescription>
                </div>
                {currentMeeting.transcript && (
                  <Button variant="outline" size="sm">
                    <Download className="w-4 h-4 mr-2" />
                    Export
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {currentMeeting.transcript ? (
                  <div className="space-y-4 max-h-[600px] overflow-y-auto">
                    {currentMeeting.transcriptJson?.segments ? (
                      currentMeeting.transcriptJson.segments.map((segment, i) => (
                        <div key={i} className="p-3 rounded-lg bg-muted/30">
                          <p className="text-sm font-medium text-primary mb-1">
                            {segment.speaker}
                          </p>
                          <p className="text-sm">{segment.text}</p>
                        </div>
                      ))
                    ) : (
                      <pre className="whitespace-pre-wrap text-sm">
                        {currentMeeting.transcript}
                      </pre>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <Video className="w-10 h-10 text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">
                      {currentMeeting.status === 'RECORDING'
                        ? 'Transcript will appear after recording completes'
                        : 'No transcript available'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="actions">
            <Card className="glass-panel">
              <CardHeader>
                <CardTitle>Action Items</CardTitle>
                <CardDescription>Tasks extracted from the meeting</CardDescription>
              </CardHeader>
              <CardContent>
                {currentMeeting.actions && currentMeeting.actions.length > 0 ? (
                  <div className="space-y-3">
                    {currentMeeting.actions.map((action) => (
                      (() => {
                        const actionTitle = action.title || action.task || 'Untitled action'
                        const actionOwner = action.assignedTo ?? action.owner
                        const actionDueDate = action.dueDate ?? action.deadline
                        const isCompleted = String(action.status).toUpperCase() === 'COMPLETED'

                        return (
                      <div 
                        key={action.id} 
                        className="flex items-start gap-3 p-3 rounded-lg bg-muted/30"
                      >
                        <CheckSquare className={`w-5 h-5 mt-0.5 ${
                          isCompleted ? 'text-[#6a9e8a]' : 'text-muted-foreground'
                        }`} />
                        <div className="flex-1">
                          <p className="font-medium">{actionTitle}</p>
                          {actionOwner && (
                            <p className="text-sm text-muted-foreground">
                              Assigned to: {actionOwner}
                            </p>
                          )}
                        </div>
                        {actionDueDate && (
                          <span className="text-sm text-muted-foreground">
                            Due: {new Date(actionDueDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                        )
                      })()
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <CheckSquare className="w-10 h-10 text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No action items detected</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="decisions">
            <Card className="glass-panel">
              <CardHeader>
                <CardTitle>Decisions Made</CardTitle>
                <CardDescription>Key decisions recorded in this meeting</CardDescription>
              </CardHeader>
              <CardContent>
                {currentMeeting.decisions && currentMeeting.decisions.length > 0 ? (
                  <div className="space-y-3">
                    {currentMeeting.decisions.map((decision) => (
                      (() => {
                        const decisionTitle = decision.title || decision.decisionText || 'Untitled decision'
                        const decisionDescription = decision.description ?? decision.context

                        return (
                      <div key={decision.id} className="p-3 rounded-lg bg-muted/30">
                        <p className="font-medium">{decisionTitle}</p>
                        {decisionDescription && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {decisionDescription}
                          </p>
                        )}
                      </div>
                        )
                      })()
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <FileText className="w-10 h-10 text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No decisions detected</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            {currentMeeting.speakersData?.analytics && currentMeeting.speakersData.analytics.length > 0 ? (
              <SpeakerChart speakers={currentMeeting.speakersData.analytics} />
            ) : (
              <Card className="glass-panel">
                <CardContent className="flex flex-col items-center justify-center h-64 text-center">
                  <Users className="w-12 h-12 text-muted-foreground mb-3" />
                  <p className="text-muted-foreground">
                    {currentMeeting.status === 'PROCESSED' 
                      ? 'No speaker analytics available' 
                      : 'Speaker analytics will be available after processing'}
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
