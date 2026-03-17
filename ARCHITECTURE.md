# BrieflyAI — Advanced Meeting Intelligence Platform
## Full Product Architecture & Engineering Specification

> **Document Version:** 2.0  
> **Stack baseline audited:** March 2026  
> **Authored for:** SGP-6 Senior Engineering Review  
> **Status:** Design-ready, implementation-roadmapped

---

## 1. Product Vision

### 1.1 The Problem We're Actually Solving

Every existing meeting tool solves the **recording problem**. BrieflyAI must solve the **knowledge problem**.

A recording tells you *what was said*. A transcript tells you *who said what*. A summary tells you *what happened*. But none of these tell you:

- *Why* decisions were made — and whether those decisions were good
- *Who* is actually accountable for what was agreed on
- *What* keeps getting discussed across meetings but never resolved
- *How healthy* your team's meeting culture actually is
- *What* intelligence is buried across 6 months of meeting history

**The vision:** Turn every meeting into a living node in a team's institutional knowledge graph — where decisions link to actions, actions link to outcomes, topics connect across meetings, and the AI can answer "what has the team decided about X in the last 3 months?"

### 1.2 From Tool to Intelligence Platform

```
Stage 1 (Current):   Recorder → Transcript → Summary          [DONE]
Stage 2 (Immediate): +Structured Extraction + Decision Intel   [This spec]
Stage 3 (Advanced):  +Cross-Meeting Graph + Team Intelligence  [Next phase]
Stage 4 (Vision):    +Proactive AI Copilot + Org Memory       [Roadmap]
```

### 1.3 North Star Metric

**"Time-to-Action"** — the time between a meeting ending and every action item being tracked, assigned, and visible to the right person.

> Target: < 3 minutes from meeting end to full structured knowledge in the system.

---

## 2. Competitive Feature Analysis

### 2.1 What Existing Products Do Well (and their gaps)

| Product | Strongest Capability | Critical Gap |
|---|---|---|
| **Fireflies.ai** | Speaker-linked transcript search, CRM integrations | Shallow decision intelligence; no cross-meeting insights; decisions are just labeled sentences |
| **Otter.ai** | Real-time live captions, mobile experience | No structured output; summaries are paragraph dumps; no decision tracking |
| **Avoma** | Revenue intelligence, rep coaching, competitor mentions | B2B sales-focused only; poor general meeting UX; expensive |
| **Fathom AI** | Clean UX, highlights + clips, free tier | No action tracking; no project memory; no analytics |
| **Grain** | Video clipping, moment highlighting | No action items; no intelligence; basically a clip tool |
| **Supernormal** | Google Meet native plugin, template-based notes | Template-locked; no AI reasoning; no cross-meeting analysis |
| **tl;dv** | Timestamp bookmarks, integration-heavy | Minimal AI; no structured extraction; relies on manual curation |

### 2.2 The Gap BrieflyAI Fills

Every competitor does **one thing** well. None of them connect all of:

```
Pre-meeting context  →  Live structured extraction  →  Post-meeting tracking
        ↓                         ↓                            ↓
   Goal injection         Decision intelligence           Action accountability
        ↓                         ↓                            ↓
  Topic mapping         Cross-meeting synthesis          Team analytics
```

**BrieflyAI's moat:** Context-aware analysis + cross-meeting intelligence + developer-friendly structured API — treated as a knowledge graph, not a note-taker.

---

## 3. Advanced Feature Set

### 3.1 Feature Tiers

#### Tier 1 — Core Intelligence (Immediate Priority)

**3.1.1 Context-Aware Meeting Analysis**

Before a meeting starts (or at scheduling time), a user provides:

```typescript
interface MeetingPreContext {
  title: string;
  goal: string;                    // "Finalize API contracts before sprint kickoff"
  type: MeetingTypeEnum;           // STANDUP | PLANNING | BRAINSTORM | STRATEGY |
                                   // CLIENT_CALL | INTERVIEW | RETROSPECTIVE | REVIEW
  participants: ParticipantInput[];// [{ name, role, company? }]
  agenda: string[];                // bullet-point agenda items
  expectedOutcomes: string[];      // ["Decide on auth strategy", "Assign sprint items"]
  relatedProjectId?: string;       // link to project for RAG context injection
  priorMeetingId?: string;        // for follow-up meetings — inject prior decisions
}
```

This context is injected into every AI prompt, making the analysis **dramatically** more accurate. The model knows it's in a sprint planning meeting with Sarah (Engineering Lead) and James (PM), trying to finalize sprint scope — not just looking at a generic conversation.

**3.1.2 Structured AI Output — The Complete Schema**

Replace flat string arrays with fully typed structured objects:

```typescript
interface FullMeetingAnalysis {
  // ─ Overview ─────────────────────────────────────────────────────────────
  executiveSummary: string;            // 3-4 sentence exec summary
  oneLiner: string;                    // "Sprint scope finalized, 8 actions created"
  meetingScore: MeetingHealthScore;    // calculated score 0-100

  // ─ Structured Intelligence ──────────────────────────────────────────────
  keyTopics: TopicSegment[];           // topic-segmented transcript
  keyInsights: Insight[];              // non-obvious observations
  decisions: StructuredDecision[];     // full intelligence objects
  actionItems: StructuredAction[];     // full task objects
  risks: RiskItem[];                   // risk objects with severity + category
  opportunities: OpportunityItem[];    // opportunity objects
  openQuestions: OpenQuestion[];       // unresolved questions

  // ─ Analytics ─────────────────────────────────────────────────────────────
  speakerAnalytics: SpeakerAnalytic[]; // per-speaker metrics
  participationScore: number;          // 0-100 balance score
  focusScore: number;                  // 0-100 topic coherence score
  sentimentArc: SentimentPoint[];      // sentiment at each 5-min interval

  // ─ Context Links ─────────────────────────────────────────────────────────
  relatedDecisions: string[];          // IDs of similar past decisions (via RAG)
  unresolved: string[];                // items from prior meetings, still open
}
```

**3.1.3 Structured Decision Objects**

```typescript
interface StructuredDecision {
  id: string;
  meetingId: string;

  // Core
  title: string;                       // "Use PostgreSQL over MongoDB for main DB"
  summary: string;                     // 1-2 sentence synopsis
  rationale: string;                   // why this decision was made
  alternatives: string[];              // options that were rejected

  // Metadata
  decisionType: 'ARCHITECTURAL' | 'PRODUCT' | 'PROCESS' | 'RESOURCE' | 'STRATEGIC';
  urgency: 'IMMEDIATE' | 'SHORT_TERM' | 'LONG_TERM';
  reversibility: 'REVERSIBLE' | 'COSTLY_TO_REVERSE' | 'IRREVERSIBLE';
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  confidenceScore: number;             // 0.0 - 1.0 (how certain the AI is this is a real decision)

  // People
  proposedBy: string | null;           // speaker who proposed it
  agreedBy: string[];                  // speakers who confirmed agreement
  objections: string[];                // noted objections or concerns

  // Tracking
  implementedByActionId: string | null;// linked action item
  status: 'ACTIVE' | 'SUPERSEDED' | 'REVERSED' | 'IMPLEMENTED';
  supersededBy: string | null;         // if decision was later reversed

  createdAt: Date;
}
```

**3.1.4 Structured Action Objects**

```typescript
interface StructuredAction {
  id: string;
  meetingId: string;

  // Core
  title: string;                       // "Deploy staging environment for QA testing"
  description: string;                 // fuller description with context
  context: string;                     // exact meeting context it came from

  // Assignment
  assignedTo: string | null;           // detected from transcript
  assignedToConfidence: number;        // 0.0-1.0
  suggestedOwner: string | null;       // AI suggestion if not explicit

  // Scheduling
  deadline: Date | null;
  deadlineText: string | null;         // original text "by end of week"
  estimatedEffort: 'MINUTES' | 'HOURS' | 'DAYS' | 'WEEKS' | null;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

  // Classification
  category: 'ENGINEERING' | 'DESIGN' | 'PRODUCT' | 'RESEARCH' |
            'COMMUNICATION' | 'REVIEW' | 'DECISION' | 'OTHER';
  dependencies: string[];              // IDs of other actions this depends on
  blockedBy: string | null;            // what's blocking this action

  // Tracking
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';
  completedAt: Date | null;
  followUpMeetingId: string | null;    // if this action led to a meeting

  aiConfidence: number;                // 0.0-1.0 extraction confidence
}
```

---

#### Tier 2 — Analytics & Intelligence

**3.2.1 Speaker Analytics (Deep)**

```typescript
interface SpeakerAnalytic {
  speaker: string;

  // Talk time
  talkTimeSeconds: number;
  talkRatioPercent: number;
  wordCount: number;
  avgSentenceLength: number;
  wordsPerMinute: number;

  // Dynamics
  interruptions: number;               // times this speaker interrupted others
  wasInterrupted: number;              // times this speaker was interrupted
  longestMonologue: number;            // seconds of longest uninterrupted speech
  questionsAsked: number;              // sentence-ending "?" count
  questionsAnswered: number;           // responses detected

  // Content
  topicsMentioned: string[];           // topics this speaker touched
  decisionsProposed: number;           // decisions they put forward
  actionsOwned: number;                // actions assigned to them
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  sentimentScore: number;              // -1.0 to 1.0

  // Flags
  isMostActive: boolean;
  isSilent: boolean;                   // < 2% talk time
  isDecisionMaker: boolean;            // proposed or approved majority of decisions
}
```

**3.2.2 Meeting Health Score**

A composite score (0-100) calculated from:

```
Health Score = weighted_average(
  actionRatio         × 0.20,   // actions per meeting minute (sweet spot: 0.5-1.0/min)
  decisionRatio       × 0.20,   // decisions made vs. topics raised
  participationBalance× 0.20,   // Gini coefficient of talk time (closer to equal = better)
  focusScore          × 0.15,   // topic coherence (fewer random topic switches = better)
  sentimentScore      × 0.10,   // positive sentiment = better
  openQuestionRatio   × 0.15,   // fewer open/unresolved = better
)
```

Score labels: 
- 80-100: Excellent Meeting  
- 60-79: Good Meeting  
- 40-59: Average Meeting  
- 20-39: Below Average — review meeting structure  
- 0-19: Poor — significant issues detected

**3.2.3 Topic Segmentation**

```typescript
interface TopicSegment {
  id: string;
  meetingId: string;

  title: string;                       // "API Authentication Strategy"
  summary: string;                     // 2-3 sentences
  startTimestamp: number;              // seconds from meeting start
  endTimestamp: number;
  durationSeconds: number;

  // Content
  keyPoints: string[];
  decisionsMade: string[];             // decision IDs
  actionsCreated: string[];            // action IDs
  participantsInvolved: string[];      // speakers who contributed

  // Assessment
  wasResolved: boolean;                // did this topic reach a conclusion?
  wasDeferred: boolean;                // deferred to future meeting?
  topicCategory: 'TECHNICAL' | 'PROCESS' | 'BUSINESS' | 'PLANNING' | 'REVIEW';
}
```

---

#### Tier 3 — Cross-Meeting Intelligence

**3.3.1 Cross-Meeting Analysis Engine**

When triggered (manually or on schedule), analyze all meetings for a project together:

```typescript
interface CrossMeetingInsight {
  id: string;
  projectId: string;
  generatedAt: Date;

  // Pattern Types
  recurringBlockers: RecurringItem[];   // topics raised in 3+ meetings
  contradictingDecisions: ConflictPair[];// decisions that contradict each other
  unresolvedQuestions: string[];        // open questions never answered
  followThroughRate: number;            // % of actions completed on time

  // Team Patterns
  mostDecisiveMember: string;           // most decisions attributed to
  leastFollowThrough: string;           // lowest action completion rate
  meetingTrends: MeetingTrend;          // are meetings improving or degrading?

  // Velocity Insights
  averageMeetingHealthScore: number;
  decisionImplementationRate: number;  // decisions → actions → completed
  topicsNeverResolved: string[];
}

interface RecurringItem {
  topic: string;
  mentionedInMeetings: string[];       // meeting IDs
  firstMentioned: Date;
  lastMentioned: Date;
  everResolved: boolean;
  resolutionStatus: string | null;
}
```

---

## 4. AI Prompt Design

### 4.1 Master System Prompt Architecture

All AI calls use a **layered prompt system** — not a single flat prompt.

```
Layer 1: Role + persona          ("You are BrieflyAI, an expert meeting analyst...")
Layer 2: Meeting type context    ("This is a Sprint Planning meeting...")
Layer 3: Goal injection          ("The stated goal is: Finalize API scope...")
Layer 4: Participant roles       ("Sarah is Engineering Lead, James is PM...")
Layer 5: Prior context (RAG)     ("In the last 3 meetings for this project: ...")
Layer 6: Prior decisions (RAG)   ("Related decisions previously made: ...")
Layer 7: Task instructions       ("Extract all structured decisions as follows: ...")
Layer 8: Output schema           (strict JSON schema)
```

### 4.2 Context-Injected Analysis Prompt

```
SYSTEM:
You are BrieflyAI — a senior AI meeting intelligence agent. You transform 
raw conversations into structured, actionable knowledge.

You are analyzing a {meetingType} meeting.

Meeting Goal: {goal}

Participants and Roles:
{participants.map(p => `- ${p.name} (${p.role})`).join('\n')}

Pre-Meeting Agenda:
{agenda.map((a, i) => `${i+1}. ${a}`).join('\n')}

Expected Outcomes:
{expectedOutcomes.map(o => `- ${o}`).join('\n')}

Relevant Project Context (from previous meetings and decisions):
{ragContext}

---

Analysis standards for a {meetingType} meeting:
{meetingTypeGuidelines[meetingType]}

CRITICAL RULES:
- Every decision must have: rationale, owner, impact rating, reversibility
- Every action must have: specific owner (match from participant list), priority, category
- Confidence scores reflect how explicitly something was stated (0.9+ = verbatim, 0.6-0.8 = implied, <0.6 = inferred)
- Speaker names in outputs must match EXACTLY the names from the participants list
- Do not hallucinate. If uncertain, lower the confidence score.

Always output valid JSON following the schema exactly.
```

### 4.3 Meeting Type-Specific Guidelines

Each meeting type injects specialized instructions:

#### STANDUP
```
Focus: Blockers, progress updates, quick decisions
Expect: Short talk times per person (< 3 min each), topics = individual updates
Flag: Anyone who hasn't spoken, any blocker raised, any dependency mentioned
Actions: Specific, owner-clear, day-or-less timeline
```

#### SPRINT PLANNING
```
Focus: Task assignment, scope decisions, estimation
Expect: Negotiation patterns, acceptance/rejection of items, capacity discussion
Flag: Scope creep signals, unestimated items, resource conflicts
Actions: Tagged with sprint label, story points if mentioned
```

#### STRATEGY
```
Focus: Long-term decisions, alignment, priorities
Expect: Multiple alternatives discussed, stakeholder alignment
Flag: Assumptions made (not validated), disagreements not fully resolved
Decisions: Must note alternatives rejected, stakeholders who agreed
```

#### CLIENT CALL
```
Focus: Commitments made to the client, client concerns, feedback
Expect: External-facing language, relationship management patterns
Flag: Scope changes, pricing mentions, commitment risk
Actions: Separate client-commitments from internal tasks
```

### 4.4 Decision Intelligence Prompt

```
USER:
For each decision detected in the transcript, extract the following.

A decision is: any moment where a choice between alternatives was made or 
accepted by one or more participants. Look for signals:
- "We decided...", "Let's go with...", "Agreed", "Confirmed"  
- Acceptance after discussion: "Fine, let's do that"
- Technical choices: "We'll use X instead of Y"
- Process changes: "Going forward, we'll..."

For each decision output:
{
  "title": "Short title (max 10 words)",
  "summary": "1-2 sentence description",
  "rationale": "Why this was chosen — from the discussion, not invented",
  "alternatives": ["Other options discussed"],
  "decisionType": "ARCHITECTURAL|PRODUCT|PROCESS|RESOURCE|STRATEGIC",
  "urgency": "IMMEDIATE|SHORT_TERM|LONG_TERM",
  "reversibility": "REVERSIBLE|COSTLY_TO_REVERSE|IRREVERSIBLE",
  "impact": "HIGH|MEDIUM|LOW",
  "proposedBy": "Name or null",
  "agreedBy": ["Names who confirmed agreement"],
  "objections": ["Any noted objections"],
  "confidenceScore": 0.0-1.0
}
```

### 4.5 Topic Segmentation Prompt

```
USER:
Segment this transcript into coherent topic blocks.

Rules:
- A topic starts when the conversation clearly shifts to a new subject
- Minimum topic duration: 90 seconds equivalent
- Maximum topics: 12 per meeting
- Each topic must be a real, nameable subject (not "General discussion")
- Respect natural breaks: if someone literally changes topic mid-sentence, 
  capture both topics

For each topic:
{
  "title": "Descriptive topic name",
  "summary": "2-3 sentences",
  "startApproxMinute": integer,
  "endApproxMinute": integer,
  "keyPoints": ["main points made"],
  "wasResolved": boolean,
  "wasDeferred": boolean,
  "participantsInvolved": ["names who spoke on this topic"],
  "category": "TECHNICAL|PROCESS|BUSINESS|PLANNING|REVIEW"
}
```

### 4.6 Cross-Meeting Synthesis Prompt

```
SYSTEM:
You are analyzing {n} meetings for project "{projectName}" over the past {days} days.

You are looking for patterns that are NOT visible in any single meeting.

USER:
Meeting summaries:
{meetings.map(m => `
Meeting: ${m.title} (${m.date})
Summary: ${m.summary}
Key topics: ${m.keyTopics}
Decisions: ${m.decisions}
Open questions: ${m.openQuestions}
`).join('\n---\n')}

Identify:
1. Topics that appear in 3+ meetings without resolution
2. Contradicting decisions (Decision A in meeting 1 conflicts with Decision B in meeting 3)
3. Questions raised but never answered across meetings
4. Patterns in participation (consistently silent members, meeting dominators)
5. Action follow-through patterns (were actions from previous meetings completed?)

For each insight, note: topic, first occurrence date, last occurrence date, 
severity (HIGH/MEDIUM/LOW), and recommended resolution.
```

---

## 5. System Architecture

### 5.1 High-Level Architecture Diagram

```
┌─────────────── CLIENT LAYER ──────────────────────────────────────────────┐
│  Next.js 14 App Router                                                      │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  Landing /   │  │  Pre-Meeting  │  │  Meeting     │  │  Analytics   │  │
│  │  Auth Pages  │  │  Context Form │  │  Intelligence│  │  Dashboard   │  │
│  └──────────────┘  └───────────────┘  │  Dashboard   │  └──────────────┘  │
│                                        └──────────────┘                    │
│  React Query     Zustand Store     Framer Motion     Recharts              │
└────────────────────────────┬──────────────────────────────────────────────┘
                             │ HTTPS / REST API
┌────────────── API GATEWAY LAYER ─────────────────────────────────────────┐
│  Express.js + TypeScript                                                   │
│  JWT Auth  │  Rate Limiting  │  Request Validation  │  CORS              │
└────────────────────────────┬─────────────────────────────────────────────┘
                             │
┌────────────── SERVICE LAYER ─────────────────────────────────────────────┐
│                                                                            │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐       │
│  │  Meeting        │    │  AI Service     │    │  Analytics      │       │
│  │  Service        │    │  (Primary)      │    │  Service        │       │
│  │                 │    │  Groq LLaMA-3.3 │    │                 │       │
│  │ - createBot()   │    │  + Fallback     │    │ - healthScore() │       │
│  │ - getById()     │    │  OpenAI GPT-4o  │    │ - speakerStats()│       │
│  │ - transition()  │    │                 │    │ - crossMeeting()│       │
│  └────────┬────────┘    └────────┬────────┘    └────────┬────────┘       │
│           │                      │                       │                 │
│  ┌────────▼────────┐    ┌────────▼────────┐    ┌────────▼────────┐       │
│  │  Processing     │    │  Embedding      │    │  Dashboard      │       │
│  │  Pipeline       │    │  Service        │    │  Service        │       │
│  │                 │    │  text-embed-3-s │    │                 │       │
│  │ Orchestrates    │    │  pgvector RAG   │    │  Stats + Cache  │       │
│  │ full pipeline   │    │                 │    │                 │       │
│  └────────┬────────┘    └────────┬────────┘    └─────────────────┘       │
│           │                      │                                         │
│  ┌────────▼────────┐    ┌────────▼────────┐                               │
│  │  Recall.ai      │    │  Project Memory │                               │
│  │  Service        │    │  Service        │                               │
│  │  (Bot control)  │    │  (RAG queries)  │                               │
│  └─────────────────┘    └─────────────────┘                               │
└────────────────────────────┬─────────────────────────────────────────────┘
                             │
┌────────────── DATA LAYER ────────────────────────────────────────────────┐
│                                                                            │
│  PostgreSQL (Primary)         pgvector (Embeddings)                       │
│  ┌──────────────────────┐     ┌──────────────────────┐                   │
│  │  users               │     │  meeting_chunks       │                   │
│  │  projects            │     │  (vector(1536))       │                   │
│  │  meetings            │     │                       │                   │
│  │  meeting_contexts    │     │  RAG retrieval for    │                   │
│  │  topic_segments      │     │  cross-meeting        │                   │
│  │  decisions           │     │  intelligence         │                   │
│  │  actions             │     │                       │                   │
│  │  action_deps         │     └──────────────────────┘                   │
│  │  insights            │                                                 │
│  │  meeting_analytics   │     Redis (Cache Layer)                        │
│  │  cross_meeting       │     ┌──────────────────────┐                   │
│  │  embeddings          │     │  Dashboard stats      │                   │
│  └──────────────────────┘     │  AI response cache    │                   │
│                                │  Session data         │                   │
│                                └──────────────────────┘                   │
└────────────────────────────────────────────────────────────────────────────┘
          ↑
┌────────── EXTERNAL SERVICES ─────────────────────────────────────────────┐
│  Recall.ai (Bot)  │  Groq API  │  OpenAI API  │  (Future: Webhooks)     │
└────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 AI Processing Pipeline (Detailed)

```
Recall webhook (transcript ready)
        │
        ▼
[1] Transcript Preprocessing
        │  - Normalize speaker names (deduplicate "John D." vs "John")
        │  - Remove filler words, clean punctuation
        │  - Build segment list with timestamps
        ▼
[2] Meeting Context Injection
        │  - Load meetingContext from DB (goal, type, participants, agenda)
        │  - RAG query: fetch top-5 relevant embeddings from project history
        │  - Fetch prior open actions for this project
        │  - Build full context payload for AI
        ▼
[3] Parallel AI Extraction (3 concurrent calls)
        ├──[3a] Comprehensive Analysis       ← summary, keyPoints, risks, opps
        ├──[3b] Decision Intelligence        ← structured decisions with rationale
        └──[3c] Topic Segmentation           ← topic blocks with timestamps
        │
        ▼ (all 3 complete)
[4] Action Item Extraction
        │  - Uses output from [3a] + [3c] as additional context
        │  - Ensures actions are linked to topic segments
        │  - Auto-resolves owner names against participant list
        ▼
[5] Analytics Calculation (synchronous, no AI needed)
        │  - Speaker talk time from transcript segments
        │  - Participation balance score
        │  - Topic switching count
        │  - Health score calculation
        ▼
[6] Cross-Reference & Link
        │  - Link actions to topic segments
        │  - Link decisions to topic segments
        │  - Check for action items from prior meetings (mark as closed/open)
        ▼
[7] Persistence
        │  - Update meeting record
        │  - Upsert all actions, decisions, topic_segments
        │  - Generate and store embeddings for RAG
        │  - Invalidate dashboard cache
        ▼
[8] Status Update → PROCESSED
        │
        ▼
[9] (Async, background) Cross-Meeting Synthesis
        │  - If project has 3+ meetings, queue synthesis job
        │  - Runs every time a new meeting completes
        └→ generate/update cross_meeting_insights record
```

### 5.3 Backend Service Additions (New Modules)

| New Service | Responsibility |
|---|---|
| `analytics.service.ts` | Speaker analytics, health score, meeting metrics |
| `topicSegment.service.ts` | Store, retrieve, and link topic segments |
| `insights.service.ts` | Generate and serve AI insights |
| `crossMeeting.service.ts` | Cross-meeting synthesis, pattern detection |
| `actionTracker.service.ts` | Overdue alerts, dependency resolution, follow-through rate |

---

## 6. Database Schema

### 6.1 Schema Additions (New Tables)

The existing schema has: `users`, `projects`, `meetings`, `actions`, `decisions`, `embeddings`, `meeting_chunks`.

Add the following:

```sql
-- ── meeting_contexts ─────────────────────────────────────────────────────
-- Stores structured pre-meeting context (separated from meetings.meetingContext JSON)
CREATE TABLE meeting_contexts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id    UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  goal          TEXT,
  meeting_type  TEXT,              -- STANDUP | PLANNING | BRAINSTORM | etc.
  agenda        TEXT[],
  expected_outcomes TEXT[],
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(meeting_id)
);

-- ── meeting_participants ───────────────────────────────────────────────────
-- Pre-meeting participant manifest (for context injection)
CREATE TABLE meeting_participants (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id    UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  role          TEXT,
  company       TEXT,
  is_external   BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── topic_segments ────────────────────────────────────────────────────────
-- AI-extracted topic blocks from transcript
CREATE TABLE topic_segments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id          UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  project_id          UUID REFERENCES projects(id) ON DELETE SET NULL,
  title               TEXT NOT NULL,
  summary             TEXT,
  start_timestamp_sec INT,           -- seconds from meeting start
  end_timestamp_sec   INT,
  duration_sec        INT GENERATED ALWAYS AS (end_timestamp_sec - start_timestamp_sec) STORED,
  key_points          TEXT[],
  participants_involved TEXT[],
  category            TEXT,          -- TECHNICAL | PROCESS | BUSINESS | PLANNING | REVIEW
  was_resolved        BOOLEAN DEFAULT FALSE,
  was_deferred        BOOLEAN DEFAULT FALSE,
  segment_order       INT NOT NULL,  -- order in meeting
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ── decisions (augmented — ALTER existing table) ──────────────────────────
-- Add columns to existing decisions table
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS rationale TEXT;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS alternatives TEXT[];
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS decision_type TEXT;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS urgency TEXT;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS reversibility TEXT;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS impact TEXT;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS proposed_by TEXT;
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS agreed_by TEXT[];
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS objections TEXT[];
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'ACTIVE';
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS topic_segment_id UUID REFERENCES topic_segments(id);
ALTER TABLE decisions ADD COLUMN IF NOT EXISTS superseded_by UUID REFERENCES decisions(id);

-- ── actions (augmented — ALTER existing table) ────────────────────────────
ALTER TABLE actions ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE actions ADD COLUMN IF NOT EXISTS deadline_text TEXT;      -- "by end of week"
ALTER TABLE actions ADD COLUMN IF NOT EXISTS priority TEXT;           -- CRITICAL | HIGH | MEDIUM | LOW
ALTER TABLE actions ADD COLUMN IF NOT EXISTS category TEXT;           -- ENGINEERING | DESIGN | etc.
ALTER TABLE actions ADD COLUMN IF NOT EXISTS estimated_effort TEXT;   -- MINUTES | HOURS | DAYS | WEEKS
ALTER TABLE actions ADD COLUMN IF NOT EXISTS topic_segment_id UUID REFERENCES topic_segments(id);
ALTER TABLE actions ADD COLUMN IF NOT EXISTS suggested_owner TEXT;
ALTER TABLE actions ADD COLUMN IF NOT EXISTS owner_confidence FLOAT;

-- ── action_dependencies ───────────────────────────────────────────────────
CREATE TABLE action_dependencies (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_id      UUID NOT NULL REFERENCES actions(id) ON DELETE CASCADE,
  depends_on_id  UUID NOT NULL REFERENCES actions(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(action_id, depends_on_id),
  CHECK (action_id != depends_on_id)
);

-- ── meeting_analytics ─────────────────────────────────────────────────────
-- One row per meeting, computed post-processing
CREATE TABLE meeting_analytics (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id              UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  project_id              UUID REFERENCES projects(id) ON DELETE SET NULL,

  -- Health Score (0-100)
  health_score            INT,
  health_label            TEXT,         -- 'Excellent' | 'Good' | 'Average' | etc.

  -- Participation
  participation_score     INT,          -- 0-100, balance score
  total_speakers          INT,
  active_speakers         INT,
  silent_speakers         INT,          -- < 2% talk time
  dominant_speaker        TEXT,         -- speaker with > 50% talk time

  -- Meeting metrics
  focus_score             INT,          -- 0-100 topic coherence
  topic_switches          INT,
  decision_count          INT,
  action_count            INT,
  open_question_count     INT,
  risk_count              INT,

  -- Duration breakdown
  productive_minutes      INT,          -- minutes with decisions or actions
  total_minutes           INT,
  dead_time_percent       FLOAT,

  -- Speaker stats (stored as JSON array)
  speaker_stats           JSONB,        -- array of SpeakerAnalytic objects

  -- Sentiment arc (stored as JSON)
  sentiment_arc           JSONB,        -- [{minute: 5, score: 0.6}, ...]

  computed_at             TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(meeting_id)
);

-- ── insights ──────────────────────────────────────────────────────────────
-- AI-generated insight cards per meeting
CREATE TABLE insights (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id     UUID NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  project_id     UUID REFERENCES projects(id) ON DELETE SET NULL,

  insight_type   TEXT NOT NULL,  -- RISK | OPPORTUNITY | MISALIGNMENT | PATTERN |
                                 -- BLOCKER | OBSERVATION | RECURRING
  title          TEXT NOT NULL,
  body           TEXT NOT NULL,
  severity       TEXT,           -- HIGH | MEDIUM | LOW | INFO
  confidence     FLOAT,
  related_ids    TEXT[],         -- IDs of decisions/actions/topics this insight concerns
  is_dismissed   BOOLEAN DEFAULT FALSE,

  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ── cross_meeting_insights ────────────────────────────────────────────────
-- Pattern intelligence synthesized across multiple meetings
CREATE TABLE cross_meeting_insights (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id               UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  generated_at             TIMESTAMPTZ DEFAULT NOW(),

  -- Follow-through
  follow_through_rate      FLOAT,        -- % of actions completed on time
  avg_action_completion_days FLOAT,

  -- Patterns (stored as structured JSON)
  recurring_blockers       JSONB,        -- [{topic, count, meetings[], everResolved}]
  unresolved_questions     TEXT[],       -- questions raised but never answered
  contradicting_decisions  JSONB,        -- [{decision_a_id, decision_b_id, conflict}]
  top_topics               JSONB,        -- [{topic, frequency, lastSeen}]

  -- Team dynamics
  most_decisive_member     TEXT,
  lowest_follow_through    TEXT,
  avg_health_score         FLOAT,

  -- Trend
  health_trend             TEXT,         -- 'IMPROVING' | 'STABLE' | 'DEGRADING'
  meetings_analyzed        INT,

  UNIQUE(project_id)                     -- one record per project, updated each time
);

-- ── INDICES ───────────────────────────────────────────────────────────────
CREATE INDEX idx_topic_segments_meeting ON topic_segments(meeting_id);
CREATE INDEX idx_topic_segments_project ON topic_segments(project_id);
CREATE INDEX idx_insights_meeting ON insights(meeting_id);
CREATE INDEX idx_insights_project ON insights(project_id);
CREATE INDEX idx_insights_type ON insights(insight_type);
CREATE INDEX idx_meeting_analytics_meeting ON meeting_analytics(meeting_id);
CREATE INDEX idx_action_deps_action ON action_dependencies(action_id);
CREATE INDEX idx_action_deps_depends ON action_dependencies(depends_on_id);
```

### 6.2 Prisma Model Additions (New Models)

```prisma
model TopicSegment {
  id                  String   @id @default(uuid())
  meetingId           String
  projectId           String?
  title               String
  summary             String?  @db.Text
  startTimestampSec   Int?
  endTimestampSec     Int?
  keyPoints           String[]
  participantsInvolved String[]
  category            String?
  wasResolved         Boolean  @default(false)
  wasDeferred         Boolean  @default(false)
  segmentOrder        Int
  createdAt           DateTime @default(now())

  meeting   Meeting   @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  project   Project?  @relation(fields: [projectId], references: [id], onDelete: SetNull)
  decisions Decision[]
  actions   Action[]

  @@index([meetingId])
  @@index([projectId])
  @@map("topic_segments")
}

model MeetingAnalytics {
  id                   String   @id @default(uuid())
  meetingId            String   @unique
  projectId            String?
  healthScore          Int?
  healthLabel          String?
  participationScore   Int?
  totalSpeakers        Int?
  activeSpeakers       Int?
  silentSpeakers       Int?
  dominantSpeaker      String?
  focusScore           Int?
  topicSwitches        Int?
  decisionCount        Int?
  actionCount          Int?
  openQuestionCount    Int?
  riskCount            Int?
  productiveMinutes    Int?
  totalMinutes         Int?
  deadTimePercent      Float?
  speakerStats         Json?
  sentimentArc         Json?
  computedAt           DateTime @default(now())

  meeting  Meeting  @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  project  Project? @relation(fields: [projectId], references: [id], onDelete: SetNull)

  @@map("meeting_analytics")
}

model Insight {
  id          String   @id @default(uuid())
  meetingId   String
  projectId   String?
  insightType String
  title       String
  body        String   @db.Text
  severity    String?
  confidence  Float?
  relatedIds  String[]
  isDismissed Boolean  @default(false)
  createdAt   DateTime @default(now())

  meeting  Meeting  @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  project  Project? @relation(fields: [projectId], references: [id], onDelete: SetNull)

  @@index([meetingId])
  @@index([projectId])
  @@map("insights")
}

model CrossMeetingInsight {
  id                      String   @id @default(uuid())
  projectId               String   @unique
  generatedAt             DateTime @default(now())
  followThroughRate       Float?
  avgActionCompletionDays Float?
  recurringBlockers       Json?
  unresolvedQuestions     String[]
  contradictingDecisions  Json?
  topTopics               Json?
  mostDecisiveMember      String?
  lowestFollowThrough     String?
  avgHealthScore          Float?
  healthTrend             String?
  meetingsAnalyzed        Int?

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@map("cross_meeting_insights")
}
```

---

## 7. AI Processing Pipeline

### 7.1 Pipeline Stages (Detailed)

#### Stage 1 — Transcript Normalization

```typescript
// backend/src/services/transcript.normalizer.ts

interface NormalizedTranscript {
  segments: NormalizedSegment[];
  speakers: string[];             // de-duplicated, canonical names
  fullText: string;
  wordCount: number;
  estimatedDurationSec: number;
}

interface NormalizedSegment {
  speaker: string;                // canonical name
  text: string;
  startSec: number;
  endSec: number;
  wordCount: number;
  isQuestion: boolean;            // ends with '?'
  isInterruption: boolean;        // starts within 0.5s of prior speaker ending
}
```

Key normalization logic:
- **Speaker deduplication**: "John", "John D.", "J. Smith" → resolve to canonical name using fuzzy match against participant list
- **Interruption detection**: segment starts < 0.5 seconds after another speaker ends
- **Sentence boundary detection**: split run-on transcription into proper sentences
- **Filler removal**: strip "um", "uh", "you know", "like" from analysis text (keep original)

#### Stage 2 — Parallel AI Extraction

Three AI calls fired simultaneously using `Promise.allSettled()`:

```typescript
const [summaryResult, decisionsResult, topicsResult] = 
  await Promise.allSettled([
    aiService.comprehensiveAnalysis(transcript, contextPayload),
    aiService.extractStructuredDecisions(transcript, contextPayload),
    aiService.segmentTopics(transcript, contextPayload),
  ]);
```

This alone reduces processing time from a sequential ~15s to ~6s.

#### Stage 3 — Analytics Computation (Zero AI cost)

Computed entirely from transcript segments — no LLM needed:

```typescript
function computeSpeakerAnalytics(segments: NormalizedSegment[]): SpeakerAnalytic[] {
  const totalWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
  const speakerMap = new Map<string, SpeakerAnalytic>();

  for (const seg of segments) {
    const stat = speakerMap.get(seg.speaker) ?? createEmptyStat(seg.speaker);
    stat.talkTimeSeconds += seg.endSec - seg.startSec;
    stat.wordCount += seg.wordCount;
    stat.questionsAsked += seg.isQuestion ? 1 : 0;
    if (seg.isInterruption) {
      // find previous speaker and increment wasInterrupted
      stat.interruptions += 1;
    }
    speakerMap.set(seg.speaker, stat);
  }

  // Compute derived fields
  for (const [, stat] of speakerMap) {
    stat.talkRatioPercent = (stat.wordCount / totalWords) * 100;
    stat.wordsPerMinute = stat.wordCount / (stat.talkTimeSeconds / 60);
    stat.isSilent = stat.talkRatioPercent < 2;
    stat.isMostActive = false; // set below
  }

  return [...speakerMap.values()];
}
```

#### Stage 4 — Health Score Engine

```typescript
function calculateHealthScore(
  analytics: MeetingAnalytics,
  actions: StructuredAction[],
  decisions: StructuredDecision[],
  openQuestions: string[],
): { score: number; label: string; breakdown: Record<string, number> } {

  const totalMinutes = analytics.totalMinutes || 1;

  // Action ratio: sweet spot 0.4-1.0 actions/min → score 100, outside → diminishing
  const actionsPerMin = actions.length / totalMinutes;
  const actionRatio = Math.min(actionsPerMin / 0.7, 1.0) * 100;

  // Decision ratio: decisions / topics raised
  const decisionRatio = analytics.topicSwitches 
    ? Math.min(decisions.length / analytics.topicSwitches, 1.0) * 100
    : 50;

  // Participation balance: Gini coefficient (0 = perfect equality, 1 = one person talks)
  const speakerRatios = (analytics.speakerStats as any[])
    ?.map(s => s.talkRatioPercent / 100) ?? [];
  const gini = computeGiniCoefficient(speakerRatios);
  const participationScore = (1 - gini) * 100;

  // Focus score: penalize excessive topic switching
  const topicsPerHour = (analytics.topicSwitches || 0) / (totalMinutes / 60);
  const focusScore = Math.max(0, 100 - Math.max(0, topicsPerHour - 8) * 8);

  // Open question penalty
  const openQRatio = openQuestions.length / Math.max(1, decisions.length + openQuestions.length);
  const resolutionScore = (1 - openQRatio) * 100;

  const score = Math.round(
    actionRatio      * 0.20 +
    decisionRatio    * 0.20 +
    participationScore * 0.20 +
    focusScore       * 0.15 +
    resolutionScore  * 0.25
  );

  const label = score >= 80 ? 'Excellent'
    : score >= 60 ? 'Good'
    : score >= 40 ? 'Average'
    : score >= 20 ? 'Below Average'
    : 'Poor';

  return { score, label, breakdown: { actionRatio, decisionRatio, participationScore, focusScore, resolutionScore } };
}
```

### 7.2 New API Endpoints

```
POST   /api/meetings/:id/context          # Set pre-meeting context
GET    /api/meetings/:id/analysis         # Full structured analysis
GET    /api/meetings/:id/topics           # Topic segments
GET    /api/meetings/:id/analytics        # Speaker + health analytics
GET    /api/meetings/:id/insights         # AI insight cards
GET    /api/meetings/:id/timeline         # Full structured timeline
PATCH  /api/actions/:id/status            # Update action status
PATCH  /api/actions/:id/complete          # Mark action complete
GET    /api/actions/overdue               # All overdue actions for user
GET    /api/projects/:id/cross-insights   # Cross-meeting intelligence
GET    /api/projects/:id/analytics        # Project-level analytics
POST   /api/knowledge/search              # RAG search (existing, enhanced)
GET    /api/dashboard/team                # Team-level insights
```

---

## 8. UI/UX Dashboard Design

### 8.1 Application Screens & Components

#### Screen 1 — Pre-Meeting Setup (NEW)

Route: `/meetings/new` or as a modal  
Purpose: Inject context before the bot joins

```
┌─────────────────────────────────────────────────────────────┐
│  Set Up Your Meeting                              [× Cancel] │
├─────────────────────────────────────────────────────────────┤
│  Meeting Title                                              │
│  [Q4 Strategy Review                                      ] │
│                                                             │
│  What is the goal of this meeting?                          │
│  [Finalize product roadmap priorities for Q4             ] │
│                                                             │
│  Meeting Type                                               │
│  [STRATEGY ▼]  [STANDUP] [PLANNING] [BRAINSTORM] [CLIENT]  │
│                                                             │
│  Agenda Items                                        [+ Add] │
│  1. [ Review Q3 results                               ] [×] │
│  2. [ Prioritize Q4 features                          ] [×] │
│  3. [ Assign owners                                   ] [×] │
│                                                             │
│  Expected Outcomes                                   [+ Add] │
│  · [Finalized feature list                            ] [×] │
│                                                             │
│  Participants                                        [+ Add] │
│  Sarah Mitchell    [Engineering Lead    ]            [×]    │
│  James Park        [Product Manager     ]            [×]    │
│  Priya Raghavan    [Engineering Lead    ]            [×]    │
│                                                             │
│              [Save Context & Start Bot →]                   │
└─────────────────────────────────────────────────────────────┘
```

#### Screen 2 — Meeting Intelligence Dashboard (ENHANCED)

Route: `/meetings/:id`

```
┌──────────────────────────────────────────────────────────────────┐
│ ← Back    Q4 Strategy Review          Nov 28, 2025  47 min      │
│           ████████████████ 83/100 Good Meeting                   │
├──────────┬───────────────────────────────────────────────────────┤
│          │                                                        │
│  TOPICS  │  EXECUTIVE SUMMARY                                    │
│          │  ────────────────                                      │
│ ● 00:00  │  Team aligned on Q1 roadmap priorities with API docs  │
│  Kickoff │  prioritized before feature work. Budget approved at  │
│  & Goals │  $40K. 3 critical decisions made, 8 actions created.  │
│          │                                                        │
│ ● 04:30  │  ┌─────────────────────────────────────────────────┐  │
│  API     │  │ 🟢 Decisions  3  │ ⚡ Actions  8  │ ❓ Open  2  │  │
│  Docs    │  └─────────────────────────────────────────────────┘  │
│          │                                                        │
│ ● 12:00  │  DECISIONS MADE                                       │
│  Budget  │  ────────────────                                      │
│  Review  │  ┌───────────────────────────────────────────────┐   │
│          │  │ [ARCHITECTURAL] [HIGH IMPACT] [IRREVERSIBLE]  │   │
│ ● 23:00  │  │ Use PostgreSQL over MongoDB                    │   │
│  Sprint  │  │ Rationale: Existing team expertise, relational │   │
│  Scope   │  │ data model fits better                         │   │
│          │  │ Agreed: Sarah, James, Priya                    │   │
│ ● 38:00  │  │ Confidence: ████████░░ 82%                     │   │
│  Action  │  └───────────────────────────────────────────────┘   │
│  Review  │                                                        │
│          │  ACTION ITEMS                                         │
│  🏥      │  ────────────────                                      │
│  Health  │  ┌───────────────────────────────────────────────┐   │
│  83/100  │  │ [●] Sarah   Finalize API specifications   Dec 15│   │
│          │  │     CRITICAL  ████░ ENGINEERING               │   │
│          │  │                                                │   │
│          │  │ [●] Alex    Review security audit report  Dec 12│   │
│          │  │     HIGH     ███░░ REVIEW                     │   │
│          │  └───────────────────────────────────────────────┘   │
├──────────┴────────────────────────────────────────────────────────┤
│  PARTICIPANT ANALYTICS                                             │
│                                                                    │
│  Sarah Mitchell   ████████████████████ 42%  22 min  8 decisions  │
│  James Park       ████████████  28%         15 min               │
│  Priya Raghavan   ████████  20%             10 min               │
│  David Chen       ████  10%                 5 min                │
└────────────────────────────────────────────────────────────────────┘
```

#### Screen 3 — Insight Cards (NEW)

```
┌─────────────────────────────────────────────────────────────┐
│  AI INSIGHTS                                     4 insights │
├─────────────────────────────────────────────────────────────┤
│  🔴 HIGH RISK                                    [Dismiss] │
│  Security dependency not assigned                           │
│  The security audit action (Dec 12) has no assigned owner  │
│  but blocks 3 other actions in the pipeline.               │
│  Related: [Action: Review security audit] [Topic: Sprint]  │
├─────────────────────────────────────────────────────────────┤
│  🟡 MISALIGNMENT                                 [Dismiss] │
│  Budget decision may conflict with Q1 roadmap              │
│  The $40K infrastructure budget (decided this meeting)     │
│  appears to conflict with the "freeze infrastructure       │
│  spending" decision made in the Oct 15 meeting.            │
│  Related: [Decision: Budget] [Prior Decision: Oct 15]      │
├─────────────────────────────────────────────────────────────┤
│  🟢 OPPORTUNITY                                  [Dismiss] │
│  API documentation could be open-sourced                   │
│  The API specs being finalized could serve as the          │
│  foundation for a public developer portal (mentioned       │
│  briefly by Sarah at 14:22).                               │
└─────────────────────────────────────────────────────────────┘
```

#### Screen 4 — Cross-Meeting Intelligence (NEW)

Route: `/projects/:id/intelligence`

```
┌─────────────────────────────────────────────────────────────────┐
│  Project Atlas — Meeting Intelligence          Last 90 days    │
│  12 meetings analyzed                                           │
├────────────────┬────────────────────────────────────────────────┤
│                │                                                 │
│  HEALTH TREND  │  ████████████████████                          │
│                │  Meeting quality improving +12pts over 90 days │
│  Oct  72 ████  │                                                 │
│  Nov  79 █████ │  RECURRING BLOCKERS                            │
│  Dec  83 █████ │  ─────────────────                             │
│                │  🔴 API documentation  (raised in 5 meetings) │
│                │     First: Oct 8 → Last: Nov 28 → Unresolved  │
│  FOLLOW-THROUGH│                                                 │
│  Rate: 71%     │  🟡 Security audit     (raised in 3 meetings) │
│                │     First: Oct 22 → Last: Nov 28 → Unresolved │
│  Sarah   92% ✓ │                                                 │
│  Alex    78% ✓ │  CONTRADICTING DECISIONS                       │
│  Priya   68%   │  ─────────────────────                         │
│  David   45% ⚠ │  ⚠ Nov 28 "Increase infra budget" conflicts   │
│                │    with Oct 15 "Freeze infra spending"          │
│                │                                                 │
└────────────────┴─────────────────────────────────────────────────┘
```

### 8.2 Component Architecture

#### New React Components Required

| Component | Location | Purpose |
|---|---|---|
| `PreMeetingContextForm` | `components/meetings/` | Pre-meeting goal/context setup |
| `MeetingHealthBadge` | `components/meetings/` | Score display with breakdown tooltip |
| `TopicTimeline` | `components/meetings/` | Vertical timeline with topic navigation |
| `DecisionCard` | `components/decisions/` | Rich decision object display |
| `ActionCard` | `components/actions/` | Full action with status, priority, deps |
| `SpeakerBarChart` | `components/analytics/` | Talk time visualization (Recharts) |
| `ParticipationWheel` | `components/analytics/` | Donut chart per speaker |
| `InsightCard` | `components/insights/` | Dismissable AI insight cards |
| `CrossMeetingPanel` | `components/analytics/` | Project-level pattern view |
| `SentimentArcChart` | `components/analytics/` | Line chart of sentiment over time |
| `TranscriptSearch` | `components/meetings/` | Searchable transcript with highlights |
| `HealthScoreBreakdown` | `components/analytics/` | Detailed score breakdown tooltip |

#### State Management (Zustand Stores)

```typescript
// stores/meeting.store.ts — Enhanced
interface MeetingStore {
  // Existing
  meetings: Meeting[];
  currentMeeting: Meeting | null;
  
  // New
  currentAnalysis: FullMeetingAnalysis | null;
  currentTopics: TopicSegment[];
  currentInsights: Insight[];
  currentAnalytics: MeetingAnalytics | null;
  activeTopicId: string | null;       // for timeline navigation
  transcriptSearchQuery: string;
  
  // Actions
  setActiveTopicAndScrollTranscript: (topicId: string) => void;
  dismissInsight: (insightId: string) => void;
  updateActionStatus: (actionId: string, status: string) => void;
}
```

---

## 9. Future AI Features

### 9.1 Proactive Meeting Copilot

A browser extension or desktop overlay that runs **during** the meeting in real-time:

- Surface live action items as they're mentioned (before the meeting ends)
- Flag when a decision is being made but no one has been assigned ownership
- Warn when a topic is going off-agenda
- Suggest "parking lot" items for deferral

### 9.2 Knowledge Graph AI

Transform the flat embedding store into a property graph where:

```
Meeting → CONTAINS → Decision → IMPLEMENTS → Action → BELONGS_TO → Topic
Meeting → FOLLOWS_UP → Prior Meeting
Decision → CONTRADICTS → Prior Decision
Topic → RECURS_IN → [Meeting1, Meeting2, Meeting3]
Speaker → PROPOSED → Decision
Speaker → OWNS → Action
```

Query this graph with natural language:
- "What has the team decided about authentication in the last 6 months?"
- "Show me all unresolved blockers from Sarah's meetings"
- "Which decisions does James own that are still pending implementation?"

### 9.3 Meeting Health Coach

After analyzing 10+ meetings for a team, generate a periodic coaching report:

```
Team Health Report — Project Atlas (Last 30 days)

🔴 Issue: Your standups average 28 minutes — best practice is 15 minutes.
   Cause: Topic switching rate is 12/hour (recommended: <8/hour).
   Suggestion: Add a hard-stop timer and move unresolved items to a weekly sync.

🟡 Issue: David Chen has the lowest follow-through rate (45%).
   His actions have an average deadline of 14 days — others are 3-5 days.
   Suggestion: Shorter, more concrete deadlines with check-ins scheduled.

🟢 Strength: Decision quality improved 18% this month.
   You're capturing rationale and alternatives for 90% of decisions now.
```

### 9.4 Automated Follow-Up Generation

After meeting processing, auto-generate:
- **Email draft** for meeting recap (formatted for external sharing)
- **Slack message** with bullet-point summary + action list for team channels
- **GitHub Issues** from engineering actions (if project connected)
- **Jira tickets** from sprint planning items
- **Notion page** with full meeting notes

### 9.5 Meeting Prediction

Using historical data, predict before a meeting starts:
- Estimated duration based on agenda + attendees
- Likelihood of decisions being made (vs. discussion-only)
- Risk of meeting running over time
- Suggested agenda order for maximum efficiency

### 9.6 Semantic Meeting Search

A natural language interface across all meetings:

```
User: "What was decided about the mobile app launch timeline?"
AI:   "In 3 meetings, the timeline was discussed. The latest decision (Nov 28)
       set Q2 2026 as the target, up from Q1 which was revised in the Oct 8
       meeting due to the API dependencies identified by Sarah."
       
       Links: [Nov 28 Meeting] [Oct 8 Meeting] [Action: API Dependencies]
```

### 9.7 Voice Intelligence Layer

Beyond transcript — analyze audio characteristics:
- Confidence in voice (hesitations, upward inflections on statements)
- Stress/pressure signals in critical discussions  
- Energy level tracking through the meeting arc
- Engagement score from response latency patterns

---

## Implementation Roadmap

### Sprint 1 (Week 1-2): Schema + Pipeline Enhancement
- [ ] Apply database migrations (new tables + ALTER)
- [ ] Build `analytics.service.ts` (health score, speaker analytics engine)
- [ ] Extend AI pipeline to parallel 3-way extraction
- [ ] Add topic segmentation prompt + service + storage
- [ ] Extend decision schema with structured fields
- [ ] Add action dependency model

### Sprint 2 (Week 3-4): API Layer
- [ ] `GET /api/meetings/:id/analysis` — full structured response
- [ ] `GET /api/meetings/:id/topics` — topic segments
- [ ] `GET /api/meetings/:id/analytics` — speaker + health analytics
- [ ] `GET /api/meetings/:id/insights` — AI insight cards
- [ ] `PATCH /api/actions/:id/status` — action status updates
- [ ] `GET /api/projects/:id/cross-insights` — cross-meeting intelligence
- [ ] `POST /api/meetings/:id/context` — pre-meeting context

### Sprint 3 (Week 5-6): Frontend — Meeting Intelligence
- [ ] `PreMeetingContextForm` component
- [ ] `TopicTimeline` with scroll-to behavior
- [ ] `DecisionCard` with full structured view
- [ ] `InsightCard` with dismiss + related links
- [ ] `SpeakerBarChart` and `ParticipationWheel`
- [ ] Meeting health score badge + breakdown

### Sprint 4 (Week 7-8): Frontend — Analytics & Cross-Meeting
- [ ] Project-level analytics dashboard
- [ ] `CrossMeetingPanel` — recurring blockers, contradictions
- [ ] Action tracking board with kanban-style status
- [ ] Overdue action alerts
- [ ] Transcript search with highlight

---

## Technology Decisions Summary

| Concern | Choice | Reasoning |
|---|---|---|
| Primary AI | Groq LLaMA-3.3-70b | Fastest inference, free tier generous, existing key |
| Fallback AI | OpenAI GPT-4o-mini | Better structured output reliability |
| Embeddings | text-embedding-3-small (OpenAI) | Best cost/quality ratio, 1536-dim |
| Vector Storage | pgvector in PostgreSQL | No extra infra; sufficient for project-scale RAG |
| Bot Recording | Recall.ai | Already integrated; battle-tested |
| Frontend State | Zustand | Lightweight, already in stack |
| Charts | Recharts | Already in package.json |
| Parallelism | Promise.allSettled() | 3-way parallel AI extraction |
| Caching | In-memory cache service | Already built; extend TTLs |
| Background Jobs | Node.js setImmediate + queue | Scheduler service already exists |
