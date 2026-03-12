brieflyAI – AI Smart Meeting Analyzer & Action Tracker
1️⃣ PROJECT OVERVIEW

Product Name: brieflyAI
Category: AI SaaS – Meeting Intelligence Platform
Core Goal: Convert recorded meetings into structured knowledge:

Executive summary

Key points

Action items (owner + deadline)

Decisions

Speaker analytics

Project-based meeting memory (multi-meeting tracking)

2️⃣ COMPLETE SYSTEM ARCHITECTURE
🧠 High-Level Flow

User creates account

User creates a Project

User schedules / connects meeting via Recall AI

Recall AI records meeting + generates transcript

Transcript stored in database

AI processing pipeline runs:

Summary generation

Action extraction

Decision detection

Speaker analytics

RAG memory system updates project knowledge base

Dashboard displays structured output

3️⃣ TECH STACK
Frontend

Next.js / React

TailwindCSS

Shadcn UI

Framer Motion (animations)

Recharts (analytics graphs)

Backend

Node.js (Express or Next API)

PostgreSQL

Prisma ORM

Redis (queue + caching)

AI Layer

OpenAI API (GPT-4 class model)

Embeddings model

LangChain (RAG orchestration)

Optional: LangGraph for workflow state management

Meeting Recording

Recall AI API (Zoom / Google Meet bot integration)

4️⃣ RECALL AI INTEGRATION PROCESS
Step 1 – Create Bot

Call Recall AI API to join meeting:

POST /api/recall/create-bot
Send:

meeting_url

project_id

Recall AI:

Joins meeting

Records video + audio

Generates transcript

Sends webhook when finished

Step 2 – Webhook Handler

Endpoint:
POST /api/recall/webhook

When transcript is ready:

Store transcript in DB

Trigger AI Processing Pipeline

5️⃣ AI PROCESSING PIPELINE (Core Intelligence)

After transcript received:

Stage 1 – Cleaning & Formatting

Remove filler words

Standardize speaker names

Segment into logical blocks

Stage 2 – Smart Summary Generator

Prompt:

Generate executive summary (5–8 lines)

Bullet key points

Highlight risks

Highlight opportunities

Output stored in:
meeting.summary

Stage 3 – Action Item Extraction

Prompt:
Extract:

Task

Owner (speaker name)

Deadline (explicit or inferred)

Structured JSON Output:
[
{
"task": "",
"owner": "",
"deadline": "",
"confidence": ""
}
]

Store in:
meeting_actions table

Stage 4 – Decision Detection

Detect:

“We agreed to”

“Final decision”

“Approved”

“Let’s move forward with”

Store in:
meeting_decisions table

Stage 5 – Speaker Contribution Analytics

Calculate:

Total words spoken

Speaking time %

Interruptions

Sentiment

Visualized in dashboard charts.

6️⃣ PROJECT-BASED MEMORY (RAG SYSTEM)

Core Innovation of brieflyAI

Each project maintains:

All previous summaries

All decisions

All action items

Context embeddings

RAG Flow:

Convert summary + decisions into embeddings

Store in vector DB

When new meeting processed:

Retrieve previous context

Pass as context into prompt

Generate “Project-Aware Summary”

This enables:
“Smart Continuity Across Meetings”

7️⃣ DATABASE STRUCTURE
Users

id

name

email

password

Projects

id

user_id

name

description

created_at

Meetings

id

project_id

recall_bot_id

transcript

summary

created_at

Actions

id

meeting_id

task

owner

deadline

status

Decisions

id

meeting_id

decision_text

Embeddings

id

project_id

vector

reference_type

reference_id

8️⃣ COMPLETE FEATURE LIST
🔥 Core Features

AI Executive Summary

Bullet Key Points

Action Item Detection

Owner Assignment

Deadline Extraction

Decision Detection

Risk Highlighting

Opportunity Identification

Speaker Analytics

Project-based Meeting Tracking

Smart Memory (RAG)

Search across all meetings

Download PDF Report

Share summary link

Meeting timeline history

Action completion tracking

Smart reminders

9️⃣ DASHBOARD UI STRUCTURE
Layout: Vertical Sidebar (Left)

Sidebar Sections:

Dashboard

Projects

Meetings

Actions

Decisions

Analytics

Settings

🔵 THEME SYSTEM
🎨 Brand Colors

Primary: Electric Blue
Secondary: Deep Navy
Accent: Soft Violet

🌞 LIGHT THEME

Background: #F8FAFC
Cards: White
Sidebar: Light Gray
Text: Dark Slate
Primary Buttons: Electric Blue

Style:

Soft shadows

Rounded 2xl cards

Clean SaaS aesthetic

🌙 DARK THEME

Background: #0B1120
Cards: #111827
Sidebar: #0F172A
Text: #E5E7EB
Primary Buttons: Gradient Blue-Violet

Style:

Glassmorphism cards

Subtle glow

Electric accents

Toggle switch in navbar.

🔟 DASHBOARD PAGE STRUCTURE
Dashboard Home

Top Section:

Total Meetings

Total Actions

Completed Tasks

Pending Tasks

Middle:

Recent Meetings

Project Overview

Bottom:

Speaker Analytics Chart

Action Status Chart

Project View

Tabs:

Overview

Meetings

Decisions

Actions

Knowledge Base

Meeting Detail Page

Sections:

Executive Summary

Key Points

Decisions

Action Items

Speaker Analytics

Transcript (collapsible)

1️⃣1️⃣ DYNAMIC LANDING PAGE
Hero Section

Headline:
“Turn Conversations Into Clarity”

Subheading:
AI-powered meeting intelligence for modern teams.

CTA:
Start Free
Watch Demo

Animated background:
Sound waves transforming into structured blocks.

Sections

Problem Section

Meetings are messy

Decisions lost

No accountability

Solution Section

Smart AI Summaries

Auto Action Tracking

Cross-Meeting Memory

How It Works (3 Steps)

Connect Meeting

AI Processes

Get Structured Output

Features Grid

Testimonials

Pricing

CTA Footer

1️⃣2️⃣ AI WORKFLOW SEQUENCE

User → Create Project
User → Add Meeting
Recall AI Bot → Records
Webhook → Transcript stored
AI Pipeline Runs:

Clean

Summarize

Extract Actions

Detect Decisions

Update Embeddings
Dashboard updates

1️⃣3️⃣ ADVANCED FEATURES (Optional Upgrade)

Fine-tuned prompt templates

Sentiment trend over time

Risk prediction

AI assistant: “Ask about this project”

Slack integration

Gmail summary auto-send

Calendar integration

1️⃣4️⃣ DEPLOYMENT FLOW

Frontend:

Vercel

Backend:

Railway / Render

Database:

Supabase / Neon

Vector DB:

Pinecone / Supabase pgvector

Queue:

BullMQ + Redis

1️⃣5️⃣ SECURITY

JWT authentication

Webhook verification

Encrypted transcript storage

Role-based access

Rate limiting

1️⃣6️⃣ FUTURE ROADMAP

Real-time meeting insights

Live assistant mode

Auto Jira ticket creation

Voice tone emotion detection

Multi-language support

🧠 HOW AI MAKES THIS PROJECT DIFFERENT

brieflyAI is not just summarization.

It implements:

NLP parsing

Contextual memory via RAG

Multi-meeting reasoning

Structured extraction

Intelligent workflow automation

This makes it:
“AI Knowledge Infrastructure for Teams”