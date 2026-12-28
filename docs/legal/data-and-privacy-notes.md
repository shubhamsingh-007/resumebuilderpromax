# Data & Privacy Notes — Resume Typeset

- **Purpose:** Technical inventory of personal data collected, stored, transmitted, and protected by Resume Typeset, along with current privacy/compliance gaps and topics to cover in a Privacy Policy and Terms of Service.
- **Last updated:** 2026-12-28 (verified against final `feat/v2-funnel-overhaul` changes merged into `main`).
- **Status:** Verified from codebase.

> **Disclaimer:** This document is an engineering data inventory based on static inspection of the repository. **This is not legal advice.** Have a qualified privacy attorney draft and review your public Privacy Policy, Terms of Service, and regulatory compliance posture (e.g., GDPR, CCPA/CPRA, India DPDP Act).

---

## 1. Personal Data Inventory

| Data Category                        | Specific Fields Collected                                                                                                                        | Where Stored                                                                                                                             | Personal / Sensitive?              | Notes                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Account Credentials & Profile**    | Email address, salted password hash (`auth.users`), optional `display_name` (`public.profiles`)                                                  | Supabase Auth & Supabase Postgres                                                                                                        | **Personal Data**                  | Managed by Supabase Auth; password resets sent via Supabase email.                                                                       |
| **Resume Content & Contact Details** | Full name, job title, email, phone, physical location, LinkedIn, GitHub, personal website, work history, education, skills, projects, references | Browser `localStorage` (`resumeflow_studio_v1`) + Supabase Postgres (`public.resumes.data`, `public.job_resume_snapshots.snapshot_data`) | **High Personal Data**             | Guest resumes stay in browser `localStorage` until sign-in. Snapshots retain frozen copies even if the live resume is edited or deleted. |
| **Profile Photos**                   | Uploaded portrait/headshot image (resized <=1200px, base64 data URL)                                                                             | Inside `resumes.data.personal.photo` (browser `localStorage` + Supabase Postgres)                                                        | **Personal Data (Likeness)**       | Compressed client-side (`src/lib/resume-photo.ts`); not stored in Supabase Storage.                                                      |
| **Job Application Data**             | Companies applied to, job titles, locations, application dates, notes, interview schedules, prep/retrospective notes, follow-up dates            | Supabase Postgres (`jobs`, `job_interview_rounds`, `job_activity_events`)                                                                | **Personal / Career Data**         | In local dev Quick Test Login mode (`F-004`), stored in browser `localStorage` only.                                                     |
| **Third-Party Contact Data**         | Recruiter, hiring manager, and interviewer names, roles, emails, phone numbers, LinkedIn URLs, outreach notes                                    | Supabase Postgres (`job_contacts`, `job_interview_rounds.interviewer`)                                                                   | **Third-Party Personal Data**      | User enters personal data belonging to other individuals (recruiters/interviewers).                                                      |
| **Salary & Offer Data**              | Expected salary, offered base, offered bonus, equity, benefits, currency, negotiation notes                                                      | Supabase Postgres (`job_offers`)                                                                                                         | **Sensitive Financial Data**       | Activity timeline (`job_activity_events`) intentionally omits salary figures from event metadata.                                        |
| **Uploaded Job Attachments**         | Cover letters, offer letters, take-home assignments, portfolios (PDF, DOCX, PNG, JPEG, WEBP, TXT; max 10 MB/file, 50 MB/user)                    | Supabase Storage private bucket (`job-attachments`) + metadata in `public.job_attachments`                                               | **High Personal / Financial Data** | Files may contain signed offer letters, legal agreements, or personal portfolios.                                                        |
| **BYOK AI API Keys**                 | User's own API keys & model settings for Gemini, OpenAI, Anthropic, OpenRouter, Cloudflare Workers AI, or Custom endpoints                       | Browser `localStorage` ONLY (`resumeflow_byok_config_v2`)                                                                                | **Sensitive Secret**               | Never sent to Resume Typeset's server or Supabase; transmitted directly from the user's browser to the selected AI provider.             |
| **Rate-Limit Logs**                  | `user_id` and timestamp of job URL scrape requests                                                                                               | Supabase Postgres (`job_url_fetch_logs`)                                                                                                 | Minimal (User ID + timestamp)      | Used strictly to enforce 15 scrapes/hour per user.                                                                                       |

---

## 2. Third-Party Data Recipients

| Third Party                                                                                                        | Data Received                                                                                      | Trigger / Purpose                                                                                          | Verified In                                                                                      |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Supabase (Auth, Postgres, Storage)**                                                                             | Account credentials, profile, resumes, resume snapshots, job tracker records, uploaded attachments | Sign-in, cloud sync, Job Tracker CRUD, password reset emails                                               | `src/integrations/supabase/`, `src/lib/resume-cloud.ts`, `src/lib/job-tracker/jobs.functions.ts` |
| **User-Selected AI Provider** (Google Gemini, OpenAI, Anthropic, OpenRouter, Cloudflare Workers AI, or Custom URL) | User's API key, resume text, and pasted job descriptions                                           | Only when the user explicitly configures a BYOK key and runs an AI tool                                    | `src/lib/byok-ai.ts`, `src/lib/resume-ai.ts`                                                     |
| **Google Fonts CDN** (`fonts.googleapis.com`, `fonts.gstatic.com`)                                                 | Visitor IP address and standard HTTP browser headers                                               | Initial page load (7 bundled fonts) + hovering/selecting any of 26 lazy-loaded body fonts or 20 Name Fonts | `src/routes/__root.tsx`, `src/lib/resume-fonts.ts`                                               |
| **External Job Websites**                                                                                          | Server IP + `ResumeTypesetJobBot/1.0` User-Agent (no user PII)                                     | When a signed-in user pastes a URL into "Add Job"                                                          | `src/lib/job-tracker/url-scraper.server.ts`                                                      |
| **Cloudflare DNS-over-HTTPS** (`1.1.1.1`)                                                                          | Hostname of pasted job posting URL (no user PII)                                                   | Edge runtime DNS lookup for SSRF prevention                                                                | `src/lib/job-tracker/url-scraper.server.ts`                                                      |
| **Cloudflare Browser Run** (optional, when server PDF env vars are configured)                                      | Sanitized resume HTML for stateless PDF rendering (not persisted by Resume Typeset)                | Only when the user clicks **Download PDF** and server-side PDF export is enabled                           | `src/lib/pdf-export.functions.ts`, `src/lib/client-pdf-export.ts`                                |

_No advertising SDKs, third-party product analytics (GA4/PostHog/Mixpanel), or payment processors receive user data._

---

## 3. Cookies & Browser Storage Inventory

- **Cookies:** The application sets **no custom tracking, analytics, or advertising cookies**. Supabase Auth uses `localStorage` (not cookies) via `src/integrations/supabase/previewAuthStorage.ts`.
- **`localStorage` keys:**
  - `resumeflow_studio_v1` — Complete local copy of user's resumes (including PII & compressed photo).
  - `resumeflow_account_owner` — Last signed-in Supabase user UUID (prevents cross-account data leaks on shared browsers).
  - `resumeflow_account_synced` — Per-resume sync revisions & content hashes for conflict detection.
  - `resumeflow_byok_config_v2` — User's BYOK AI provider config and API key (plus migration cleanup of legacy keys).
  - `resumeflow_ai_model_catalog_v1` — 24-hour cached copy of the public read-only AI model catalog fetched from Supabase (`ai_model_catalog`, non-PII).
  - `resumeflow_visitor_id_v1` — Random anonymous visitor identifier for first-party zero-PII product telemetry (`F-044`); contains no email, name, or user ID.
  - `resumeflow_telemetry_opt_out_v1` — User opt-out preference (`"1"`) disabling first-party product telemetry (`src/lib/telemetry.ts`).
  - Supabase Auth session key (`sb-<project-ref>-auth-token`) — Managed by `@supabase/supabase-js`.
  - Dev-only Job Tracker local storage key (`src/lib/job-tracker/dev-local-board.ts`) — Active only in `import.meta.env.DEV`.
- **`sessionStorage` keys:**
  - `resumeflow_studio_nav_v1` — Active builder tab across reload.
  - `resumeflow_entered_studio_v1` — Tracks whether the user has passed the Landing Hero in the current tab.
  - `resumeflow_session_id_v1`, `resumeflow_session_started_v1`, `resumeflow_session_active_sec_v1`, `resumeflow_session_dedupe_v1` — Per-tab anonymous telemetry session ID, cumulative visible active seconds, and session deduplication set (`F-044`, zero PII).
  - `resumeflow_dev_test_user` / `resumeflow_dev_test_name` — Dev-only Quick Test Login toggle and display name (`import.meta.env.DEV` only).

---

## 4. User Data Export & Deletion Capabilities

| Capability                                         | Current Status      | Details                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Export individual resume**                       | **Live**            | Users can download individual resumes as PDF (`F-026`), Word `.docx` (`F-027`), or JSON backup (`F-028`).                                                                                                                                                                                                                                                                                                                     |
| **Delete individual resume**                       | **Live**            | Users can delete resumes from Overview (deletes from both `localStorage` and Supabase `resumes`). _Note: Existing `job_resume_snapshots` remain attached to jobs until those jobs are deleted._                                                                                                                                                                                                                               |
| **Delete individual job / attachment / contact**   | **Live**            | Deleting a job cascades to its contacts, interviews, offers, snapshots, attachments metadata, and activity events.                                                                                                                                                                                                                                                                                                            |
| **Clear BYOK AI key**                              | **Live**            | Users can clear their saved API key in `ByokSettingsCard`, removing it from `localStorage`.                                                                                                                                                                                                                                                                                                                                   |
| **Export all Job Tracker data (full portability)** | **Gap (Not built)** | No one-click JSON/CSV export of all jobs, contacts, interviews, offers, and attachments.                                                                                                                                                                                                                                                                                                                                      |
| **Self-serve full account deletion**               | **Live (`F-040`)**  | Accessible via Account Settings (requires typing `DELETE`). Calls `deleteAccount` (`src/lib/account.functions.ts`) to remove `job-attachments` Storage objects, delete Postgres rows (`resumes`, `jobs`, `job_stages`, `job_url_fetch_logs`, `profiles`), and call `supabaseAdmin.auth.admin.deleteUser(userId)` (requires `SUPABASE_SERVICE_ROLE_KEY` in the server environment; in Dev Test Mode clears local dev storage). |

---

## 5. Security Measures Visible in Code

- **Database isolation:** Row-Level Security (RLS) enforced on all 11 Postgres tables (`auth.uid() = user_id`), plus parent-job ownership verification on nested mutations (`87ee4cd`).
- **HTTP & CSP hardening (`src/server.ts`):** Strict Content-Security-Policy (no `unsafe-eval`, restricted `connect-src` and `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS`.
- **Upload & XSS defenses:** Magic-byte file validation on job attachments (`87ee4cd`), sandboxed iframe for attachment previews, forced `Content-Disposition: attachment` on downloads (`a6dfdba`), `safeLink()` URL scheme validation on resume links and job URLs (`bfb0482`, `c1f4f22`), and profile photo sanitization.
- **SSRF protection (`src/lib/job-tracker/url-scraper.server.ts`):** Blocks private/reserved IPv4 & IPv6 ranges (including hex/mapped forms), validates every redirect hop, enforces 1.5 MB size cap, 8s timeout, and 15 scrapes/hour rate limit.
- **Local-only AI keys:** BYOK keys stay in `localStorage` and are sent via headers (e.g., `x-goog-api-key` for Gemini, `25991d1`) rather than query parameters or backend servers.

---

## 6. Privacy Gaps & Topics for Privacy Policy and Terms of Service

**Confirmed Target Jurisdiction (2026-12-25):** **India** — primary regulatory reference is the **India Digital Personal Data Protection Act (DPDP Act)** (in addition to general privacy best practices if international users sign up).

### Gaps to Address Before Public Launch

1. **No published Privacy Policy or Terms of Service pages/links** in the UI or signup modal.
2. **No full Job Tracker data export yet** (self-serve account deletion is now live via `F-040` when `SUPABASE_SERVICE_ROLE_KEY` is configured on the server; adding one-click Job Tracker export would complete data portability alongside India DPDP Act erasure/correction rights).
3. **No retention schedule** for `job_url_fetch_logs`, archived jobs, or orphaned storage objects if an account is deleted.
4. **Google Fonts CDN calls** transmit visitor IPs to Google on load (relevant for EU/GDPR jurisdictions; self-hosting fonts is an alternative).
5. **Cross-device `localStorage` persistence:** Remind users on shared/public computers to sign out (signing out clears `OWNER_KEY`/`SYNCED_KEY`, though guest/BYOK keys in `localStorage` persist until cleared).

### Recommended Topics for a Privacy Policy & Terms of Service

- **Privacy Policy:** Categories of data collected (including sensitive salary/offer data and third-party recruiter contacts), BYOK AI direct-to-provider data flow (clarifying that the user's chosen AI provider's privacy terms govern AI requests), Supabase as subprocessor (and region), Google Fonts disclosure, browser storage explanation, retention periods, and instructions for data access/export/deletion requests.
- **Terms of Service:** Acceptable use (prohibiting abusive URL scraping or uploading unlawful files), user responsibility for third-party contact data entered into Job Tracker, user responsibility for BYOK AI API costs and provider terms, disclaimer that AI outputs and ATS scores are assistive estimates without hiring guarantees, and service availability/backup disclaimers.
