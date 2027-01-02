# CareerOS Product Memory

**Version:** 1.4  
**Last updated:** 2027-01-02  
**Status:** Living document

## Identity and mission

- **Name:** CareerOS
- **Tagline:** Your Career Operating System.
- **Identity:** A multi-tenant, self-hostable Career Operating System, not a job board.
- **Mission:** Automate repetitive job-search work so people can invest their judgment in applying, networking, interviewing, and deciding.
- **Goal:** More interviews from fewer, better-targeted applications.
- **Golden rule:** A feature must reduce repetitive work while increasing interview probability, decision quality, organization, or networking effectiveness.

## What we are building now

This section records what the owner asks for, in their terms. Read it before starting any work, and add to it whenever they describe how the product should behave.

**The goal (2026-12-29):** someone signs in and gets something useful straight away, on Home, without hunting through sections.

| Wanted | State |
|---|---|
| **Home shows the real thing, not just a summary.** New job leads they can act on, cold emails that need a look, and what to do next, all on Home. The current cards are the right idea with too little detail. | Done, except cold emails, which join it when that feature is built |
| **Side panel opens only while the cursor is on it** and stays shut otherwise. It must still work by keyboard and touch. | Done |
| **The site must look right on every device:** phones, tablets and desktops. Check pages at 320, 375, 768, 1024 and 1280 pixels before merging anything visible. | Ongoing |
| **Onboarding review.** Go through it as a new user and check it asks the right things. An uploaded resume must be read accurately, with every field in the right place, and measured on real PDF and Word files. | Done. 97.5% of fields right on resumes it had never seen; see `docs/guides/resume-reading.md` |
| **Onboarding answers must visibly help.** Trace every answer to where it is used. Anything that changes nothing for the person is either put to use or not asked. The owner calls this very important. | Done. Industry, career trajectory and workspace name are no longer asked |
| **Resume PDF export** from the resume's own LaTeX. | Done |
| **Cold emailing.** One draft per contact, approved by the person, sent from their own Gmail with a small daily limit, stopping on a reply. The contact list never goes in this repository. | Not started |
| **Licences and documents** with expiry dates, for professions that cannot apply without them. | Not started |
| **Cover letters**, then **contacts and interview rounds.** | Not started |

**How we work (2026-12-29):** one branch per feature, tested before merging. Merging to `main` updates the live demo, where the feature is then checked. Each feature gets a security review before it is merged, and there is a full audit before real people can sign up.

## Product and platform commitments

- Build for many users; Adarsh is the first power user and must never be hardcoded into product behavior.
- Be open source, self-hostable, cloud deployable, API-first, modular, event-driven, containerized, scalable, and production-oriented.
- Use multi-tenant architecture: users own their data and data boundaries must be enforced at the API and database layer.
- Use Better Auth v1.4 for session and organization management with database-backed session validation.
- Use a Bring Your Own Keys model for AI and external integrations. BYOK is **never mandatory** — platform-level AI configuration is supported, and core functionality must work without any AI.
- Treat third-party services as optional plugins. Users enable only the services they want.

## User-control and privacy commitments

- Never auto-apply. Automation ends before the external application submission.
- Never send mass outreach. Messages and emails are personalized drafts requiring user review and action.
- Use only user-provided data, public information, or authorized integrations; never harvest or expose private contact details.
- Respect source terms, privacy law, consent, and data minimization.
- Every AI recommendation must provide a human-readable rationale grounded in verified evidence and allow user override.

## Core product decisions

- **Master Career Profile:** The source of verified career truth per workspace. Contains the user's full career evidence. Never modified by AI features.
- **Resume Profiles:** Multiple named persistent resume configurations per workspace (e.g. "SDE Resume", "Data Analyst Resume"). AI Coach can suggest changes to Resume Profiles; these changes never propagate back to the Master Career Profile.
- **LaTeX-first resumes:** A resume follows the career profile until someone edits its LaTeX; only their own LaTeX is stored (decided 2026-12-30, after resumes were found frozen as they were at sign-up). Section updates (AI Coach apply) modify the stored LaTeX source. PDFs are made on the server from exactly that source.
- **PDF export (decided 2026-12-29):** TinyTeX with pdfLaTeX, compared against Tectonic: about 1 second and 26 MB against 11 seconds and 250 MB, and it accepts common Overleaf resumes. LaTeX people write is treated as untrusted code. A resume with a mistake or a character that can't be printed is refused with the reason, never exported with text missing.
- **Applications reference resumeProfileId:** Applications record which Resume Profile was used. A ResumeVersion snapshot is not required to apply to a job.
- **ResumeVersion:** Exists as an audit/history record attached to a ResumeProfile. Not a required workflow step for applying.
- **Zero fabricated intelligence:** AI features return honest capability-unavailable messages rather than fake statistics, fake market numbers, or placeholder advice.
- **AI Capability Resolution:** Workspace BYOK credentials checked first, then platform-level env vars, then honest unavailable state. No AI key required to use CareerOS core features.
- **Multi-field support:** CareerOS does not assume Software Engineering. Onboarding, Job Radar ingestion, Career Handbook, and AI Coach support all career fields (SWE, Data Analysis, PM, Design, Research, Healthcare, Finance, and others).
- **Job Intelligence:** Ingest, normalize, deduplicate, score, rank, and recommend jobs. SHA-256 fingerprint deduplication on normalized `company|title|location`. Matching is deterministic and multi-dimensional (skill, role, experience, location, seniority).
- **Where someone can work is a rule, not a preference (decided 2026-12-25):** a job in a country the person didn't choose, a remote job closed to their country, or a job that doesn't say where it is, is never shown. Jobs they added, saved or applied to themselves stay.
- **Job search is for every profession (decided 2026-12-25):** what differs between people is a search plan, not a generated scraper. Everyone uses the same tested sources.
- **Job keys belong to the person:** each workspace can add its own Apify or Adzuna key, with a monthly spending limit. The server's owner can also set shared ones. Jobs found by one workspace are private to it.
- **Career Handbook:** Permanently offline educational reference across career fields. Not AI-generated, not live market data.
- **AI Market Intelligence:** Analyzes real ingested job data with AI synthesis. Never fabricates market statistics. Honestly unavailable without ingested jobs or AI capability.
- **Workspace Job State:** Users can save, dismiss, restore, and annotate jobs per workspace without mutating canonical job data.
- **Client ID normalization:** Temporary client IDs (e.g. `exp-1`, `skill-123`) submitted by frontend are sanitized to `randomUUID()` before database persistence — no validation errors thrown on client-generated IDs.
- **Application CRM:** Every application is a durable object with job, status, status history, notes, appliedAt, resumeProfileId, and optional resumeVersionId.
- **Applications track themselves (decided 2026-12-25):** updating 100 applications by hand is not realistic, so job emails are the main source of stage changes. Manual editing stays, and a manual change always wins over an older email.
- **Email as proof:** a confirmation email counts as proof that the user applied (amends ADR-004). CareerOS still never applies for anyone.
- **Email rules:** plain rules read the emails; AI is off by default and may only name a company or role that the email contains. Unclear emails are asked about, never guessed. Only the sender, subject, date and the lines shown on the card are stored.
- **Self-hosted, plus a demo:** the product is a web app people run themselves with their own Google credentials. The public site is only a demo with made-up data that deletes itself; it takes no sign-ups. A desktop app was considered and set aside.
- **Cover letters:** Planned. Not yet implemented.
- **Outreach Intelligence:** Planned. Recommend ethical individual actions; never bulk campaigns.
- **Relationship Intelligence:** Planned. User-owned relationship graph.

## Design commitments

- **One visual identity (decided 2026-12-25):** the landing page is the source of truth. The console, sign-in and onboarding use its colours, type, shapes and buttons. See `docs/design/DESIGN_SYSTEM.md`; earlier design documents are superseded.
- The product should be professional and fast. Content leads; brand illustration stays on the landing page.
- **Home is a hub (decided 2026-12-25):** CareerOS is a career platform, not an application tracker. After sign-in, Home shows what needs the person, then one card per area with its current state and last activity. Each card opens its area.
- **Home is for acting (decided 2027-01-02):** emails to answer, next steps and undecided jobs come before the cards, and each can be settled without leaving Home. A job stops being a lead once it is saved, hidden or applied to. A saved job becomes a next step until the person applies. Something nobody has to do, such as adding certifications, is not a next step.
- **Board order belongs to the user:** application cards can be dragged between and within columns, and that order is stored.
- Motion answers a user action and respects reduced-motion settings. Avoid decorative motion and dashboard clutter.
- Explanations are a first-class UI element, not a hidden model artifact.
- AI features must surface their evidence sources and confidence level.

## Deferred opportunities

- GitHub intelligence, LinkedIn profile optimization, portfolio analysis, LeetCode tracking, learning-platform imports, calendar scheduling, richer company intelligence, interview preparation, advanced market trend data, billing and hosted AI subscriptions.
