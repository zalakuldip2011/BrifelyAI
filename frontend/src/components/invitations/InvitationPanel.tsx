import { useEffect, useState } from 'react';
import { useInvitations } from '@/hooks/useInvitations';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Bell, Check, Loader2, UserPlus2, X } from 'lucide-react';

export const InvitationPanel = () => {
  const { invitations, loading, fetchInvitations, acceptInvitation, rejectInvitation } = useInvitations();
  const [isOpen, setIsOpen] = useState(false);
  const [actionState, setActionState] = useState<{ id: string; type: 'accept' | 'reject' } | null>(null);

  useEffect(() => {
    fetchInvitations();
    // Poll every 30 seconds for new invitations
    const interval = setInterval(fetchInvitations, 30000);
    return () => clearInterval(interval);
  }, [fetchInvitations]);

  if (loading && invitations.length === 0) {
    return null;
  }

  const handleAccept = async (invitationId: string) => {
    try {
      setActionState({ id: invitationId, type: 'accept' });
      await acceptInvitation(invitationId);
    } catch (error) {
      // Error is handled in the store
    } finally {
      setActionState(null);
    }
  };

  const handleReject = async (invitationId: string) => {
    try {
      setActionState({ id: invitationId, type: 'reject' });
      await rejectInvitation(invitationId);
    } catch (error) {
      // Error is handled in the store
    } finally {
      setActionState(null);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg hover:bg-accent/10 transition-colors duration-150"
        aria-label="Project invitations"
      >
        <Bell className="w-5 h-5 text-foreground/70" />
        {invitations.length > 0 && (
          <span className="absolute top-1 right-1 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-semibold leading-none text-white transform translate-x-1/2 -translate-y-1/2 bg-destructive rounded-full">
            {invitations.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-1.5rem)] glass-panel rounded-2xl border border-border/60 shadow-xl z-50 max-h-[420px] overflow-y-auto"
          >
            <div className="px-4 py-3 border-b border-border/50">
              <p className="text-sm font-semibold">Project Invitations</p>
              <p className="text-xs text-muted-foreground">Review pending requests to join teams</p>
            </div>

            {invitations.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">
                <div className="w-10 h-10 mx-auto rounded-full bg-muted/60 flex items-center justify-center mb-2">
                  <UserPlus2 className="w-5 h-5" />
                </div>
                <p className="text-sm">No pending invitations</p>
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex flex-col gap-2">
                      <div>
                        <p className="font-semibold text-foreground">
                          {invitation.sender?.name || 'Someone'} invited you to a project
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Project: {invitation.project?.name || 'Unknown project'}
                        </p>
                      </div>

                      {invitation.project?.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {invitation.project.description}
                        </p>
                      )}

                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={() => handleAccept(invitation.id)}
                          className="flex-1"
                          variant="gradient"
                          size="sm"
                          disabled={!!actionState}
                        >
                          {actionState?.id === invitation.id && actionState.type === 'accept' ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                              Accepting
                            </>
                          ) : (
                            <>
                              <Check className="w-4 h-4 mr-1.5" />
                              Accept
                            </>
                          )}
                        </Button>
                        <Button
                          onClick={() => handleReject(invitation.id)}
                          className="flex-1"
                          variant="outline"
                          size="sm"
                          disabled={!!actionState}
                        >
                          {actionState?.id === invitation.id && actionState.type === 'reject' ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                              Declining
                            </>
                          ) : (
                            <>
                              <X className="w-4 h-4 mr-1.5" />
                              Decline
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};
