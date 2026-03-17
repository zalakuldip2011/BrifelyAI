"use client"

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useProjects } from '@/hooks/useProjects'
import { useMeetings } from '@/hooks/useMeetings'
import { AddMeetingModal } from '@/components/meetings/AddMeetingModal'
import { MeetingCard } from '@/components/meetings/MeetingCard'
import { AskAssistant } from '@/components/projects/AskAssistant'
import { ManageMembersModal } from '@/components/projects/ManageMembersModal'
import { motion } from 'framer-motion'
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

export default function ProjectDetailPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string
  const { currentProject, currentStats, isLoading, fetchProject, fetchProjectStats, deleteProject } = useProjects()
  const { meetings, fetchMeetings, stopRecording } = useMeetings()
  const [isDeleting, setIsDeleting] = useState(false)
  const [showAddMeeting, setShowAddMeeting] = useState(false)
  const [showMembersModal, setShowMembersModal] = useState(false)

  useEffect(() => {
    if (projectId) {
      fetchProject(projectId)
      fetchProjectStats(projectId)
      fetchMeetings(projectId)
    }
  }, [projectId, fetchProject, fetchProjectStats, fetchMeetings])

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this project? All meetings and data will be lost.')) {
      return
    }

    setIsDeleting(true)
    try {
      await deleteProject(projectId)
      router.push('/projects')
    } catch (error) {
      console.error('Failed to delete project:', error)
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
            <Button variant="outline" onClick={() => setShowMembersModal(true)}>
              <Users className="w-4 h-4 mr-2" />
              Team
            </Button>
            <Button variant="outline" size="icon" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 text-destructive" />
              )}
            </Button>
            <Button variant="gradient" onClick={() => setShowAddMeeting(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Meeting
            </Button>
          </div>
        </div>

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

        <ManageMembersModal
          open={showMembersModal}
          onClose={() => setShowMembersModal(false)}
          projectId={projectId}
          projectName={currentProject.name}
        />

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
            <TabsTrigger value="knowledge">Knowledge Base</TabsTrigger>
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
                      Knowledge base builds as you add meetings
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="meetings">
            {meetings.length > 0 ? (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <Button variant="gradient" size="sm" onClick={() => setShowAddMeeting(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Meeting
                  </Button>
                </div>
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
            <Card className="glass-panel">
              <CardContent className="flex items-center justify-center h-40 py-6">
                <div className="text-center">
                  <CheckSquare className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground">No action items yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Action items will appear after processing meetings
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="decisions">
            <Card className="glass-panel">
              <CardContent className="flex items-center justify-center h-40 py-6">
                <div className="text-center">
                  <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground">No decisions recorded yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Decisions will be extracted from meeting transcripts
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="knowledge">
            <div className="grid gap-6">
              <AskAssistant projectId={projectId} />

              <Card className="glass-panel">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="w-5 h-5" />
                    Project Knowledge Base
                  </CardTitle>
                  <CardDescription>
                    Searchable archive of all meetings, decisions, and actions
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {meetings.length > 0 ? (
                    <div className="space-y-4">
                      <div className="grid gap-3">
                        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                          <div>
                            <p className="text-sm font-medium">Total Meetings</p>
                            <p className="text-2xl font-bold">{currentStats?.totalMeetings || 0}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                          <div>
                            <p className="text-sm font-medium">Action Items</p>
                            <p className="text-2xl font-bold">{currentStats?.actions.total || 0}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                          <div>
                            <p className="text-sm font-medium">Decisions Recorded</p>
                            <p className="text-2xl font-bold">{currentStats?.totalDecisions || 0}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-40 text-center">
                      <Brain className="w-10 h-10 text-muted-foreground mb-2" />
                      <p className="text-muted-foreground">Knowledge base is empty</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Add meetings to build your project's knowledge base
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
