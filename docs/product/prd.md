# Product Requirements Document (PRD) — Resume Typeset

- **Purpose:** Reverse-engineered Product Requirements Document capturing what Resume Typeset does today (verified facts) alongside product owner-confirmed intent and remaining draft proposals.
- **Last updated:** 2026-12-25 (verified against commit `32fcf0e` + uncommitted working-tree changes).
- **Status:** Facts verified from code; Target Users, Non-Goals (no dark mode, no follow-up email reminders), Email validation rule, and India jurisdiction confirmed by product owner on 2026-12-25; remaining intent sections marked **DRAFT, needs confirmation**.

---

## 1. Problem Statement (`DRAFT, needs confirmation`)

Job seekers often struggle with two disconnected workflows:

1. **Formatting & tailoring resumes:** Word processors break layout when content changes, while many online resume builders lock basic customization, DOCX/PDF export, or AI rewriting behind expensive subscriptions or require sharing personal resume data with opaque server-side AI pipelines.
2. **Tracking applications & resume versions:** Once applicants start tailoring resumes for different roles, it becomes difficult to remember which resume version was sent to which company, track interview stages, and see which version actually converts to interviews.

**Proposed value proposition (`DRAFT, needs confirmation`):** Resume Typeset combines a precision, FlowCV-style live-paginated resume builder, privacy-first Bring-Your-Own-Key (BYOK) AI tailoring, and an integrated Job Tracker with immutable resume snapshots—so job seekers can craft, tailor, export, and measure their applications in one place.

---

## 2. Target Users (Confirmed by Product Owner)

| Priority          | Persona                                    | Profile                                                                                                              | Primary Needs                                                                                                 | Key Features Used                                            |
| ----------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **1 (Primary)**   | **Knowledge Workers & Active Job Seekers** | Professionals actively applying across roles who need fast resume authoring, tailoring, and clean exports.           | Fast tailoring per JD, ATS-friendly PDF/DOCX exports, BYOK AI assistance, multi-resume management.            | `F-008`, `F-010`–`F-024`, `F-026`, `F-027`, `F-030`, `F-031` |
| **2 (Secondary)** | **Casual Resume Updaters**                 | Passive candidates, students, or graduates refreshing an existing resume periodically.                               | Quick import from existing PDF/Word, clean templates without layout tinkering, mobile preview.                | `F-001`, `F-007`, `F-017`, `F-025`, `F-028`                  |
| **3 (Tertiary)**  | **Job Trackers**                           | Applicants looking to organize their application pipeline, interviews, offers, and resume versions in one workspace. | Kanban pipeline, add-by-URL scraping, interview/offer notes, immutable resume snapshots and outcome tracking. | `F-032`–`F-037`                                              |

---

## 3. Core User Journeys (Verified from Code)

### Journey 1: Guest Visitor to Signed-In PDF/DOCX Export (`F-001`, `F-002`, `F-007`, `F-010`–`F-029`)

```mermaid
flowchart TD
    A[Visit / — Landing Hero F-001] --> B[Click Create Resume]
    B --> C[Start Screen F-007: Template, Blank, or Import PDF/DOCX]
    C --> D[Edit Content & Customize Layout F-010..F-024]
    D --> E[Auto-saved to browser localStorage F-006]
    E --> F[Click Download PDF or Word F-026/F-027]
    F --> G{Signed in? F-029}
    G -- No --> H[Sign In / Sign Up modal F-002]
    H --> I[Reconcile & sync local resumes to Supabase F-005]
    I --> J[Trigger PDF Print or DOCX Download]
    G -- Yes --> J
```

### Journey 2: AI-Assisted Tailoring & Job Application Tracking (`F-030`–`F-037`)

```mermaid
flowchart TD
    A[Open Job Tracker /jobs F-032] --> B[Click + Add Job F-034]
    B --> C[Paste Job URL -> Server scrapes JSON-LD/OG]
    C --> D[Review & Save Job Card to Pipeline Stage]
    D --> E[Copy JD into Builder -> AI Tools Tab F-031]
    E --> F{BYOK Key Verified? F-030}
    F -- No --> G[Enter API Key & Run Connection Test]
    G --> H[Run ATS Score / Bullet Rewrite / Summary / Cover Letter]
    F -- Yes --> H
    H --> I[Export Tailored Resume PDF/DOCX F-026/F-027]
    I --> J[Attach Resume to Job Card -> Freeze Snapshot F-037]
    J --> K[Move Card across Stages, Log Interviews & Offers F-035]
    K --> L[Review Resume Versions Outcomes Analytics F-037]
```

### Journey 3: Multi-Device Cloud Sync & Conflict Resolution (`F-005`)

```mermaid
flowchart TD
    A[User edits Resume A on Device 1] --> B[Synced to Supabase revision N+1]
    C[User edits Resume A offline/stale on Device 2] --> D[Device 2 tries save with baseRevision N]
    D --> E{Revision matches DB?}
    E -- Yes --> F[Save succeeds -> revision N+1]
    E -- No --> G[Conflict flagged in ResumeSync UI F-005]
    G --> H{User chooses resolution}
    H -- Keep Mine --> I[Overwrite cloud with Device 2 version]
    H -- Keep Theirs --> J[Replace local with Cloud version]
    H -- Keep Both --> K[Duplicate local copy with new ID + keep Cloud version]
```

---

## 4. Functional Scope (Linked to Feature Inventory)

| Functional Area                    | Included Feature IDs                                 | Summary of Verified Capabilities                                                                                                                                                                                                                                    |
| ---------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Onboarding & Entry**             | `F-001`, `F-007`, `F-008`, `F-009`                   | Landing hero, Start screen (templates, blank, PDF/DOCX/JSON import), Overview dashboard, multi-resume switcher, persistent navigation state.                                                                                                                        |
| **Authentication, Account & Sync** | `F-002`, `F-003`, `F-004`, `F-005`, `F-006`, `F-040` | Supabase email/password auth, password reset, Account Settings modal (profile name, provider info, password change/reset, self-serve account deletion), optimistic-concurrency cloud sync with conflict dialog, cross-tab `localStorage` sync, dev-only test login. |
| **Resume Authoring**               | `F-010`–`F-016`                                      | Personal header with draggable contacts, non-blocking email hint, compressed photo upload, 13+ section types, rich text formatting & links, draggable entries, date pickers, undo/redo.                                                                             |
| **Design & Typography**            | `F-017`–`F-023`                                      | 12 built-in templates, 1- and 2-column drag layout with manual page breaks, 33 body + 20 Name fonts, margin/spacing/A4/Letter controls, colors, 12 heading styles, entry layout & bullet styles.                                                                    |
| **Preview, Mobile & Export**       | `F-024`–`F-029`                                      | True paginated preview with zoom, mobile bottom bar + Preview modal, Print-to-PDF, client-side OOXML `.docx` export, PDF/DOCX/JSON import/backup, download login gate.                                                                                              |
| **BYOK AI Suite**                  | `F-030`, `F-031`                                     | 6 AI provider options stored locally with connection test; ATS fit check, bullet rewrite, summary generator, skill suggestions, plain-text cover letter draft.                                                                                                      |
| **Job Tracker**                    | `F-032`–`F-038`                                      | Drag-and-drop Kanban board, custom stages, SSRF-hardened URL scraper, job detail drawer (notes, contacts, interviews, offers, 10MB/50MB attachments, activity log), immutable resume snapshots, resume-version outcome analytics, manual follow-up date field.      |
| **Security & Platform**            | `F-039`                                              | Strict CSP, HSTS, `X-Frame-Options: DENY`, Zod jitless mode, RLS across all 11 DB tables.                                                                                                                                                                           |

---

## 5. Non-Goals

### Confirmed Out of Scope (Product Owner)

1. **No dark mode:** Explicitly removed from current product scope.
2. **No automated follow-up email reminders:** Explicitly not planned for now (the manual `next_follow_up_at` date field in Job Tracker remains available for self-tracking, with no automated email sending).

### Architectural Non-Goals (`DRAFT, needs confirmation`)

3. **No server-side AI proxy or subscription billing:** The app does not process payments, manage AI credits, or proxy user prompts through a developer-owned AI key.
4. **No social / public resume hosting:** Resumes are private to the user's browser or authenticated Supabase account; there are no public share links (`/r/:slug`) or recruiter directories.
5. **No native mobile app:** Mobile support is delivered via responsive web design (`F-025`).
6. **No full ATS auto-apply bot:** The Job Tracker organizes applications and scrapes job postings for drafting, rather than submitting forms automatically on third-party job boards.

---

## 6. Constraints (Verified from Code)

- **Hosting & Runtime:** Built with TanStack Start + Vite + Nitro targeting Cloudflare Workers (`@lovable.dev/vite-tanstack-config`), which restricts Node-only APIs (e.g., `url-scraper.server.ts` includes a Cloudflare DoH fallback when `node:dns` is unavailable).
- **Strict Content Security Policy (`src/server.ts`):** Blocks `unsafe-eval` and restricts outbound `connect-src` / `font-src` origins; requires `z.config({ jitless: true })` for Zod validation.
- **Browser Storage Limits:** Guest resumes and compressed photos (max 1200px) live in `localStorage` (~5–10 MB browser cap); quota errors are surfaced rather than silently dropped (`src/lib/resume-photo.ts`).
- **Storage & Scrape Quotas:** Job attachments are capped at 10 MB per file and 50 MB per user (`src/lib/job-tracker/jobs.functions.ts`); URL scraping is capped at 15 requests/hour per user, 1.5 MB response size, 3 redirects, and 8s timeout (`src/lib/job-tracker/url-scraper.server.ts`).
- **Print-to-PDF Dependency:** PDF export relies on the user's browser print engine (`window.print()`), meaning users must select "Save as PDF" and enable background graphics for colored templates.

---

## 7. Proposed Success Metrics (`DRAFT, needs confirmation`)

_Note: No product analytics SDK (e.g., PostHog, GA4, Plausible) is currently installed in the codebase, so tracking these metrics would require adding lightweight privacy-friendly telemetry or querying Supabase tables._

| Metric Category            | Proposed KPI                                                                       | How It Could Be Measured                                 |
| -------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Activation**             | % of landing visitors who reach the editor and edit at least one section           | Client-side event analytics (not yet implemented)        |
| **Conversion (Auth Gate)** | % of guest users who hit the Download login gate (`F-029`) and complete sign-up    | Auth funnel events + `profiles` sign-up count            |
| **Core Value Delivery**    | Weekly PDF + DOCX exports per active user                                          | Export click events                                      |
| **Retention & Depth**      | % of signed-in users with `>= 2` resumes or `>= 3` tracked jobs in `/jobs`         | Supabase `resumes` and `jobs` table counts               |
| **Job Tracker Engagement** | % of tracked jobs with an attached resume snapshot (`F-037`)                       | Ratio of `job_resume_snapshots` to `jobs`                |
| **AI Adoption**            | % of active users who pass the BYOK connection test (`F-030`) and run >= 1 AI tool | Client-side opt-in event (never logging keys or prompts) |

---

## 8. Risks, Confirmed Decisions & Remaining Open Questions

### Key Risks (Verified from Code)

1. **Uncommitted local changes:** Several user-requested features (`LandingHero`, download login gate, email hint, draggable contacts, dev test login) are currently uncommitted in the working tree on top of `32fcf0e`.
2. **No full Job Tracker data export:** Self-serve account deletion is now live (`F-040`, requiring `SUPABASE_SERVICE_ROLE_KEY` in the server environment), and individual resumes export to PDF/DOCX/JSON, but there is not yet a one-click export of all Job Tracker data (see [Data & Privacy Notes](../legal/data-and-privacy-notes.md)).
3. **Browser print variance:** Print-to-PDF output quality depends slightly on the user's browser (Chrome/Edge/Safari/Firefox) and whether "Background graphics" is enabled.
4. **Unused template bloat:** 30 unused shadcn/ui files and associated npm dependencies increase maintenance surface and bundle/install overhead.

### Confirmed Decisions (2026-12-25)

- **Target users:** (1) Knowledge workers & active job seekers, (2) Casual resume updaters, (3) Job trackers.
- **Email validation (`F-011`):** Non-blocking email hint validates **any valid email format** (`name@domain.tld`).
- **Follow-up email reminders & Dark mode:** Both confirmed out of scope for now.
- **Target jurisdiction:** India (primary regulatory reference: India DPDP Act).

### Remaining Open Questions (`DRAFT, needs confirmation`)

1. **Monetization:** Is Resume Typeset intended to stay free/BYOK-only, or do you plan to introduce paid tiers later?
2. **Analytics & legal pages:** Do you plan to add privacy-friendly analytics and publish Privacy Policy / Terms of Service pages before public launch?
