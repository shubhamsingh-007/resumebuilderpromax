# ResumeFlow Studio — End-to-End QA Test Plan

**Target:** `http://localhost:8080` (local Vite / TanStack Start dev server)  
**Test Runner:** Playwright `1.66.1` (`qa/playwright.config.ts`)  
**Viewports:** Desktop (`1440×900`, Chromium) & Mobile (`390×844`, Pixel 7 / Chromium)  
**Backend Config Observed (`.env`):** `VITE_SUPABASE_URL` / `SUPABASE_URL` → `https://c--8beefc7c-142c-4e3f-a1d1-7474c98231c9-prod.lovable.cloud` (project `akiwsbnmokxrowehspyu`)

---

## 1. Discovered Application Surface

### Routes (`src/routes/`)

| Route             | Component                          | Purpose                                                                                                                      |
| ----------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/`               | `ResumeFlowStudio` (ClientOnly)    | Start screen template gallery, Overview, Content editor, Customize panel, AI Tools hub, Live paged preview, Import/Export    |
| `/jobs`           | `JobTrackerBoard` (ClientOnly)     | Job Tracker Kanban board (guest read-only preview when signed out; full CRUD when signed in) & Resume Versions/Outcomes view |
| `/reset-password` | `ResetPassword`                    | Password recovery form (`#type=recovery` or active session check; invalid-link fallback)                                     |
| `/*` (unknown)    | `NotFoundComponent` (`__root.tsx`) | 404 fallback page with "Go home" link                                                                                        |

### API Endpoints & Server Functions

- **Supabase Auth (`/auth/v1/*`)**: `signUp`, `signInWithPassword`, `signOut`, `resetPasswordForEmail`, `updateUser`, `getSession`
- **Supabase Database (`/rest/v1/*`)**: `resumes` table (cloud sync with optimistic version numbers, conflict detection, and RLS)
- **TanStack Start Server Functions (`src/lib/job-tracker/jobs.functions.ts`)**:
  - Board & Stages: `fetchJobBoard`, `createStage`, `updateStage`, `reorderStages`, `deleteStage`
  - Jobs: `createJob`, `updateJob`, `moveJob`, `bulkMutateJobs`, `fetchJobDetail`
  - Sub-entities: `upsertContact`, `deleteContact`, `upsertInterviewRound`, `deleteInterviewRound`, `upsertJobOffer`
  - Snapshots & Files: `attachResumeSnapshot`, `uploadJobAttachment`, `getAttachmentSignedUrl`, `deleteJobAttachment`
  - Scraper: `scrapeJobUrl`
- **Client-Side BYOK AI (`src/lib/byok-ai.ts`)**: Direct browser calls to user-configured provider (Gemini, OpenAI, Anthropic, OpenRouter, Cloudflare, Custom). All AI calls are mocked in tests.

### Existing Automated Tests

- **Unit/Component (`src/test/`, 22 files + `src/lib/entry-layout.test.ts`)**: Vitest + Testing Library covering dates, rich text, pagination, layout, export, BYOK/local parser, photo, starters, cloud merge rules, job tracker domain/dialogs/guest, security headers, mobile preview.
- **E2E (`e2e/smoke.spec.ts`)**: 4 basic smoke checks (home security headers/CSP, template pick + preview, `/jobs` guest preview, `/reset-password` render).

---

## 2. User Flow Groups & Test Matrix (`qa/tests/`)

Every flow group tests: **happy path**, **empty/invalid/very-long/special-character inputs**, **refresh/back-button/double-clicks/unsaved changes**, **failed/slow API responses**, **desktop & mobile viewports**, plus **console errors, failed network requests, broken links, basic accessibility, and page load speed**.

### Group 0 — Smoke (`qa/tests/00-smoke.spec.ts`)

- Home page loads with HTTP 200, hydrates, non-empty content, zero page/console errors.

### Group 1 — Start Screen, Template Gallery, Navigation & 404 (`qa/tests/01-start-and-navigation.spec.ts`)

- First-visit Start Screen renders all 12 templates with scaled previews.
- Style filter pills (`All Templates`, `Simple`, `Modern`, `Creative`) filter accurately and update `aria-pressed`.
- Clicking a template opens the Resume Studio editor with that template selected.
- Sidebar navigation between `/` (Resume) and `/jobs` (Job Tracker), plus browser Back/Forward navigation.
- Unknown route (`/does-not-exist`) renders 404 page with working "Go home" link.
- Double-clicking template cards does not create duplicate resumes or crash.

### Group 2 — Resume CRUD & Overview (`qa/tests/02-resume-crud-overview.spec.ts`)

- Create a new resume from Overview / Start Screen.
- Rename resume (normal, empty, very long 200+ chars, special chars `<script>alert(1)</script> & émojis 🚀`).
- Duplicate resume and verify independent copy (editing copy does not mutate original).
- Switch between multiple resumes and verify active state & preview update.
- Delete resume (confirmation dialog, cancel vs. confirm, deleting the last resume).
- Reload persistence (`localStorage`) and rapid double-clicks on Create/Duplicate/Delete.

### Group 3 — Content Editor, Sections, Rich Text & Photo (`qa/tests/03-content-editor-and-inputs.spec.ts`)

- Edit Personal Details (name, job title, email, phone, location, links/socials) and verify live preview updates.
- Upload profile photo (valid PNG/JPEG, invalid file type, oversized/corrupt file, remove photo).
- Open "Add content" dialog and add sections across the 15 section types (Summary, Education, Professional Experience, Skills, Languages, Certifications, Interests, Projects, Courses, Awards, Organisations, Publications, References, Declaration, Custom).
- Add, edit, reorder, hide/show (eye toggle), and delete entries within sections.
- Rich text formatting (`RichTextField`): bold, italic, bullet/numbered lists, links, pasting special characters / HTML payloads (XSS check — no script execution in preview).
- Edge inputs: empty fields, invalid email/URLs, invalid date ranges, very long text (5,000+ chars triggering multi-page pagination), Unicode/RTL/emoji strings.
- Refresh persistence & browser back button behavior during editing.

### Group 4 — Customize Design & Live Paged Preview (`qa/tests/04-customize-and-preview.spec.ts`)

- Switch templates inside Customize without losing resume text.
- Layout & column controls (1-column vs. 2-column, left/right sidebar, section order drag/move).
- Typography: font family picker, font size, line height, name font & heading styles.
- Colors, spacing/margins, header layout, footer options, page format (`A4` vs. `US Letter`).
- Live preview zoom controls, fit-to-width, and multi-page pagination split.
- Verify settings persist across page reload.

### Group 5 — Resume Import & Export (PDF & DOCX) (`qa/tests/05-import-and-export.spec.ts`)

- **Import**: Upload a test `.docx` and test `.pdf` resume; verify fields populate cleanly. Test invalid/corrupt file upload and empty file error handling.
- **Export DOCX**: Click Download chevron → Download as Word (`.docx`); verify downloaded file is a valid ZIP/OOXML `.docx` containing the edited resume text.
- **Export PDF**: Verify Download PDF trigger & print stylesheet (`no-print` hides all UI chrome, `#resume-print-area` renders cleanly); generate actual PDF via Playwright `page.pdf()` (and/or print media emulation), open the generated PDF with `pypdf`/`pdfplumber` and render pages to images to verify text content, multi-page breaks, margins, and zero chrome leakage.

### Group 6 — AI Tools Hub & BYOK Settings (`qa/tests/06-ai-tools-and-byok.spec.ts`)

- Unconfigured state: BYOK setup banner visible, all 5 AI tool cards locked (`disabled` / lock icon).
- Configure BYOK key with mocked provider endpoint (valid key → unlocks all 5 tools; invalid 401 key → error alert; slow/timeout/500 response → loading state + graceful error recovery).
- Test all 5 AI tools with mocked responses:
  1. Resume Audit (grade & fixes)
  2. JD Matcher (paste JD, score, missing keywords, 1-click add)
  3. Bullet Polisher (before/after diff, apply)
  4. Summary Writer (3 variations, apply)
  5. Cover Letter (generate, copy)
- Edge inputs: empty JD, very long prompt (>40k chars), clearing key re-locks hub.

### Group 7 — Accounts, Cloud Sync, Conflict Resolution, Password Reset & Security (`qa/tests/07-auth-sync-and-security.spec.ts`)

- Sign-up validation (empty fields, invalid email, short password <6 chars, mocked email confirmation notice — no real emails sent).
- Login with invalid credentials (error alert), valid test account (or mocked session), and Logout.
- Cloud sync status indicator (`Saved`, `Saving`, `Offline`, `Not saved`, `Review changes`).
- Simulated offline mode + failed/slow Supabase sync API responses (local changes preserved, error status shown).
- Conflict resolution dialog (`Keep this device's version`, `Keep account version`, `Keep both`).
- `/reset-password` route: direct visit without recovery token shows invalid-link message; recovery flow validation (short password, API error, mocked success redirect).
- Access control & cross-user isolation: protected data requires auth; Account A cannot read/modify Account B's resumes or jobs.

### Group 8 — Job Tracker (`/jobs`) (`qa/tests/08-job-tracker.spec.ts`)

- Guest preview mode: sign-in banner visible, sample board rendered, search & filter work, Resume Versions tab switches cleanly, mutations prompt sign-in.
- Authenticated mode (with test account or mocked server functions):
  - Create job (happy path, empty/invalid fields, very long title/notes, special chars, double-click submit).
  - URL scraper (`scrapeJobUrl`) with mocked valid/invalid/slow/failed responses.
  - Edit job in `JobDetailSheet`: details, notes, contacts (add/edit/delete), interview rounds (add/edit/delete), offer details, attach frozen resume snapshot & view snapshot modal, upload/download/delete attachment.
  - Move job across stages, bulk select & bulk actions.
  - Stage Manager: create, rename, reorder, delete custom stages.
  - Resume Versions / Outcomes view accurately reflects linked snapshots.
  - Failed/slow server function responses show error states without losing UI stability.

### Group 9 — Mobile Responsive, Accessibility, Links & Performance (`qa/tests/09-mobile-a11y-perf.spec.ts`)

- Mobile (`390×844`) full walkthrough: Start Screen, Editor mobile bottom bars, Mobile Preview modal, Customize, AI Tools, `/jobs` board, `/reset-password` — check horizontal overflow (`scrollWidth <= clientWidth`), tap target accessibility, and modal close/back behavior.
- Automated checks across all routes: zero console errors, zero uncaught page errors, zero unexpected 4xx/5xx network responses, zero broken internal links, missing `alt` attributes, unlabeled form controls/buttons, heading hierarchy, keyboard focusability, and page load / hydration timing.
