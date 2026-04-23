"use client"

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useProjects } from '@/hooks/useProjects'
import { useMeetings } from '@/hooks/useMeetings'
import { AddMeetingModal } from '@/components/meetings/AddMeetingModal'
import { ScheduleMeetingModal } from '@/components/meetings/ScheduleMeetingModal'
import { MeetingCard } from '@/components/meetings/MeetingCard'
import { ManageMembersModal } from '@/components/projects/ManageMembersModal'
import { motion } from 'framer-motion'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import {
  ArrowLeft,
  Video,
  CheckSquare,
  FileText,
  Brain,
  Plus,
  Calendar,
  Loader2,
  Users,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import type { Action, Decision } from '@/types'

export default function ProjectDetailPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string
  const { currentProject, currentStats, isLoading, fetchProject, fetchProjectStats, deleteProject } = useProjects()
  const { meetings, fetchMeetings, stopRecording } = useMeetings()
  const { user } = useAuth()
  const [isDeleting, setIsDeleting] = useState(false)
  const [showAddMeeting, setShowAddMeeting] = useState(false)
  const [showScheduleMeeting, setShowScheduleMeeting] = useState(false)
  const [showMembersModal, setShowMembersModal] = useState(false)
  const [projectActions, setProjectActions] = useState<Action[]>([])
  const [projectDecisions, setProjectDecisions] = useState<Decision[]>([])
  const [isLoadingProjectItems, setIsLoadingProjectItems] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  useEffect(() => {
    if (projectId) {
      fetchProject(projectId)
      fetchProjectStats(projectId)
      fetchMeetings(projectId)
    }
  }, [projectId, fetchProject, fetchProjectStats, fetchMeetings])

  useEffect(() => {
    if (!projectId) return

    const loadProjectItems = async () => {
      setIsLoadingProjectItems(true)
      try {
        const [actionsResponse, decisionsResponse] = await Promise.all([
          api.get<Action[]>(`/actions?projectId=${projectId}`),
          api.get<Decision[]>(`/decisions?projectId=${projectId}`),
        ])

        setProjectActions(actionsResponse.data)
        setProjectDecisions(decisionsResponse.data)
      } catch (error) {
        console.error('Failed to load project actions/decisions:', error)
      } finally {
        setIsLoadingProjectItems(false)
      }
    }

    void loadProjectItems()
  }, [projectId])

  const handleDelete = async () => {
    if (!isOwner) {
      return
    }

    setIsDeleting(true)
    setDeleteError(null)
    try {
      await Promise.race([
        deleteProject(projectId),
        new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Delete request timed out. Please try again.')), 15000)
        }),
      ])
      setShowDeleteDialog(false)
      router.push('/projects')
    } catch (error) {
      console.error('Failed to delete project:', error)
      setDeleteError(error instanceof Error ? error.message : 'Failed to delete project')
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading || !currentProject) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    )
  }

  const isOwner = currentProject.userId === user?.id

  const stats = [
    { 
      title: 'Meetings', 
      value: currentStats?.totalMeetings || 0, 
      icon: Video, 
      color: 'from-[#8aacb9] to-[#b1c8d2]' 
    },
    { 
      title: 'Actions', 
      value: currentStats?.actions.total || 0, 
      icon: CheckSquare, 
      color: 'from-[#97b7c4] to-[#bed6e1]' 
    },
    { 
      title: 'Completed', 
      value: currentStats?.actions.completed || 0, 
      icon: CheckSquare, 
      color: 'from-[#b1c8d2] to-[#d2e3eb]' 
    },
    { 
      title: 'Decisions', 
      value: currentStats?.totalDecisions || 0, 
      icon: FileText, 
      color: 'from-[#a3c0cc] to-[#d2e3eb]' 
    },
  ]

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <Link 
              href="/projects" 
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Projects
            </Link>
            <h1 className="text-4xl font-bold mb-2">{currentProject.name}</h1>
            {currentProject.description && (
              <p className="text-muted-foreground max-w-2xl">{currentProject.description}</p>
            )}
            <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span>Created {new Date(currentProject.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isOwner && (
              <Button variant="outline" onClick={() => setShowMembersModal(true)}>
                <Users className="w-4 h-4 mr-2" />
                Team
              </Button>
            )}
            {isOwner && (
              <Button variant="outline" size="icon" onClick={() => setShowDeleteDialog(true)} disabled={isDeleting}>
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4 text-destructive" />
                )}
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowScheduleMeeting(true)}>
              <Calendar className="w-4 h-4 mr-2" />
              Schedule Meeting
            </Button>
            <Button variant="gradient" onClick={() => setShowAddMeeting(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Meeting
            </Button>
          </div>
        </div>

        {deleteError && (
          <p className="text-sm text-destructive">{deleteError}</p>
        )}

        {/* Add Meeting Modal */}
        <AddMeetingModal
          open={showAddMeeting}
          onClose={() => {
            setShowAddMeeting(false)
            fetchMeetings(projectId)
          }}
          projectId={projectId}
          projectName={currentProject.name}
        />

        <ScheduleMeetingModal
          open={showScheduleMeeting}
          onClose={() => {
            setShowScheduleMeeting(false)
            fetchMeetings(projectId)
          }}
          defaultProjectId={projectId}
          lockProject
        />

        <ManageMembersModal
          open={showMembersModal}
          onClose={() => setShowMembersModal(false)}
          projectId={projectId}
          projectName={currentProject.name}
          isOwner={isOwner}
        />

        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent className="sm:max-w-[460px]">
            <DialogHeader>
              <DialogTitle>Delete Project</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this project? All meetings and related data will be permanently removed.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Delete Project'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, i) => {
            const Icon = stat.icon
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
              >
                <Card className="glass-panel">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{stat.title}</p>
                        <p className="text-3xl font-bold">{stat.value}</p>
                      </div>
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
                        <Icon className="w-5 h-5 text-[#1e3747]" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="glass-panel">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="meetings">Meetings</TabsTrigger>
            <TabsTrigger value="actions">Actions</TabsTrigger>
            <TabsTrigger value="decisions">Decisions</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-primary" />
                    Recent Meetings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {meetings.length > 0 ? (
                    <div className="space-y-3">
                      {meetings.slice(0, 5).map((meeting) => (
                        <Link 
                          key={meeting.id} 
                          href={`/meetings/${meeting.id}`}
                          className="block p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                        >
                          <p className="font-medium">{meeting.title}</p>
                          <div className="flex items-center justify-between mt-1">
                            <p className="text-sm text-muted-foreground">
                              {new Date(meeting.createdAt).toLocaleDateString()}
                            </p>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              meeting.status === 'PROCESSED' ? 'bg-[#6a9e8a]/10 text-[#6a9e8a]' :
                              meeting.status === 'COMPLETED' ? 'bg-[#6a9e8a]/10 text-[#6a9e8a]' :
                              meeting.status === 'RECORDING' ? 'bg-[#c97070]/10 text-[#c97070]' :
                              'bg-[#b1c8d2]/15 text-[#8aacb9]'
                            }`}>
                              {meeting.status === 'COMPLETED' ? 'Completed' : meeting.status}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-40 text-center">
                      <Video className="w-8 h-8 text-muted-foreground mb-2" />
                      <p className="text-muted-foreground">No meetings yet</p>
                      <Button variant="link" size="sm" className="mt-2" onClick={() => setShowAddMeeting(true)}>
                        Add your first meeting
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="w-5 h-5 text-accent" />
                    Project Memory
                  </CardTitle>
                  <CardDescription>
                    AI-powered insights from all your meetings
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-3">
                      <Brain className="w-6 h-6 text-primary" />
                    </div>
                    <p className="text-muted-foreground">
                      Insights build as you add meetings
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="meetings">
            {meetings.length > 0 ? (
              <div className="space-y-4">
                {meetings.map((meeting) => (
                  <MeetingCard 
                    key={meeting.id} 
                    meeting={meeting} 
                    onStopRecording={stopRecording}
                  />
                ))}
              </div>
            ) : (
              <Card className="glass-panel">
                <CardContent className="flex items-center justify-center h-40 py-6">
                  <div className="text-center">
                    <Video className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="text-muted-foreground">No meetings recorded yet</p>
                    <Button variant="gradient" size="sm" className="mt-4" onClick={() => setShowAddMeeting(true)}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Meeting
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="actions">
            {isLoadingProjectItems ? (
              <Card className="glass-panel">
                <CardContent className="flex items-center justify-center h-40 py-6">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </CardContent>
              </Card>
            ) : projectActions.length > 0 ? (
              <div className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  {projectActions.map((action) => {
                    return (
                      <Card key={action.id} className="glass-panel">
                        <CardContent className="pt-6 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              {action.meeting ? (
                                <Link href={`/meetings/${action.meeting.id}`} className="text-sm text-muted-foreground hover:text-foreground">
                                  {action.meeting.title}
                                </Link>
                              ) : (
                                <p className="text-sm text-muted-foreground">Meeting</p>
                              )}
                              <h3 className="text-lg font-semibold mt-1">{action.title}</h3>
                            </div>
                            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#bed6e1]/20 text-[#6a9e8a]">
                              {action.status}
                            </span>
                          </div>
                          <div className="grid gap-2 text-sm text-muted-foreground">
                            {action.description ? (
                              <p className="text-foreground/80 leading-6">{action.description}</p>
                            ) : null}
                            <p><span className="font-medium text-foreground">Assigned to:</span> {action.assignedTo || 'Unassigned'}</p>
                            <p><span className="font-medium text-foreground">Due:</span> {action.dueDate ? new Date(action.dueDate).toLocaleDateString() : 'No deadline'}</p>
                            {action.project && (
                              <p><span className="font-medium text-foreground">Project:</span> {action.project.name}</p>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </div>
            ) : (
              <Card className="glass-panel">
                <CardContent className="flex items-center justify-center h-40 py-6">
                  <div className="text-center">
                    <CheckSquare className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="text-muted-foreground">No action items yet</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Action items from this project&apos;s meetings will appear here
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="decisions">
            {isLoadingProjectItems ? (
              <Card className="glass-panel">
                <CardContent className="flex items-center justify-center h-40 py-6">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </CardContent>
              </Card>
            ) : projectDecisions.length > 0 ? (
              <div className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  {projectDecisions.map((decision) => {
                    return (
                      <Card key={decision.id} className="glass-panel">
                        <CardContent className="pt-6 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              {decision.meeting ? (
                                <Link href={`/meetings/${decision.meeting.id}`} className="text-sm text-muted-foreground hover:text-foreground">
                                  {decision.meeting.title}
                                </Link>
                              ) : (
                                <p className="text-sm text-muted-foreground">Meeting</p>
                              )}
                              <h3 className="text-lg font-semibold mt-1">{decision.title}</h3>
                            </div>
                            <FileText className="w-5 h-5 text-muted-foreground shrink-0 mt-1" />
                          </div>
                          {decision.description && (
                            <p className="text-sm text-muted-foreground leading-6">{decision.description}</p>
                          )}
                          {decision.project && (
                            <p className="text-sm text-muted-foreground">
                              <span className="font-medium text-foreground">Project:</span> {decision.project.name}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </div>
            ) : (
              <Card className="glass-panel">
                <CardContent className="flex items-center justify-center h-40 py-6">
                  <div className="text-center">
                    <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="text-muted-foreground">No decisions recorded yet</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Decisions from this project&apos;s meetings will appear here
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

        </Tabs>
      </div>
    </DashboardLayout>
  )
}
