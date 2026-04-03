import { create } from 'zustand';
import { invitationsApi } from '@/lib/api';

interface Invitation {
  id: string;
  projectId: string;
  senderId: string;
  project: {
    id: string;
    name: string;
    description?: string;
  };
  sender: {
    id: string;
    name: string;
    email: string;
  };
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface InvitationState {
  invitations: Invitation[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchInvitations: () => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  acceptInvitation: (invitationId: string) => Promise<void>;
  rejectInvitation: (invitationId: string) => Promise<void>;
  createInvitation: (projectId: string, receiverId: string) => Promise<void>;
  clearError: () => void;
}

export const useInvitations = create<InvitationState>((set, get) => ({
  invitations: [],
  unreadCount: 0,
  loading: false,
  error: null,

  fetchInvitations: async () => {
    try {
      set({ loading: true, error: null });
      const response = await invitationsApi.getInvitations('PENDING');
      set({ invitations: response.data || [] });
    } catch (error: any) {
      set({ error: error.message || 'Failed to fetch invitations' });
    } finally {
      set({ loading: false });
    }
  },

  fetchUnreadCount: async () => {
    try {
      // This would require a notification endpoint
      // For now, we'll just check invitation count
      const response = await invitationsApi.getInvitations('PENDING');
      set({ unreadCount: response.data?.length || 0 });
    } catch (error) {
      // Silently fail for count
    }
  },

  acceptInvitation: async (invitationId: string) => {
    try {
      set({ loading: true, error: null });
      await invitationsApi.acceptInvitation(invitationId);
      // Remove from list
      const invitations = get().invitations.filter((i) => i.id !== invitationId);
      set({ invitations });
    } catch (error: any) {
      set({ error: error.message || 'Failed to accept invitation' });
      throw error;
    } finally {
      set({ loading: false });
    }
  },

  rejectInvitation: async (invitationId: string) => {
    try {
      set({ loading: true, error: null });
      await invitationsApi.rejectInvitation(invitationId);
      // Remove from list
      const invitations = get().invitations.filter((i) => i.id !== invitationId);
      set({ invitations });
    } catch (error: any) {
      set({ error: error.message || 'Failed to reject invitation' });
      throw error;
    } finally {
      set({ loading: false });
    }
  },

  createInvitation: async (projectId: string, receiverId: string) => {
    try {
      set({ loading: true, error: null });
      await invitationsApi.createInvitation(projectId, receiverId);
      // Success handled in component
    } catch (error: any) {
      set({ error: error.message || 'Failed to create invitation' });
      throw error;
    } finally {
      set({ loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
