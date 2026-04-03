"use client"

import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useProjects } from '@/hooks/useProjects'
import { Loader2, Mail, UserPlus, Users, UserMinus } from 'lucide-react'

interface ManageMembersModalProps {
  open: boolean
  onClose: () => void
  projectId: string
  projectName: string
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ManageMembersModal({ open, onClose, projectId, projectName }: ManageMembersModalProps) {
  const { members, isMembersLoading, fetchProjectMembers, addProjectMember, removeProjectMember } = useProjects()
  const [email, setEmail] = useState('')
  const [localError, setLocalError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)

  useEffect(() => {
    if (open && projectId) {
      fetchProjectMembers(projectId)
    }
  }, [open, projectId, fetchProjectMembers])

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => {
      if (a.role !== b.role) return a.role === 'OWNER' ? -1 : 1
      return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime()
    })
  }, [members])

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
      await addProjectMember(projectId, normalized)
      setSuccessMessage('Join request sent. Member will be added after they accept.')
      setEmail('')
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to add member')
    }
  }

  const handleRemove = async (memberUserId?: string) => {
    if (!memberUserId) return

    try {
      setLocalError('')
      setSuccessMessage('')
      setRemovingMemberId(memberUserId)
      await removeProjectMember(projectId, memberUserId)
      setSuccessMessage('Member removed successfully')
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Failed to remove member')
    } finally {
      setRemovingMemberId(null)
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
            Manage member access for {projectName}. Added members can receive project meeting summaries.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAdd} className="space-y-4 mt-2">
          <div className="flex gap-2">
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@gmail.com"
              type="email"
              className="glass-panel"
            />
            <Button type="submit" variant="gradient" disabled={isMembersLoading}>
              {isMembersLoading ? (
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

        <div className="mt-2 border border-border/60 rounded-lg overflow-hidden">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-4 py-2 text-xs font-medium text-muted-foreground bg-muted/30">
            <span>Email</span>
            <span>Role</span>
            <span>Added</span>
            <span className="text-right">Action</span>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-border/50">
            {isMembersLoading ? (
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
                        onClick={() => handleRemove(member.userId)}
                        disabled={!member.userId || isMembersLoading || removingMemberId === member.userId}
                      >
                        {removingMemberId === member.userId ? (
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
      </DialogContent>
    </Dialog>
  )
}
