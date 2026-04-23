export interface User {
  id: string
  name: string
  email: string
  createdAt?: string
}

export interface Project {
  id: string
  userId: string
  name: string
  description?: string
  createdAt: string
  updatedAt: string
  _count?: {
    meetings: number
    embeddings?: number
  }
  meetings?: Meeting[]
}

export interface ProjectMember {
  id: string
  projectId: string
  userId?: string
  email: string
  role: 'OWNER' | 'MEMBER'
  addedAt: string
}

export interface ProjectJoinRequest {
  id: string
  projectId: string
  receiverId: string
  receiverEmail: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  expiresAt?: string | null
  createdAt: string
}

export interface ProjectInvitation {
  id: string
  projectId: string
  senderId: string
  receiverId: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  expiresAt?: string | null
  createdAt: string
  updatedAt: string
  receiver?: {
    id: string
    name: string
    email: string
  }
  sender?: {
    id: string
    name: string
    email?: string
  }
  project?: {
    id: string
    name: string
    description?: string
  }
}

export type MeetingStatus = 'SCHEDULED' | 'PENDING' | 'RECORDING' | 'COMPLETED' | 'TRANSCRIBED' | 'PROCESSING' | 'PROCESSED' | 'FAILED'
export type MeetingType = 'PROJECT' | 'INDIVIDUAL'

export interface Meeting {
  id: string
  projectId: string | null
  userId: string
  meetingType: MeetingType
  recallBotId?: string
  meetingUrl?: string
  title: string
  transcript?: string
  transcriptJson?: TranscriptJson
  summary?: string
  keyPoints: string[]
  risks: string[]
  opportunities: string[]
  sentiment?: 'positive' | 'neutral' | 'negative'
  analytics?: MeetingAnalytics
  speakersData?: { 
    speakers: string[]
    analytics?: {
      name: string
      wordCount: number
      talkTimeSeconds: number
      talkRatio?: number
      talkRatioPercent?: number
      sentiment?: string
    }[]
  }
  videoUrl?: string
  duration?: number
  status: MeetingStatus
  scheduledAt?: string
  processedAt?: string
  createdAt: string
  updatedAt: string
  project?: {
    id: string
    name: string
  } | null
  _count?: {
    actions: number
    decisions: number
  }
  actions?: Action[]
  decisions?: Decision[]
}

export interface TranscriptJson {
  fullText: string
  segments: TranscriptSegment[]
  speakers: string[]
}

export interface TranscriptSegment {
  speaker: string
  text: string
  startTime: number
  endTime: number
}

export interface MeetingAnalytics {
  speakers: SpeakerStats[]
  totalDuration?: number
  sentiment?: string
}

export interface SpeakerStats {
  name: string
  wordCount: number
  talkRatio: number
  sentiment?: string
}

export interface Action {
  id: string
  meetingId: string
  title: string
  description?: string | null
  assignedTo?: string | null
  dueDate?: string | null
  status: string
  meeting?: {
    id: string
    title: string
  } | null
  project?: {
    id: string
    name: string
  } | null
  // Legacy aliases kept for backward compatibility with older UI code.
  task?: string
  owner?: string
  deadline?: string
  confidence?: number
  createdAt: string
  updatedAt: string
}

export interface Decision {
  id: string
  meetingId: string
  title: string
  description?: string | null
  meeting?: {
    id: string
    title: string
  } | null
  project?: {
    id: string
    name: string
  } | null
  // Legacy aliases kept for backward compatibility with older UI code.
  decisionText?: string
  context?: string
  createdAt: string
  updatedAt: string
}

export interface ProjectStats {
  totalMeetings: number
  totalDecisions: number
  actions: {
    total: number
    pending: number
    completed: number
  }
}
