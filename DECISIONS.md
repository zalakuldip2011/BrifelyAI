# BrieflyAI - Technical Decisions Log

> **Purpose:** This document tracks all technical decisions made during the development of BrieflyAI. Use this as a reference when onboarding new team members, switching AI models/agents, or understanding the rationale behind architectural choices.

> **Last Updated:** February 18, 2026

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture Decisions](#architecture-decisions)
3. [Backend Decisions](#backend-decisions)
4. [Frontend Decisions](#frontend-decisions)
5. [Database Decisions](#database-decisions)
6. [AI/ML Integration Decisions](#aiml-integration-decisions)
7. [UI/UX Decisions](#uiux-decisions)
8. [Security Decisions](#security-decisions)
9. [DevOps & Deployment Decisions](#devops--deployment-decisions)

---

## Project Overview

**Project Name:** BrieflyAI  
**Type:** AI-Powered Meeting Intelligence SaaS Platform  
**Core Functionality:** Automatically extract summaries, action items, and decisions from meeting recordings

### Key Features
- Meeting recording via Recall.ai bot integration
- AI-powered transcription and analysis
- Automatic extraction of:
  - Executive summaries
  - Action items with owners and deadlines
  - Key decisions
  - Speaker analytics
- Project-based organization
- Real-time status tracking

---

## Architecture Decisions

### Decision 1: Monorepo with Strict Separation
**Date:** Project Inception  
**Decision:** Use a monorepo structure with strict `/backend` and `/frontend` separation  
**Rationale:**
- Clear separation of concerns
- Independent deployment capability
- Easier to manage in a single repository for small teams
- Shared types can be extracted to a common package later

**Structure:**
```
BrieflyAI/
├── backend/          # Node.js/Express API
├── frontend/         # Next.js 14 App
└── DECISIONS.md      # This file
```

### Decision 2: API-First Architecture
**Date:** Project Inception  
**Decision:** Build a REST API backend that serves a separate frontend  
**Rationale:**
- Enables mobile app development in future
- Clear API contracts
- Independent scaling of frontend and backend
- Better for AI/ML service integration

---

## Backend Decisions

### Decision 3: Node.js + Express + TypeScript
**Date:** Phase 1  
**Decision:** Use Node.js with Express framework and TypeScript  
**Alternatives Considered:**
- Python + FastAPI (rejected: team JavaScript expertise)
- Go + Gin (rejected: development speed priority)
- NestJS (rejected: overkill for initial scope)

**Rationale:**
- Strong TypeScript support for type safety
- Large ecosystem of packages
- Fast development iteration
- Easy integration with AI services (OpenAI, etc.)

### Decision 4: Project Structure (Backend)
**Date:** Phase 1  
**Decision:** Layered architecture with controllers, services, routes, middleware

**Structure:**
```
backend/src/
├── controllers/      # Request handlers
├── services/         # Business logic
├── routes/           # Route definitions
├── middleware/       # Auth, error handling
├── types/            # TypeScript interfaces
├── lib/              # Utilities (prisma, openai)
└── index.ts          # Entry point
```

**Rationale:**
- Clear separation of concerns
- Easy to test individual layers
- Scalable as project grows

### Decision 5: Centralized Response Utility
**Date:** Phase 1  
**Decision:** Create `lib/response.ts` for consistent API responses  
**Implementation:**
```typescript
// Success response
sendSuccess(res, data, message, statusCode)

// Error response  
sendError(res, error, statusCode)
```

**Rationale:**
- Consistent API response format
- Centralized error handling
- Easier frontend integration

### Decision 6: JWT Authentication
**Date:** Phase 1  
**Decision:** Use JSON Web Tokens for authentication  
**Implementation:**
- Access tokens with 7-day expiry
- Tokens stored in localStorage (frontend)
- `authMiddleware` validates on protected routes

**Rationale:**
- Stateless authentication
- Easy to scale horizontally
- Standard industry practice

### Decision 7: bcrypt for Password Hashing
**Date:** Phase 1  
**Decision:** Use bcrypt with 10 salt rounds  
**Rationale:**
- Industry-standard password hashing
- Built-in salting
- Configurable work factor

---

## Frontend Decisions

### Decision 8: Next.js 14 with App Router
**Date:** Phase 2  
**Decision:** Use Next.js 14 with the new App Router  
**Alternatives Considered:**
- Next.js 13 Pages Router (rejected: legacy approach)
- Vite + React (rejected: less SSR support)
- Remix (rejected: smaller ecosystem)

**Rationale:**
- Server Components for performance
- Built-in routing and layouts
- Excellent TypeScript support
- Future-proof architecture

### Decision 9: Tailwind CSS + Shadcn UI
**Date:** Phase 2  
**Decision:** Use Tailwind CSS with Shadcn UI component library  
**Alternatives Considered:**
- Material UI (rejected: opinionated styling)
- Chakra UI (rejected: bundle size)
- Plain Tailwind (rejected: need accessible components)

**Rationale:**
- Shadcn uses Radix primitives (accessibility)
- Copy-paste components (no dependency lock-in)
- Full control over styling
- Tailwind's utility-first approach

### Decision 10: Zustand for State Management
**Date:** Phase 2  
**Decision:** Use Zustand for global state  
**Alternatives Considered:**
- Redux Toolkit (rejected: boilerplate)
- Jotai (rejected: atomic model complexity)
- React Context (rejected: performance concerns)

**Rationale:**
- Minimal boilerplate
- TypeScript-friendly
- Easy to understand
- Good DevTools support

### Decision 11: Framer Motion for Animations
**Date:** Phase 2  
**Decision:** Use Framer Motion for UI animations  
**Rationale:**
- Declarative animation API
- Excellent React integration
- Layout animations support
- Gesture support

### Decision 12: Custom Hooks Pattern
**Date:** Phase 2  
**Decision:** Create custom hooks for data fetching and state  
**Implementation:**
- `useAuth` - Authentication state and methods
- `useProjects` - Project CRUD operations
- `useMeetings` - Meeting operations

**Rationale:**
- Reusable logic across components
- Clean component code
- Easy to test
- Consistent data fetching patterns

---

## Database Decisions

### Decision 13: PostgreSQL + Prisma ORM
**Date:** Phase 1  
**Decision:** Use PostgreSQL with Prisma as ORM  
**Alternatives Considered:**
- MongoDB + Mongoose (rejected: relational data fits better)
- MySQL + TypeORM (rejected: Prisma better DX)
- SQLite (rejected: not production-ready)

**Rationale:**
- PostgreSQL: robust, scalable, JSONB support
- Prisma: excellent TypeScript integration, migrations, studio

### Decision 14: Database Schema Design
**Date:** Phase 1  
**Decision:** Structured schema with relationships

**Core Entities:**
```
User (1) ----< (N) Project
Project (1) ----< (N) Meeting
Meeting (1) ----< (N) Action
Meeting (1) ----< (N) Decision
```

**Key Fields:**
- `Meeting.status`: ENUM (PENDING, RECORDING, TRANSCRIBED, PROCESSING, PROCESSED, FAILED)
- `Meeting.speakersData`: JSONB for flexible speaker analytics
- `Action.status`: String (pending, in_progress, completed)

**Rationale:**
- Normalized structure prevents data duplication
- JSONB for flexible AI-generated data
- Status enums for clear state management

### Decision 15: Soft Delete Not Implemented (Initially)
**Date:** Phase 1  
**Decision:** Use hard deletes initially  
**Future Consideration:** Add `deletedAt` field for soft deletes  
**Rationale:**
- Simpler initial implementation
- Can add soft delete via migration later

---

## AI/ML Integration Decisions

### Decision 16: Recall.ai for Meeting Recording
**Date:** Phase 4  
**Decision:** Use Recall.ai service for meeting bot integration  
**Alternatives Considered:**
- Build custom bot (rejected: enormous scope)
- Zoom/Google Meet APIs directly (rejected: multiple integrations needed)

**Rationale:**
- Single API for multiple platforms (Zoom, Meet, Teams, Webex)
- Handles bot joining, recording, transcription
- Webhook-based status updates
- Reduces development time significantly

**Implementation:**
- `RecallService` class in `services/recall.service.ts`
- Webhook handler in `controllers/webhook.controller.ts`
- Status mapping from Recall statuses to internal statuses

### Decision 17: OpenAI GPT-4 for Analysis
**Date:** Phase 4  
**Decision:** Use OpenAI GPT-4 for meeting analysis  
**Alternatives Considered:**
- Claude (consideration: may switch in future)
- Local LLM (rejected: infrastructure complexity)
- Fine-tuned model (rejected: initial scope)

**Rationale:**
- Best-in-class performance for summarization
- Structured output support (JSON)
- Well-documented API

**Implementation:**
- `OpenAIService` class in `services/openai.service.ts`
- Structured prompts for:
  - Executive summary generation
  - Action item extraction
  - Decision identification
  - Speaker analytics

**Prompt Design:**
```
System: Expert meeting analyst
Input: Full transcript with speakers
Output: JSON with summary, actions, decisions, speakers
```

### Decision 18: Webhook-Based Processing Pipeline
**Date:** Phase 4  
**Decision:** Use webhooks for async processing  

**Pipeline:**
1. User submits meeting URL
2. API creates meeting record (PENDING)
3. Recall bot joins meeting
4. Webhook: "bot_joined" → status: RECORDING
5. Webhook: "recording_completed" → status: TRANSCRIBED
6. Background: Fetch transcript, run AI analysis
7. Save results → status: PROCESSED

**Rationale:**
- Non-blocking user experience
- Scalable (can process multiple meetings)
- Reliable (webhook retry mechanisms)

---

## UI/UX Decisions

### Decision 19: Glassmorphism Design Language
**Date:** Phase 2  
**Decision:** Use glassmorphism with blur effects  
**Implementation:**
- `.glass-panel`: backdrop-blur with semi-transparent backgrounds
- `.glass-sidebar`: Enhanced blur for navigation
- Subtle shadows and borders

**Rationale:**
- Modern, premium aesthetic
- Works well in light and dark modes
- Differentiates from standard SaaS designs

### Decision 20: Color Palette (Updated Feb 2026)
**Date:** February 18, 2026  
**Decision:** Custom soft blue-gray palette  

**Palette:**
| Color Code | RGB | Usage |
|------------|-----|-------|
| `#b1c8d2` | 177,200,210 | Primary (darkest) |
| `#bed6e1` | 190,214,225 | Accent |
| `#d2e3eb` | 210,227,235 | Secondary/borders |
| `#e1eaef` | 225,234,239 | Muted backgrounds |
| `#eef0f2` | 238,240,242 | Main background (lightest) |

**Semantic Colors:**
| Purpose | Color |
|---------|-------|
| Success | `#6a9e8a` (soft green) |
| Error/Recording | `#c97070` (soft red) |
| Text on gradients | `#1e3747` (dark blue-gray) |

**Rationale:**
- Calming, professional appearance
- Good contrast ratios
- Works in light and dark modes
- Cohesive across all components

### Decision 21: CSS Variable Architecture
**Date:** Phase 2  
**Decision:** Use CSS custom properties for theming  
**Implementation:**
- HSL values in `:root` and `.dark`
- Consumed via `hsl(var(--name))` in Tailwind config
- Enables runtime theme switching

**Files:**
- `globals.css`: Variable definitions
- `tailwind.config.ts`: Color mappings

### Decision 22: Component Library Structure
**Date:** Phase 2  
**Decision:** Shadcn-style component organization  

**Structure:**
```
components/
├── ui/              # Base components (button, card, input, dialog)
├── layout/          # App structure (Sidebar, Navbar, DashboardLayout)
├── projects/        # Project-specific (ProjectCard, CreateProjectModal)
└── meetings/        # Meeting-specific (MeetingCard, AddMeetingModal)
```

**Rationale:**
- Clear ownership of components
- Easy to find and modify
- Follows Shadcn conventions

---

## Security Decisions

### Decision 23: Helmet.js for HTTP Security
**Date:** Phase 1  
**Decision:** Use Helmet.js with custom CSP  
**Note:** CSP disabled in development for ease of debugging  

**Rationale:**
- Protects against common web vulnerabilities
- Standard Express security middleware

### Decision 24: CORS Configuration
**Date:** Phase 1  
**Decision:** Whitelist specific origins  
**Implementation:**
```typescript
cors({
  origin: ['http://localhost:3000'],
  credentials: true
})
```

**Rationale:**
- Prevents unauthorized cross-origin requests
- Supports cookie/credential sharing

### Decision 25: Environment Variables
**Date:** Phase 1  
**Decision:** Use `.env` files with dotenv  

**Required Variables:**
```
DATABASE_URL=postgresql://...
JWT_SECRET=...
OPENAI_API_KEY=...
RECALL_API_KEY=...
RECALL_WEBHOOK_SECRET=...
```

**Rationale:**
- Secrets not in code
- Environment-specific configuration
- Standard Node.js practice

---

## DevOps & Deployment Decisions

### Decision 26: Development Ports
**Date:** Phase 1  
**Decision:** 
- Backend: Port 5000
- Frontend: Port 3000

### Decision 27: TypeScript Strict Mode
**Date:** Phase 1  
**Decision:** Enable strict TypeScript configuration  
**Implementation:**
```json
{
  "compilerOptions": {
    "strict": true,
    "noEmit": true
  }
}
```

**Rationale:**
- Catch errors at compile time
- Better code quality
- Self-documenting code

### Decision 28: Build Process
**Date:** Phase 1  
**Decision:** 
- Backend: `tsc` compilation to `dist/`
- Frontend: `next build` for production

---

## Future Considerations

### Planned Decisions (Not Yet Implemented)
1. **Real-time Updates:** Consider WebSockets or Server-Sent Events for live status updates
2. **Caching:** Add Redis for session storage and caching
3. **File Storage:** S3 or similar for recording storage
4. **Search:** Elasticsearch for full-text search across meetings
5. **CI/CD:** GitHub Actions for automated testing and deployment
6. **Monitoring:** Add logging service (e.g., Datadog, LogRocket)
7. **Rate Limiting:** Implement API rate limiting

### Migration Considerations
If switching AI providers:
1. Update `services/openai.service.ts` or create new service
2. Adjust prompts for new model's capabilities
3. Update response parsing if output format differs
4. Test thoroughly with sample transcripts

If switching meeting recording providers:
1. Update `services/recall.service.ts`
2. Adjust webhook handlers for new event formats
3. Map new provider statuses to internal statuses

---

## Changelog

| Date | Decision | Description |
|------|----------|-------------|
| Feb 18, 2026 | #20 | Updated color palette to custom soft blue-gray |
| Feb 18, 2026 | Initial | Created decisions document |

---

*This document should be updated whenever significant technical decisions are made.*
