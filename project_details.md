# BrieflyAI Project Details (Coding Agent Handoff)

Document date: 2026-04-20
Purpose: single-source briefing so any coding agent can understand and continue the project quickly.

## 1. Project Summary

BrieflyAI is an AI-powered meeting intelligence platform.
It records meetings (via Recall.ai bot), stores transcripts, runs AI extraction, and turns meetings into structured outputs:
- Executive summaries
- Key points
- Action items (owner, due date, confidence)
- Decisions (with context)
- Speaker analytics
- Searchable project memory (RAG)

It supports:
- Project-linked meetings (team/project context)
- Individual meetings (personal mode)
- Invitation-based project membership
- Notification center
- Analytics dashboard

## 2. Monorepo Structure

- backend: Express + TypeScript API, Prisma/PostgreSQL, AI processing, Recall webhooks
- frontend: Next.js 14 App Router UI, dashboard, analytics, project assistant
- root docs: architecture/decisions/testing/deployment references

Key roots:
- backend/src
- backend/prisma/schema.prisma
- frontend/src

## 3. Tech Stack

### Backend
- Node.js + Express + TypeScript
- Prisma ORM + PostgreSQL
- JWT auth + bcryptjs
- OpenAI SDK and Groq SDK (LLM provider options)
- Winston logging
- Helmet, CORS, compression, rate limiting
- Node-cron for scheduler tasks
- Nodemailer for email notifications

### Frontend
- Next.js 14 (App Router)
- React 18 + TypeScript
- Tailwind CSS
- Radix UI primitives + custom UI components
- Framer Motion (animations)
- Recharts (analytics visualizations)
- Zustand (state management)

### AI/RAG
- LLM summarization/extraction pipeline
- OpenAI embeddings (text-embedding-3-small)
- Project-level embedding store in database
- Meeting transcript chunking + chunk-level semantic retrieval

### Integrations
- Recall.ai for bot recording/transcript lifecycle

## 4. Core Product Modules

1. Authentication and user profile
- Register/login
- Profile update and password change
- Account deletion
- Notification preference endpoints

2. Projects and membership
- Project CRUD
- Project members list/add/remove
- Soft historical access behavior for removed members (can view old meetings created before removal)

3. Meetings
- Create bot (project meeting)
- Create individual meeting bot
- Schedule/cancel meeting
- Stop recording
- Sync/fetch transcript fallback
- Manual AI processing trigger

4. AI processing pipeline
- Transcript preprocessing
- Meeting type detection
- Summary/key points generation
- Action extraction with confidence gating
- Decision extraction with confidence gating
- Risks/open questions detection
- Speaker analytics computation
- Meeting status/state transitions with guards

5. Knowledge and project memory
- Semantic search across project knowledge
- Ask-AI endpoint for project-aware Q&A
- Embedding regeneration endpoint

6. Actions and decisions
- List/get/update/delete actions
- Mark action complete
- List/get/update/delete decisions
- Export decisions

7. Invitation and notification system
- Project owner sends invitation
- Receiver accepts/rejects
- Transactional accept flow adds member and updates invitation atomically
- Notification APIs for read/unread and cleanup

8. Dashboard and analytics
- Stats endpoints
- Action stats
- Meeting trend analytics
- Speaker analytics endpoint
- Project-specific dashboard stats

## 5. Data Model Overview (Prisma)

Main models:
- User
- Project
- ProjectMember
- ProjectInvitation
- Notification
- Meeting
- MeetingChunk
- Action
- Decision
- Embedding

Important enums:
- MeetingStatus: PENDING, RECORDING, TRANSCRIBED, PROCESSING, PROCESSED, FAILED, COMPLETED, SCHEDULED
- MeetingType: PROJECT, INDIVIDUAL
- InvitationStatus: PENDING, ACCEPTED, REJECTED
- NotificationType: INVITATION, MEMBER_ADDED, MEMBER_REMOVED, MEETING_SUMMARY

Notable schema behavior:
- ProjectInvitation has unique(projectId, receiverId) to prevent duplicate active invite targets.
- ProjectMember supports removedAt for access/history handling.
- Meeting stores transcript raw/JSON and enrichment fields (keyPoints, risks, opportunities, openQuestions, detectedMeetingType).
- MeetingChunk stores chunked transcript content and embedding JSON for RAG retrieval.

## 6. Backend Status Machine Logic

Meeting lifecycle is guarded by explicit legal transitions.
Example flow:
- SCHEDULED -> PENDING -> RECORDING -> COMPLETED -> PROCESSING -> TRANSCRIBED -> PROCESSED

Key constraints:
- Illegal transitions are blocked and logged.
- Transition to FAILED is always allowed.
- FAILED can re-enter PROCESSING to allow recovery/reprocessing.

This protects against out-of-order webhook events and duplicate webhook delivery.

## 7. Recall Webhook and Transcript Logic

Webhook endpoint:
- POST /api/webhooks/recall

Behavior:
1. Verify Svix signature when configured.
2. Parse event and bot id.
3. Return HTTP 200 quickly.
4. Process event asynchronously.

Routed events include:
- recording.done -> create async transcript job and set PROCESSING
- transcript.done -> resolve transcript download URL, download, validate, process, store, trigger AI
- transcript.failed -> mark FAILED
- bot lifecycle/status events -> status updates / terminal handling

Idempotency protections:
- In-memory guards for transcript creation/fetch per recording/transcript id
- DB guard to skip processing if transcript already exists

Fallback path:
- Manual polling/fetch transcript route exists when webhook flow fails in local/dev.

## 8. AI Processing Logic (Implemented)

Entry:
- processMeetingFromTranscript(meetingId)

High-level logic:
1. Fetch meeting and stored transcript from DB.
2. Set status to PROCESSING.
3. Preprocess transcript.
4. Branch by meeting type:
- INDIVIDUAL: enhanced single comprehensive analysis
- PROJECT: multi-step pipeline with project context retrieval (RAG)
5. Store summary/key points/sentiment/risks/open questions.
6. Persist action items and decisions if confidence >= 0.6.
7. Generate embeddings for meeting/action/decision (project meetings).
8. Finalize status PROCESSED or FAILED.
9. Send meeting summary emails (non-blocking path).

Important notes:
- Due dates are parsed from natural language deadline text.
- AI timeout guard exists in transcript pipeline trigger path (2-minute safety timeout).

## 9. RAG and Ask-AI Design

Knowledge retrieval combines:
- Chunk search from MeetingChunk embeddings (primary)
- Legacy embedding table similarity over summary/decision/action (fallback)
- Structured fallback context built from recent meetings/actions/decisions when embeddings are sparse

Ask endpoint behavior:
- Answers user question with grounded context
- Returns sources (meeting/chunk references)
- Uses OpenAI or Groq depending on configured provider availability

## 10. API Surface Map (Current)

Base prefix: /api

- /auth
  - POST /register
  - POST /login
  - GET /profile
  - PUT /profile
  - PUT /password
  - GET /preferences
  - PUT /preferences
  - DELETE /account
  - GET /notifications
  - GET /notifications/unread
  - GET /notifications/unread/count
  - PATCH /notifications/:notificationId/read
  - PATCH /notifications/read-all
  - DELETE /notifications/:notificationId

- /projects
  - POST /
  - GET /
  - GET /:id
  - PUT /:id
  - DELETE /:id
  - GET /:id/stats
  - POST /:projectId/add-member
  - POST /:projectId/members
  - DELETE /:projectId/members/:userId
  - DELETE /:projectId/members/by-id/:memberId
  - GET /:projectId/members
  - POST /:projectId/ask-ai
  - GET /:projectId/ask-ai/stats

- /meetings
  - POST /bot
  - POST /individual
  - POST /schedule
  - GET /scheduled
  - GET /
  - GET /:id
  - GET /:id/status
  - PATCH /:id
  - DELETE /:id
  - DELETE /:id/cancel
  - POST /:id/stop
  - POST /:id/sync
  - POST /:id/fetch-transcript
  - POST /:id/process
  - GET /:id/processing-status

- /webhooks
  - POST /recall

- /knowledge
  - GET /search
  - GET /project/:projectId
  - POST /project/:projectId/regenerate

- /dashboard
  - GET /stats
  - GET /actions/stats
  - GET /trends/meetings
  - GET /analytics/speakers
  - GET /project/:projectId/stats

- /actions
  - GET /
  - GET /:id
  - PUT /:id
  - DELETE /:id
  - POST /:id/complete

- /decisions
  - GET /
  - GET /export
  - GET /:id
  - PUT /:id
  - DELETE /:id

- /invitations
  - POST /
  - GET /
  - POST /:invitationId/accept
  - POST /:invitationId/reject
  - DELETE /:invitationId
  - GET /project/:projectId/sent

## 11. Security and Reliability

Implemented:
- Helmet security middleware
- Additional security headers middleware
- CORS allowlist (dev supports localhost variants)
- Request size limit (10MB)
- API/auth/AI-specific rate limiters
- Input validation and sanitization middleware
- Webhook signature verification with raw body handling
- Centralized error middleware
- Response compression (webhooks excluded for lower latency)

## 12. Frontend Functional Coverage

Implemented dashboard pages:
- Dashboard
- Projects and project detail tabs
- Meetings and meeting detail
- Actions
- Decisions
- Analytics
- Settings

Implemented UI features:
- Theme system
- Sidebar/navbar layout
- Speaker analytics visualization
- Export meeting report
- Ask Assistant in project context
- Invitation panel hooks/components (integration progress documented)

## 13. Running and Development

Backend scripts:
- npm run dev
- npm run build
- npm start
- npm test
- npm run prisma:generate
- npm run prisma:migrate

Frontend scripts:
- npm run dev (port 3100)
- npm run build
- npm run start
- npm run lint

## 14. Environment Variables (Important)

Backend essentials:
- DATABASE_URL
- JWT_SECRET
- JWT_EXPIRES_IN
- OPENAI_API_KEY
- GROQ_API_KEY (optional provider path)
- RECALL_API_KEY
- RECALL_WEBHOOK_SECRET
- CORS_ORIGIN
- REDIS_URL (optional)

Frontend essentials:
- NEXT_PUBLIC_API_URL

## 15. Known Operational Characteristics

- Meeting processing is asynchronous and event-driven.
- Webhook order can vary; status machine and idempotency are used to stabilize behavior.
- Embeddings are best-effort; pipeline should continue even if embedding storage fails.
- Email notification paths are non-blocking.
- Some docs mention future/advanced scopes; codebase currently reflects completed core + advanced dashboard/knowledge/invitation features.

## 16. Best Starting Points for a New Coding Agent

If the task is backend AI pipeline related:
- backend/src/services/transcript.pipeline.ts
- backend/src/services/processing.service.ts
- backend/src/services/ai.service.ts
- backend/src/services/meeting.service.ts

If the task is RAG/search related:
- backend/src/services/embedding.service.ts
- backend/src/services/projectMemory.service.ts
- backend/src/controllers/knowledge.controller.ts
- backend/src/controllers/projectMemory.controller.ts

If the task is invite/member/notification related:
- backend/src/services/invitation.service.ts
- backend/src/services/notification.service.ts
- backend/src/controllers/invitation.controller.ts
- backend/src/controllers/auth.controller.ts

If the task is frontend dashboard/features:
- frontend/src/app
- frontend/src/components
- frontend/src/lib/api.ts
- frontend/src/hooks

## 17. Quick Handoff Prompt (Copy for Another Agent)

Use this project as a monorepo with Express backend and Next.js frontend. Backend routes are under /api and include auth, projects, meetings, webhooks, knowledge, dashboard, actions, decisions, and invitations. Meeting pipeline is webhook-driven from Recall.ai, with strict meeting status transitions and idempotent transcript handling. AI processing reads transcript from DB, extracts summary/actions/decisions/risks/speaker analytics, stores structured records, and creates embeddings for project memory. RAG uses meeting chunk search plus legacy embedding fallback. Invitation acceptance is transactional and tied to notifications. Continue changes with TypeScript-first patterns, Prisma schema consistency, and preserve status machine + webhook safety behavior.
