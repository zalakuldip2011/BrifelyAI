"use client"

import { useEffect, useState, memo, useCallback } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MeetingCard } from '@/components/meetings/MeetingCard'
import { AddIndividualMeetingModal } from '@/components/meetings/AddIndividualMeetingModal'
import { ScheduleMeetingModal } from '@/components/meetings/ScheduleMeetingModal'
import { ScheduledMeetingsList } from '@/components/meetings/ScheduledMeetingsList'
import { useMeetings } from '@/hooks/useMeetings'
import { Meeting } from '@/types'
import { Video, Loader2, RefreshCw, Wifi, WifiOff, Zap, Plus, User, FolderKanban, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'

function MeetingsList({ 
  meetings, 
  isLoading, 
  onStopRecording, 
  emptyMessage, 
  emptySubMessage 
}: { 
  meetings: Meeting[]
  isLoading: boolean
  onStopRecording: (id: string) => void
  emptyMessage: string
  emptySubMessage: string
}) {
  if (isLoading && meetings.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (meetings.length === 0) {
    return (
      <Card className="glass-panel">
        <CardContent className="flex flex-col items-center justify-center h-64">
          <Video className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">{emptyMessage}</p>
          <p className="text-sm text-muted-foreground mt-1">{emptySubMessage}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {meetings.map((meeting) => (
        <MeetingCard
          key={meeting.id}
          meeting={meeting}
          onStopRecording={onStopRecording}
        />
      ))}
    </div>
  )
}

export default memo(function MeetingsPage() {
  const { meetings, isLoading, isSyncing, fetchMeetings, stopRecording, syncMeeting, syncAllActive } = useMeetings()
  const [activeTab, setActiveTab] = useState<'all' | 'project' | 'individual'>('all')
  const [isAutoRefreshing, setIsAutoRefreshing] = useState(true)
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date())
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [showIndividualModal, setShowIndividualModal] = useState(false)
  const [showScheduleModal, setShowScheduleModal] = useState(false)

  // Initial fetch
  useEffect(() => {
    fetchMeetings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Auto-refresh for pending/recording meetings (webhook fallback)
  useEffect(() => {
    if (!isAutoRefreshing) return

    // Only auto-sync meetings that are truly active (not stuck PROCESSING ones)
    const hasActiveMeetings = meetings.some(
      m => m.status === 'PENDING' || m.status === 'RECORDING' || m.status === 'COMPLETED'
    )

    if (hasActiveMeetings) {
      const interval = setInterval(async () => {
        const synced = await syncAllActive()
        setLastRefresh(new Date())
        if (synced > 0) {
          setSyncMessage(`Synced ${synced} meeting${synced > 1 ? 's' : ''} with Recall AI`)
          setTimeout(() => setSyncMessage(null), 3000)
        }
      }, 15000)

      return () => clearInterval(interval)
    }
  }, [meetings, isAutoRefreshing, syncAllActive])

  const handleManualRefresh = useCallback(async () => {
    await fetchMeetings()
    setLastRefresh(new Date())
  }, [fetchMeetings])

  const handleSyncAll = useCallback(async () => {
    const synced = await syncAllActive()
    setLastRefresh(new Date())
    if (synced > 0) {
      setSyncMessage(`Synced ${synced} meeting${synced > 1 ? 's' : ''} with Recall AI`)
    } else {
      setSyncMessage('No active meetings to sync')
    }
    setTimeout(() => setSyncMessage(null), 3000)
  }, [syncAllActive])

  // Filter meetings by type
  const projectMeetings = meetings.filter(m => m.meetingType === 'PROJECT' || (!m.meetingType && m.projectId))
  const individualMeetings = meetings.filter(m => m.meetingType === 'INDIVIDUAL' || (!m.meetingType && !m.projectId))
  
  const displayedMeetings = activeTab === 'project' 
    ? projectMeetings 
    : activeTab === 'individual' 
    ? individualMeetings 
    : meetings

  const activeMeetingsCount = meetings.filter(
    m => m.status === 'PENDING' || m.status === 'RECORDING' || m.status === 'COMPLETED' || m.status === 'PROCESSING'
  ).length

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2">Meetings</h1>
            <p className="text-muted-foreground">
              All your meeting recordings and insights
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Auto-refresh indicator */}
            {activeMeetingsCount > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${isAutoRefreshing ? 'bg-green-500/10 text-green-600' : 'bg-gray-500/10 text-gray-500'}`}>
                  {isAutoRefreshing ? (
                    <>
                      <Wifi className="w-3 h-3" />
                      <span>Live</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3" />
                      <span>Paused</span>
                    </>
                  )}
                </div>
                <span className="text-muted-foreground text-xs">
                  {activeMeetingsCount} active
                </span>
              </div>
            )}
            {/* Sync All button */}
            {activeMeetingsCount > 0 && (
              <Button
                variant="default"
                size="sm"
                onClick={handleSyncAll}
                disabled={isSyncing}
                className="flex items-center gap-2 bg-primary"
              >
                <Zap className={`w-4 h-4 ${isSyncing ? 'animate-pulse' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync All'}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleManualRefresh}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            {/* New Individual Meeting button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowIndividualModal(true)}
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Individual Meeting
            </Button>
            {/* Schedule Meeting button */}
            <Button
              variant="gradient"
              size="sm"
              onClick={() => setShowScheduleModal(true)}
              className="flex items-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              Schedule Meeting
            </Button>
          </div>
        </div>

        {/* Sync status message */}
        {syncMessage && (
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 text-sm">
            {syncMessage}
          </div>
        )}

        {/* Scheduled Meetings Section */}
        <ScheduledMeetingsList />

        {/* Meeting Type Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full">
          <TabsList className="glass-panel">
            <TabsTrigger value="all" className="flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" />
              All Meetings
              <span className="ml-1 text-xs text-muted-foreground">({meetings.length})</span>
            </TabsTrigger>
            <TabsTrigger value="project" className="flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5" />
              Project Meetings
              <span className="ml-1 text-xs text-muted-foreground">({projectMeetings.length})</span>
            </TabsTrigger>
            <TabsTrigger value="individual" className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              Individual Meetings
              <span className="ml-1 text-xs text-muted-foreground">({individualMeetings.length})</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-6">
            <MeetingsList
              meetings={displayedMeetings}
              isLoading={isLoading}
              onStopRecording={stopRecording}
              emptyMessage="No meetings recorded yet"
              emptySubMessage="Go to a project and add a meeting, or create an individual meeting"
            />
          </TabsContent>

          <TabsContent value="project" className="mt-6">
            <MeetingsList
              meetings={projectMeetings}
              isLoading={isLoading}
              onStopRecording={stopRecording}
              emptyMessage="No project meetings yet"
              emptySubMessage="Go to a project and add a meeting to get started"
            />
          </TabsContent>

          <TabsContent value="individual" className="mt-6">
            <div className="space-y-4">
              {individualMeetings.length === 0 && !isLoading && (
                <Card className="glass-panel">
                  <CardContent className="flex flex-col items-center justify-center h-64">
                    <User className="w-12 h-12 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No individual meetings yet</p>
                    <p className="text-sm text-muted-foreground mt-1 mb-4">
                      Record standalone meetings that aren&apos;t tied to any project
                    </p>
                    <Button
                      variant="gradient"
                      size="sm"
                      onClick={() => setShowIndividualModal(true)}
                      className="flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      New Individual Meeting
                    </Button>
                  </CardContent>
                </Card>
              )}
              {individualMeetings.length > 0 && (
                <MeetingsList
                  meetings={individualMeetings}
                  isLoading={isLoading}
                  onStopRecording={stopRecording}
                  emptyMessage="No individual meetings yet"
                  emptySubMessage="Create an individual meeting to get started"
                />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Individual Meeting Modal */}
      <AddIndividualMeetingModal
        open={showIndividualModal}
        onClose={() => setShowIndividualModal(false)}
      />

      {/* Schedule Meeting Modal */}
      <ScheduleMeetingModal
        open={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
      />
    </DashboardLayout>
  )
})
