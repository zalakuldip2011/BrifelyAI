import { Project, ProjectStats, Meeting, ProjectMember, ProjectJoinRequest, ProjectInvitation } from '@/types'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  statusCode: number
}

class ApiClient {
  private baseUrl: string

  constructor() {
    this.baseUrl = API_URL
  }

  private getToken(): string | null {
    if (typeof window === 'undefined') return null
    try {
      const stored = localStorage.getItem('brieflyai-auth')
      if (!stored) return null
      const parsed = JSON.parse(stored)
      return parsed?.state?.token || null
    } catch {
      return null
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const token = this.getToken()

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    }

    if (token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
    })

    const contentType = response.headers.get('content-type') || ''
    const isJson = contentType.includes('application/json')

    let data: any

    if (isJson) {
      data = await response.json()
    } else {
      const rawText = await response.text()

      if (!response.ok) {
        const looksLikeHtml = rawText.trimStart().startsWith('<!DOCTYPE') || rawText.trimStart().startsWith('<html')
        if (looksLikeHtml) {
          throw new Error('Server returned HTML instead of JSON. Please restart backend and try again.')
        }

        throw new Error(rawText || 'API request failed')
      }

      throw new Error('Server returned unexpected non-JSON response.')
    }

    if (!response.ok) {
      throw new Error(data.message || 'API request failed')
    }

    return data
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' })
  }

  async post<T>(endpoint: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async put<T>(endpoint: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  async patch<T>(endpoint: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }
}

export const api = new ApiClient()

// Auth API
export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post<{ email: string; otpSent: boolean; expiresInSeconds: number }>('/auth/register', data),

  verifyRegisterOtp: (data: { email: string; otp: string }) =>
    api.post<{ user: { id: string; name: string; email: string; avatar?: string }; token: string }>(
      '/auth/register/verify',
      data
    ),
  
  login: (data: { email: string; password: string }) =>
    api.post<{ user: { id: string; name: string; email: string; avatar?: string }; token: string }>('/auth/login', data),

  forgotPasswordRequestOtp: (data: { email: string }) =>
    api.post<{ email: string; otpSent: boolean; expiresInSeconds: number }>('/auth/forgot-password/request', data),

  forgotPasswordVerifyOtp: (data: { email: string; otp: string; newPassword: string }) =>
    api.post<{ message: string }>('/auth/forgot-password/verify', data),

  googleLogin: (idToken: string) =>
    api.post<{ user: { id: string; name: string; email: string; avatar?: string }; token: string }>('/auth/google', { idToken }),
  
  getProfile: () => 
    api.get<{ id: string; name: string; email: string; avatar?: string }>('/auth/profile'),

  updateProfile: (data: { name?: string; email?: string }) =>
    api.put<{ id: string; name: string; email: string; avatar?: string }>('/auth/profile', data),

  getPreferences: () =>
    api.get<{ emailSummaryEnabled: boolean }>('/auth/preferences'),

  updatePreferences: (data: { emailSummaryEnabled: boolean }) =>
    api.put<{ emailSummaryEnabled: boolean }>('/auth/preferences', data),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put<{ message: string }>('/auth/password', data),

  deleteAccount: () =>
    api.delete<{ message: string }>('/auth/account'),
}

// Projects API
export const projectsApi = {
  getAll: () => 
    api.get<Project[]>('/projects'),
  
  getById: (id: string) => 
    api.get<Project>(`/projects/${id}`),
  
  create: (data: { name: string; description?: string }) =>
    api.post<Project>('/projects', data),
  
  update: (id: string, data: { name?: string; description?: string }) =>
    api.put<Project>(`/projects/${id}`, data),
  
  delete: (id: string) =>
    api.delete<{ message: string }>(`/projects/${id}`),
  
  getStats: (id: string) =>
    api.get<ProjectStats>(`/projects/${id}/stats`),

  addMember: (projectId: string, email: string) =>
    api.post<ProjectJoinRequest>(`/projects/${projectId}/members`, { email }),

  removeMember: (projectId: string, userId: string) =>
    api.delete<{ removedUserId: string; projectId: string }>(`/projects/${projectId}/members/${userId}`),

  removeMemberById: (projectId: string, memberId: string) =>
    api.delete<{ removedMemberId: string; removedUserId?: string | null; projectId: string }>(
      `/projects/${projectId}/members/by-id/${memberId}`
    ),

  getMembers: (projectId: string) =>
    api.get<ProjectMember[]>(`/projects/${projectId}/members`),
}

// Meetings API
export const meetingsApi = {
  getAll: (projectId?: string, meetingType?: 'PROJECT' | 'INDIVIDUAL') => {
    const params = new URLSearchParams()
    if (projectId) params.set('projectId', projectId)
    if (meetingType) params.set('meetingType', meetingType)
    const qs = params.toString()
    return api.get<Meeting[]>(`/meetings${qs ? `?${qs}` : ''}`)
  },
  
  getById: (id: string) => 
    api.get<Meeting>(`/meetings/${id}`),
  
  createBot: (data: { meetingUrl: string; projectId: string; title?: string; scheduledAt?: string }) =>
    api.post<{ meeting: Meeting; bot: { id: string; status: { code: string } } }>('/meetings/bot', data),

  createIndividualBot: (data: { meetingUrl: string; title?: string; scheduledAt?: string }) =>
    api.post<{ meeting: Meeting; bot: { id: string; status: { code: string } } }>('/meetings/individual', data),
  
  getStatus: (id: string) =>
    api.get<{ meeting: Meeting; bot: { id: string; status: { code: string } } }>(`/meetings/${id}/status`),
  
  update: (id: string, data: { title?: string }) =>
    api.patch<Meeting>(`/meetings/${id}`, data),
  
  delete: (id: string) =>
    api.delete<{ message: string }>(`/meetings/${id}`),
  
  stopRecording: (id: string) =>
    api.post<{ message: string }>(`/meetings/${id}/stop`, {}),

  sync: (id: string) =>
    api.post<{ meeting: Meeting; recallStatus: string; message: string; synced: boolean }>(`/meetings/${id}/sync`, {}),

  process: (id: string) =>
    api.post<{ message: string }>(`/meetings/${id}/process`, {}),

  // Fetch transcript manually (when webhook doesn't work)
  fetchTranscript: (id: string) =>
    api.post<{ meeting: Meeting; message: string; transcriptFetched: boolean }>(`/meetings/${id}/fetch-transcript`, {}),

  // Schedule a meeting for future bot join
  schedule: (data: { title?: string; meetingUrl: string; scheduledTime: string; projectId?: string }) =>
    api.post<Meeting>('/meetings/schedule', data),

  // Get all scheduled meetings
  getScheduled: () =>
    api.get<Meeting[]>('/meetings/scheduled'),

  // Cancel a scheduled meeting
  cancelScheduled: (id: string) =>
    api.delete<{ message: string }>(`/meetings/${id}/cancel`),
}

// Knowledge API (RAG)
export const knowledgeApi = {
  search: (projectId: string, query: string, limit?: number) =>
    api.get<{ query: string; results: any[]; count: number }>(
      `/knowledge/search?projectId=${projectId}&query=${encodeURIComponent(query)}${limit ? `&limit=${limit}` : ''}`
    ),
  
  getProjectKnowledge: (projectId: string, topic?: string) =>
    api.get<{ projectId: string; knowledge: string }>(
      `/knowledge/project/${projectId}${topic ? `?topic=${encodeURIComponent(topic)}` : ''}`
    ),
  
  regenerateEmbeddings: (projectId: string) =>
    api.post<{ status: string; projectId: string }>(`/knowledge/project/${projectId}/regenerate`, {}),
}

// Invitations API
export const invitationsApi = {
  getInvitations: (status?: string) => {
    const params = status ? `?status=${status}` : ''
    return api.get<ProjectInvitation[]>(`/invitations${params}`)
  },

  createInvitation: (projectId: string, receiverId: string) =>
    api.post<ProjectInvitation>('/invitations', { projectId, receiverId }),

  acceptInvitation: (invitationId: string) =>
    api.post<ProjectInvitation>(`/invitations/${invitationId}/accept`, {}),

  rejectInvitation: (invitationId: string) =>
    api.post<ProjectInvitation>(`/invitations/${invitationId}/reject`, {}),

  cancelInvitation: (invitationId: string) =>
    api.delete<{ message: string }>(`/invitations/${invitationId}`),

  getSentInvitations: (projectId: string) =>
    api.get<ProjectInvitation[]>(`/invitations/project/${projectId}/sent`),
}
