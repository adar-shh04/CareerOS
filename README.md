# CareerOS

CareerOS is an open-source, self-hostable platform for managing your career. You describe your experience once. CareerOS uses it to show how well each job fits, build a resume for it, and keep track of every application.

![The CareerOS home page: an email to answer, next steps with dates, and the best jobs to decide on](docs/screenshots/home.png)

Home starts with what needs you: emails to answer, what to do next, and the best jobs you haven't decided on. Below that, a card for each area shows where it stands.

It is not a job board or a bulk-apply bot. It never applies or sends messages for you, and it works without any AI.

## What it does

### See how well a job fits, and why

Paste a job description or a public link. CareerOS scores it on skills, role, experience, location and seniority, then shows which keywords your profile covers and which are missing. The same inputs always give the same score.

![Job Radar with a ranked list of jobs and the fit breakdown for one of them](docs/screenshots/job-radar.png)

### Create a resume for each job

Keep one resume per direction, then save a version for a specific job. You choose which experience, projects and skills it includes. Saved versions never change, so you can always see what you sent.

![A saved resume version with its explanation and a page preview](docs/screenshots/resume-version.png)

### Only see jobs you can take

Say what you do, where you live, which countries you can work in and whether you want remote work. CareerOS searches once a day and leaves out every job you couldn't take, including remote jobs that are closed to your country. It works for any profession, and tells you how many jobs it left out and why.

### Let your inbox track your applications

Connect Gmail once. CareerOS reads your job emails, adds what you applied to and moves each application along as confirmations, interviews and rejections arrive. It has read-only access, asks when an email is unclear, and lets you undo any change.

![The applications board, filled in from emails, with an interview time and a deadline on the cards](docs/screenshots/applications.png)

Open a card to see what the employer said: when to be available, how long it takes, the meeting link and what to prepare.

![An application with the interview time, length, link and request taken from an email](docs/screenshots/application-emails.png)

You can still drag cards yourself, and your changes win over older emails. Every application keeps its notes, history, deadlines and reminders.

### Get suggestions you control

AI Coach suggests changes to each part of your resume, based only on your profile. Nothing changes until you accept it. Without an AI key it still reorders your skills and projects to suit the job.

![AI Coach comparing the current skills order with a suggested one](docs/screenshots/ai-coach.png)

<details>
<summary>More screenshots</summary>

**Landing page**

![The CareerOS landing page](docs/screenshots/landing.png)

**On a phone**

<img src="docs/screenshots/home-mobile.png" alt="The home page on a phone" width="320">

</details>

Screenshots use a demo account with fictional people and companies.

## Status

CareerOS is in active development and has not been deployed publicly yet. [Host the public demo](docs/guides/demo-hosting.md) explains how. The core path works end to end: sign up, build a profile, add a job, see the fit, create a resume, and track the application.

| Area | Works today | Not built yet |
|---|---|---|
| Account | Email sign-up and sign-in, onboarding, separate workspaces | Password reset, email verification, team invitations |
| Career Profile | Full editing, import from PDF, DOCX, TXT or LaTeX | Public shareable profile |
| Job Radar | Daily search for any profession, limited to jobs you can take; paste a job, import a link, filter, save, dismiss, explainable scores, keyword coverage | Company job boards as a source |
| Resume Studio | LaTeX resumes with a live page preview, versions per job, choosing what is included, PDF download | Side-by-side version comparison, cover letters |
| Applications | Tracking from Gmail, drag-and-drop board and list, notes, history, deadlines, follow-up reminders in the app | Outlook and other mailboxes, contacts, email or calendar reminders |
| AI Coach | Section suggestions with accept or reject | Conversation |
| Insights | Skills your jobs ask for, a career handbook for 7 fields | Results over time, external market data |

Some features need extra setup:

- **Gmail tracking** needs your own free Google credentials. See [Set up Gmail tracking](docs/guides/gmail-setup.md).
- **Written AI suggestions and summaries** need an AI key, set by you in Settings or for the whole server.
- **Job search** finds remote jobs without any key. On-site jobs need a free Adzuna key or an Apify key. See the [job search guide](docs/guides/job-search.md).

The detailed list is in [Feature Delivery Status](docs/roadmap/Feature_Delivery_Status.md), and what comes next is in the [MVP Execution Plan](docs/roadmap/MVP_EXECUTION_PLAN.md).

## Principles

- **You stay in control.** CareerOS never applies, sends messages or makes decisions for you.
- **Your profile is the source of truth.** AI can read it but never edits it.
- **No invented numbers.** When something is unavailable, CareerOS says so.
- **AI is optional.** Matching, resumes and tracking work without it.
- **Any field.** Not only software engineering.

---

## Architecture Overview

```text
User
 │
 ├── Authentication (Better Auth)
 │       └── Multi-tenant Organizations + Sessions
 │
 ├── Onboarding
 │       └── Field, role, skills, location → seeds Master Profile + Resume Profile
 │
 ├── Master Career Profile (Verified Career Truth)
 │       └── Experience, Education, Skills, Projects, Achievements,
 │           Certifications, Publications, Hackathons, Links
 │
 │         ↓  (referenced by, not overwritten by)
 │
 ├── Resume Profiles (Persistent Named Resumes)
 │       ├── Section priority (skills, experience, projects)
 │       ├── LaTeX source (canonical template auto-generated)
 │       ├── Resume Versions (audit snapshots)
 │       └── Import: .tex source
 │
 ├── Job Radar
 │       ├── Job search (Himalayas, Adzuna, Apify)
 │       ├── Normalization
 │       ├── SHA-256 Deduplication
 │       ├── Deterministic Multi-Dimensional Matching
 │       └── Workspace Job State (save, dismiss, restore, apply)
 │
 ├── Applications CRM
 │       ├── Status lifecycle + history; references resumeProfileId directly
 │       └── Gmail tracking: read-only sync → rules → stage changes, review, undo
 │
 ├── AI Capability Layer
 │       ├── Workspace BYOK (openai, anthropic, google, mistral)
 │       ├── Platform AI (OPENROUTER_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY)
 │       └── Honest unavailable state (no fabrication)
 │
 ├── AI Coach (capability-dependent)
 │       ├── Role analysis grounded in Master Career Profile
 │       ├── Section-level coaching (summary, experience, projects, skills, education)
 │       └── Apply recommendations → updates Resume Profile only
 │
 └── Insights
         ├── AI Market Intelligence (capability-dependent + requires ingested jobs)
         └── Career Handbook (static, offline, 7 career fields)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo + pnpm |
| Frontend | Next.js 16, React 19, Tailwind CSS v4, TypeScript |
| Backend | NestJS 11, TypeScript |
| Database | PostgreSQL 17, Prisma 7 |
| Authentication | Better Auth (email and password, organizations) |
| Email tracking | Gmail API over HTTP, rule-based reading |
| Job sources | Himalayas, Adzuna, Indeed, LinkedIn and Naukri (through Apify), manual entry, public job links |
| AI providers | OpenRouter, OpenAI, Anthropic, called over HTTP |
| Key storage | AES-256-GCM encryption on the server |
| Resume parsing | `pdf-parse`, `mammoth` and text rules |

The interface follows one [design system](docs/design/DESIGN_SYSTEM.md). Page transitions use Next.js view transitions, which are experimental; browsers without support simply switch pages.

---

## Local Development

### Prerequisites

- Node.js 24 (the version used in CI)
- pnpm 9
- Docker, for PostgreSQL

### Setup

```bash
git clone https://github.com/adar-shh04/CareerOS.git
cd CareerOS
pnpm install

# Create your settings file, then fill in the two required secrets
# (BETTER_AUTH_SECRET and BYOK_ENCRYPTION_KEY; the file shows how)
cp .env.example .env

# Start PostgreSQL and Redis
docker compose -f docker-compose.dev.yml up -d

# Create the database tables
pnpm --filter careeros-api db:migrate

# Start the web app and the API
pnpm dev
```

Open `http://localhost:3000`. The API runs at `http://localhost:3001`.

### Checks

```bash
pnpm lint
pnpm check-types
pnpm --filter careeros-api test
pnpm build
```

Tests that need a database are skipped unless you name a disposable one. See [Integration tests](apps/api/test/INTEGRATION_TESTS.md).

---

## Environment Variables

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `DIRECT_URL` | Direct PostgreSQL URL (for Prisma migrations) |
| `BETTER_AUTH_SECRET` | Random secret for Better Auth session signing |
| `BETTER_AUTH_URL` | API base URL (default: `http://localhost:3001`) |
| `BYOK_ENCRYPTION_KEY` | 32-byte hex key that encrypts saved AI keys and Gmail access |
| `NEXT_PUBLIC_APP_URL` | Frontend URL (default: `http://localhost:3000`) |
| `CAREEROS_API_URL` | API URL used by the frontend (default: `http://localhost:3001`) |
| `CORS_ORIGIN` | Allowed CORS origin (default: `http://localhost:3000`) |

### Optional — AI Provider (Platform-Level)

If none of these are set, AI features return an honest capability-unavailable response. Users can also configure their own keys via BYOK.

| Variable | Description |
|---|---|
| `OPENROUTER_API_KEY` | Platform OpenRouter key (preferred) |
| `OPENROUTER_BASE_URL` | OpenRouter base URL (default: `https://openrouter.ai/api/v1`) |
| `OPENROUTER_DEFAULT_MODEL` | Model identifier (default: `openai/gpt-4o-mini`) |
| `OPENAI_API_KEY` | Platform OpenAI key (fallback) |
| `ANTHROPIC_API_KEY` | Platform Anthropic key (fallback) |

### Optional — Gmail tracking

| Variable | Description |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Your own Google credentials ([setup](docs/guides/gmail-setup.md)) |
| `GMAIL_SYNC_MINUTES` | How often to check for new emails (default: 15; 0 = only on request) |
| `APP_URL` | Website address, when it is not `NEXT_PUBLIC_APP_URL` |

### Optional — Public demo

| Variable | Description |
|---|---|
| `DEMO_MODE` | `true` serves throwaway accounts with made-up data ([hosting](docs/guides/demo-hosting.md)) |

### Optional — Job search

| Variable | Description |
|---|---|
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Free Adzuna key for on-site jobs, shared by everyone on this server |
| `APIFY_API_TOKEN` | Apify token for Indeed, LinkedIn and Naukri, shared by everyone on this server. People can add their own key instead |
| `JOB_SEARCH_DAILY` | `false` stops the daily searches. On by default |

### Optional — Infrastructure

| Variable | Description |
|---|---|
| `RESEND_API_KEY` | Email delivery (transactional emails) |
| `UPSTASH_REDIS_REST_URL` | Redis for caching / rate limiting |
| `REDIS_URL` | Local / standalone Redis connection string for rate limiting (default: `redis://localhost:6380`) |
| `TRIGGER_SECRET_KEY` | Background job runner (Trigger.dev — planned roadmap) |
| `POSTHOG_KEY` | Product analytics (planned roadmap) |
| `SENTRY_DSN` | Error monitoring (planned roadmap) |

---

## Documentation

- [Set up Gmail tracking](docs/guides/gmail-setup.md) and [Host the public demo](docs/guides/demo-hosting.md)
- [Project Manifest](PROJECT_MANIFEST.md): product principles and scope
- [System Architecture](docs/architecture/System_Architecture.md) and [API Reference](docs/architecture/API_Reference.md)
- [Design System](docs/design/DESIGN_SYSTEM.md)
- [Product Memory](docs/decisions/Product_Memory.md): confirmed decisions
- [Contributing](CONTRIBUTING.md), and [AGENTS.md](AGENTS.md) for AI coding agents

## License

[MIT](LICENSE)
