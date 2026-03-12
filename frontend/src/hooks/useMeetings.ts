"use client"

import { create } from 'zustand'
import { Meeting } from '@/types'
import { meetingsApi } from '@/lib/api'

interface MeetingsStore {
  meetings: Meeting[]
  scheduledMeetings: Meeting[]
  currentMeeting: Meeting | null
  isLoading: boolean
  isSyncing: boolean
  isFetchingTranscript: boolean
  error: string | null
  fetchMeetings: (projectId?: string, meetingType?: 'PROJECT' | 'INDIVIDUAL') => Promise<void>
  fetchMeeting: (id: string) => Promise<void>
  createBot: (data: { meetingUrl: string; projectId: string; title?: string }) => Promise<Meeting>
  createIndividualBot: (data: { meetingUrl: string; title?: string }) => Promise<Meeting>
  scheduleMeeting: (data: { title?: string; meetingUrl: string; scheduledTime: string; projectId?: string }) => Promise<Meeting>
  fetchScheduledMeetings: () => Promise<void>
  cancelScheduledMeeting: (id: string) => Promise<void>
  updateMeeting: (id: string, data: { title?: string }) => Promise<void>
  deleteMeeting: (id: string) => Promise<void>
  stopRecording: (id: string) => Promise<void>
  syncMeeting: (id: string) => Promise<{ recallStatus: string; message: string }>
  syncAllActive: () => Promise<number>
  processMeeting: (id: string) => Promise<void>
  fetchTranscript: (id: string) => Promise<{ transcriptFetched: boolean; message: string }>
  clearError: () => void
}

export const useMeetings = create<MeetingsStore>((set, get) => ({
  meetings: [],
  scheduledMeetings: [],
  currentMeeting: null,
  isLoading: false,
  isSyncing: false,
  isFetchingTranscript: false,
  error: null,

  fetchMeetings: async (projectId?: string, meetingType?: 'PROJECT' | 'INDIVIDUAL') => {
    set({ isLoading: true, error: null })
    try {
      const response = await meetingsApi.getAll(projectId, meetingType)
      set({ meetings: response.data, isLoading: false })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch meetings',
        isLoading: false 
      })
    }
  },

  fetchMeeting: async (id: string) => {
    set({ isLoading: true, error: null })
    try {
      const response = await meetingsApi.getById(id)
      set({ currentMeeting: response.data, isLoading: false })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch meeting',
        isLoading: false 
      })
    }
  },

  createBot: async (data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await meetingsApi.createBot(data)
      const meetings = get().meetings
      set({ 
        meetings: [response.data.meeting, ...meetings],
        isLoading: false 
      })
      return response.data.meeting
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to create meeting',
        isLoading: false 
      })
      throw error
    }
  },

  createIndividualBot: async (data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await meetingsApi.createIndividualBot(data)
      const meetings = get().meetings
      set({ 
        meetings: [response.data.meeting, ...meetings],
        isLoading: false 
      })
      return response.data.meeting
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to create individual meeting',
        isLoading: false 
      })
      throw error
    }
  },

  updateMeeting: async (id, data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await meetingsApi.update(id, data)
      const meetings = get().meetings.map(m => 
        m.id === id ? response.data : m
      )
      set({ 
        meetings,
        currentMeeting: response.data,
        isLoading: false 
      })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to update meeting',
        isLoading: false 
      })
      throw error
    }
  },

  deleteMeeting: async (id) => {
    set({ isLoading: true, error: null })
    try {
      await meetingsApi.delete(id)
      const meetings = get().meetings.filter(m => m.id !== id)
      set({ 
        meetings,
        currentMeeting: null,
        isLoading: false 
      })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to delete meeting',
        isLoading: false 
      })
      throw error
    }
  },

  stopRecording: async (id) => {
    try {
      await meetingsApi.stopRecording(id)
      // Refresh meeting status
      const response = await meetingsApi.getById(id)
      const meetings = get().meetings.map(m => 
        m.id === id ? response.data : m
      )
      set({ meetings })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to stop recording',
      })
      throw error
    }
  },

  syncMeeting: async (id) => {
    set({ isSyncing: true, error: null })
    try {
      const response = await meetingsApi.sync(id)
      const meetings = get().meetings.map(m => 
        m.id === id ? response.data.meeting : m
      )
      set({ 
        meetings,
        currentMeeting: response.data.meeting,
        isSyncing: false 
      })
      return { recallStatus: response.data.recallStatus, message: response.data.message }
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to sync meeting',
        isSyncing: false 
      })
      throw error
    }
  },

  syncAllActive: async () => {
    const meetings = get().meetings
    const activeMeetings = meetings.filter(
      m => m.status === 'PENDING' || m.status === 'RECORDING' || m.status === 'COMPLETED'
    )
    
    if (activeMeetings.length === 0) return 0

    set({ isSyncing: true, error: null })
    
    let syncedCount = 0
    const updatedMeetings = [...meetings]
    
    // Sync each active meeting sequentially to avoid rate limiting
    for (const meeting of activeMeetings) {
      try {
        const response = await meetingsApi.sync(meeting.id)
        const idx = updatedMeetings.findIndex(m => m.id === meeting.id)
        if (idx !== -1) {
          updatedMeetings[idx] = response.data.meeting
        }
        syncedCount++
      } catch (error) {
        console.error(`Failed to sync meeting ${meeting.id}:`, error)
      }
    }
    
    set({ meetings: updatedMeetings, isSyncing: false })
    return syncedCount
  },

  processMeeting: async (id) => {
    set({ isLoading: true, error: null })
    try {
      await meetingsApi.process(id)
      // Refresh meeting to get updated status
      const response = await meetingsApi.getById(id)
      const meetings = get().meetings.map(m => 
        m.id === id ? response.data : m
      )
      set({ 
        meetings,
        currentMeeting: response.data,
        isLoading: false 
      })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to process meeting',
        isLoading: false 
      })
      throw error
    }
  },

  fetchTranscript: async (id) => {
    set({ isFetchingTranscript: true, error: null })
    try {
      const response = await meetingsApi.fetchTranscript(id)
      const meetings = get().meetings.map(m => 
        m.id === id ? response.data.meeting : m
      )
      set({ 
        meetings,
        currentMeeting: response.data.meeting,
        isFetchingTranscript: false 
      })
      return { transcriptFetched: response.data.transcriptFetched, message: response.data.message }
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch transcript',
        isFetchingTranscript: false 
      })
      throw error
    }
  },

  clearError: () => set({ error: null }),

  scheduleMeeting: async (data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await meetingsApi.schedule(data)
      const scheduledMeetings = [response.data, ...get().scheduledMeetings]
      set({ scheduledMeetings, isLoading: false })
      return response.data
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to schedule meeting',
        isLoading: false,
      })
      throw error
    }
  },

  fetchScheduledMeetings: async () => {
    try {
      const response = await meetingsApi.getScheduled()
      set({ scheduledMeetings: response.data })
    } catch (error) {
      console.error('Failed to fetch scheduled meetings:', error)
    }
  },

  cancelScheduledMeeting: async (id) => {
    set({ isLoading: true, error: null })
    try {
      await meetingsApi.cancelScheduled(id)
      const scheduledMeetings = get().scheduledMeetings.filter(m => m.id !== id)
      set({ scheduledMeetings, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to cancel meeting',
        isLoading: false,
      })
      throw error
    }
  },
}))
