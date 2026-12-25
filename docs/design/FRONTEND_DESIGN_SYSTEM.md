> **Superseded on 2026-12-25 by [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).** Kept for history. Do not design from this document.

# CareerOS Frontend Experience Directive

## Role

You are not just a frontend developer.
You are the Lead Product Designer + Frontend Architect for CareerOS.

Your goal is to create a premium, memorable career intelligence platform that feels like a product from a top-tier technology company.

Do not create generic CRUD dashboards.
Every screen must have a clear user journey, emotional impact, and intentional interaction design.

---

# Product Vision

CareerOS is an AI-powered career operating system.

The user should feel:

"I finally have an intelligent career assistant that understands my goals, tracks my growth, and guides my decisions."

The product experience should combine:

- LinkedIn-level professionalism
- Notion-level simplicity
- Linear-level polish
- Apple-level visual quality
- AI assistant feeling similar to modern copilots

---

# Design Principles

## 1. First Impression Matters

The first 10 seconds after login should communicate:

- Where am I?
- What should I do next?
- How is CareerOS helping me?

The dashboard should feel alive.

Avoid:

- empty cards
- boring tables
- excessive forms

Prefer:

- personalized insights
- progress visualization
- intelligent recommendations
- interactive elements

---

# Visual Identity

Theme:

Premium futuristic career intelligence platform.

Style:

- dark-first interface
- elegant gradients
- glass panels
- subtle animations
- depth and layering
- smooth transitions

Avoid:

- generic Bootstrap layouts
- plain white SaaS pages
- template-looking dashboards

---

# Core Experience Areas

Design these as complete user journeys.

## 1. Career Command Center

Main dashboard.

Should contain:

- Career health score
- Current goals
- AI recommendations
- Skill growth map
- Job readiness indicator
- Upcoming actions

Think:
"mission control for your career"

---

## 2. AI Career Coach

Not a normal chatbot.

Create an intelligent assistant experience.

Features:

- conversational interface
- suggested actions
- career insights
- memory/context feeling
- recommendations

The user should feel they are talking to a career mentor.

---

## 3. Resume Intelligence

Not just upload/download.

Experience:

Upload resume →
AI analysis →
visual score →
weakness detection →
improvement roadmap

Use:

- animated scoring
- skill graphs
- ATS compatibility
- suggestions

---

## 4. Job Intelligence

Make job discovery feel intelligent.

Include:

- matching score
- why this job fits
- missing skills
- preparation roadmap

Avoid simple job cards.

---

## 5. Learning Roadmap

Visualize career growth.

Include:

- skill trees
- milestones
- achievements
- progress tracking

Make users want to return daily.

---

# Interaction Quality

Every important action should have:

- hover states
- smooth transitions
- loading states
- meaningful animations

Use animation libraries where appropriate.

Examples:

- Framer Motion
- Motion transitions
- Skeleton loaders
- Micro interactions

---

# Component Quality

Create reusable premium components:

Examples:

- GlassCard
- AIInsightCard
- ProgressRing
- SkillNode
- CareerTimeline
- RecommendationPanel
- CommandPalette

---

# Mobile Experience

Mobile is not an afterthought.

Design responsive layouts.

The mobile user should still feel like they have a powerful AI career assistant.

---

# Before Coding

For every major feature:

1. Understand the user goal
2. Design the experience flow
3. Create wireframe/component structure
4. Then implement

Do not immediately generate JSX.

---

# Quality Standard

The final product should feel comparable to:

- Linear
- Notion
- Vercel Dashboard
- Perplexity
- Arc Browser

A recruiter or user should immediately feel:

"This is a serious AI product."
