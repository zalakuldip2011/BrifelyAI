"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { invitationsApi, projectsApi } from '@/lib/api'
import type { ProjectInvitation, ProjectMember } from '@/types'
import { Loader2, Mail, UserPlus, Users, UserMinus, Clock4, XCircle } from 'lucide-react'

interface ManageMembersModalProps {
  open: boolean
  onClose: () => void
  projectId: string
  projectName: string
  isOwner: boolean
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MEMBER_ACTION_TIMEOUT_MS = 10000

const withTimeout = async <T,>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(message)), timeoutMs)
    }),
  ])
}

export function ManageMembersModal({ open, onClose, projectId, projectName, isOwner }: ManageMembersModalProps) {
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [pendingInvitations, setPendingInvitations] = useState<ProjectInvitation[]>([])

  const [isInitialLoading, setIsInitialLoading] = useState(false)
  const [isAddingMember, setIsAddingMember] = useState(false)
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)
  const [cancellingInviteId, setCancellingInviteId] = useState<string | null>(null)
  const [memberToRemove, setMemberToRemove] = useState<ProjectMember | null>(null)

  const [email, setEmail] = useState('')
  const [localError, setLocalError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      if (a.role !== b.role) return a.role === 'OWNER' ? -1 : 1
      return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime()
    })
  }, [members])

  const loadTeamData = useCallback(async () => {
    if (!projectId || !isOwner) return

    setIsInitialLoading(true)
    setLocalError('')

    try {
      const [membersResponse, sentInvitesResponse] = await Promise.all([
        withTimeout(
          projectsApi.getMembers(projectId),
          MEMBER_ACTION_TIMEOUT_MS,
          'Loading members timed out. Please try again.'
        ),
        withTimeout(
          invitationsApi.getSentInvitations(projectId),
          MEMBER_ACTION_TIMEOUT_MS,
          'Loading invitations timed out. Please try again.'
        ),
      ])

      setMembers(membersResponse.data || [])
      setPendingInvitations((sentInvitesResponse.data || []).filter((invite) => invite.status === 'PENDING'))
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to load team data')
    } finally {
      setIsInitialLoading(false)
    }
  }, [projectId, isOwner])

  useEffect(() => {
    if (!open) {
      setLocalError('')
      setSuccessMessage('')
      setEmail('')
      setRemovingMemberId(null)
      setCancellingInviteId(null)
      setMemberToRemove(null)
      return
    }

    if (!projectId || !isOwner) return
    void loadTeamData()
  }, [open, projectId, isOwner, loadTeamData])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError('')
    setSuccessMessage('')

    const normalized = email.trim().toLowerCase()

    if (!normalized) {
      setLocalError('Please enter an email address')
      return
    }

    if (!emailRegex.test(normalized)) {
      setLocalError('Please enter a valid email address')
      return
    }

    try {
      setIsAddingMember(true)
      await withTimeout(
        projectsApi.addMember(projectId, normalized),
        MEMBER_ACTION_TIMEOUT_MS,
        'Add member request timed out. Please try again.'
      )
      setSuccessMessage('Join request sent. Member will be added after they accept.')
      setEmail('')
      await loadTeamData()
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to add member')
    } finally {
      setIsAddingMember(false)
    }
  }

  const executeRemoveMember = async (member: ProjectMember) => {
    try {
      setLocalError('')
      setSuccessMessage('')
      setRemovingMemberId(member.id)

      if (member.userId) {
        await withTimeout(
          projectsApi.removeMember(projectId, member.userId),
          MEMBER_ACTION_TIMEOUT_MS,
          'Remove request timed out. Please try again.'
        )
      } else {
        await withTimeout(
          projectsApi.removeMemberById(projectId, member.id),
          MEMBER_ACTION_TIMEOUT_MS,
          'Remove request timed out. Please try again.'
        )
      }

      setMembers((prev) => prev.filter((m) => m.id !== member.id))
      setSuccessMessage('Member removed successfully')
      setMemberToRemove(null)
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to remove member')
    } finally {
      setRemovingMemberId(null)
    }
  }

  const handleRemoveClick = (member: ProjectMember) => {
    setLocalError('')
    setSuccessMessage('')
    setMemberToRemove(member)
  }

  const handleCancelInvite = async (invitationId: string) => {
    try {
      setLocalError('')
      setSuccessMessage('')
      setCancellingInviteId(invitationId)

      await withTimeout(
        invitationsApi.cancelInvitation(invitationId),
        MEMBER_ACTION_TIMEOUT_MS,
        'Cancel invitation request timed out. Please try again.'
      )

      setPendingInvitations((prev) => prev.filter((invite) => invite.id !== invitationId))
      setSuccessMessage('Invitation cancelled successfully')
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to cancel invitation')
    } finally {
      setCancellingInviteId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[640px] glass-panel border-white/10">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Team Members
          </DialogTitle>
          <DialogDescription>
            {isOwner
              ? `Manage member access for ${projectName}. Added members can receive project meeting summaries.`
              : `Team access for ${projectName} is managed by the project owner.`}
          </DialogDescription>
        </DialogHeader>

        {!isOwner ? (
          <div className="mt-2 rounded-lg border border-border/60 p-4 text-sm text-muted-foreground">
            Only the project owner can add or remove members.
          </div>
        ) : (
          <>
            <form onSubmit={handleAdd} className="space-y-4 mt-2">
              <div className="flex gap-2">
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@gmail.com"
                  type="email"
                  className="glass-panel"
                />
                <Button type="submit" variant="gradient" disabled={isAddingMember || isInitialLoading}>
                  {isAddingMember ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4 mr-2" />
                      Add
                    </>
                  )}
                </Button>
              </div>

              {localError && (
                <p className="text-sm text-destructive">{localError}</p>
              )}

              {successMessage && (
                <p className="text-sm text-[#6a9e8a]">{successMessage}</p>
              )}
            </form>

            {memberToRemove && (
              <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <p className="text-sm font-medium">Remove team member?</p>
                <p className="text-sm text-muted-foreground mt-1">
                  This will remove <span className="font-medium text-foreground">{memberToRemove.email}</span> from this project.
                </p>
                <div className="flex items-center justify-end gap-2 mt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMemberToRemove(null)}
                    disabled={removingMemberId === memberToRemove.id}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => executeRemoveMember(memberToRemove)}
                    disabled={removingMemberId === memberToRemove.id}
                  >
                    {removingMemberId === memberToRemove.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Yes, Remove'
                    )}
                  </Button>
                </div>
              </div>
            )}

            <div className="mt-2 border border-border/60 rounded-lg overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-4 py-2 text-xs font-medium text-muted-foreground bg-muted/30">
                <span>Email</span>
                <span>Role</span>
                <span>Added</span>
                <span className="text-right">Action</span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-border/50">
                {isInitialLoading ? (
                  <div className="p-4 flex items-center justify-center text-muted-foreground">
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Loading members...
                  </div>
                ) : sortedMembers.length === 0 ? (
                  <div className="p-4 text-sm text-muted-foreground text-center">
                    No members added yet
                  </div>
                ) : (
                  sortedMembers.map((member) => (
                    <div key={member.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-4 py-3 items-center text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="truncate">{member.email}</span>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${member.role === 'OWNER' ? 'bg-[#8aacb9]/20 text-[#53707f]' : 'bg-muted text-muted-foreground'}`}>
                        {member.role}
                      </span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(member.addedAt).toLocaleDateString()}
                      </span>
                      <div className="flex justify-end">
                        {member.role === 'OWNER' ? (
                          <span className="text-xs text-muted-foreground">-</span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => handleRemoveClick(member)}
                            disabled={isInitialLoading || removingMemberId === member.id}
                          >
                            {removingMemberId === member.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <UserMinus className="w-4 h-4 mr-1" />
                                Remove
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-4 border border-border/60 rounded-lg overflow-hidden">
              <div className="px-4 py-2 text-xs font-medium text-muted-foreground bg-muted/30 flex items-center gap-2">
                <Clock4 className="w-4 h-4" />
                Pending Invitations
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-border/50">
                {isInitialLoading ? (
                  <div className="p-4 flex items-center justify-center text-muted-foreground text-sm">
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Loading invitations...
                  </div>
                ) : pendingInvitations.length === 0 ? (
                  <div className="p-4 text-sm text-muted-foreground text-center">
                    No pending invitations
                  </div>
                ) : (
                  pendingInvitations.map((invite) => (
                    <div key={invite.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{invite.receiver?.email || 'Unknown user'}</p>
                        <p className="text-xs text-muted-foreground">
                          Sent {new Date(invite.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleCancelInvite(invite.id)}
                        disabled={cancellingInviteId === invite.id || isInitialLoading}
                      >
                        {cancellingInviteId === invite.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 mr-1" />
                            Cancel
                          </>
                        )}
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
