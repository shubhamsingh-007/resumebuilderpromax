# Architecture Overview — Resume Typeset

- **Purpose:** Technical architecture reference covering tech stack, repository layout, routing, state, auth, database, storage, third-party services, export pipelines, environment variables, local development, diagrams, and technical debt.
- **Last updated:** 2026-12-28 (verified against final `feat/v2-funnel-overhaul` changes merged into `main`).
- **Status:** Verified from codebase.

---

## 1. Tech Stack & Versions

> **Stack clarification:** The project is built on **React 19 + TanStack Start + Vite + Nitro**, not Next.js.

| Layer                             | Technology                                                               | Version (`package.json`)                             | Notes                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **UI Framework**                  | React / React DOM                                                        | `^19.2.0`                                            | Client & SSR rendering                                                                                      |
| **Full-Stack Router & SSR**       | TanStack Start / TanStack Router                                         | `1.168.61` / `1.170.42`                              | File-based routing in `src/routes/`, server functions (`createServerFn`)                                    |
| **Server Runtime / Bundler**      | Vite / Nitro                                                             | `8.1.7` / `3.0.260603-beta`                          | Configured via `@lovable.dev/vite-tanstack-config` `2.31.0` (Cloudflare Workers target)                     |
| **Language**                      | TypeScript                                                               | `^5.8.3`                                             | Strict checking via `tsc --noEmit`                                                                          |
| **Styling & Components**          | Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI primitives, Lucide React | `^4.3.5`, Radix `1.x`–`2.x`, `^0.575.0`              | Custom design tokens in `src/styles.css`                                                                    |
| **Drag & Drop**                   | `@dnd-kit/core`, `@dnd-kit/sortable`                                     | `^6.3.1`, `^10.0.0`                                  | Used for Kanban board, section order, entry order, and contact fields                                       |
| **Server State & Validation**     | TanStack React Query, Zod                                                | `^5.101.1`, `^4.6.7`                                 | Zod runs in `jitless: true` mode (`src/router.tsx`, `src/lib/job-tracker/jobs.functions.ts`) for strict CSP |
| **Backend / Auth / DB / Storage** | `@supabase/supabase-js`                                                  | `^2.120.1`                                           | Supabase Auth, Postgres with RLS, and private Storage bucket `job-attachments`                              |
| **Migrations**                    | `drizzle-kit` / `drizzle-orm`                                            | `0.x`                                                | SQL migrations stored in `drizzle/migrations/`; `drizzle/schema.ts` is blank                                |
| **Client Document Processing**    | `pdfjs-dist`, `fflate`                                                   | `^6.5.438`, `^0.8.4`                                 | PDF text import (`pdfjs-dist`), DOCX import & OOXML export (`fflate`)                                       |
| **Testing & Linting**             | Vitest, Testing Library, Playwright, ESLint, Prettier                    | `^4.1.12`, `^16.0.0`, `^1.66.1`, `^9.32.0`, `^3.7.3` | 27 Vitest suites (221 tests) + Playwright E2E smoke & QA suites                                             |

---

## 2. Repository Structure

```text
resumebuilderpromax/
├── drizzle/
│   ├── migrations/              # SQL migrations 0000..0004 + Drizzle metadata snapshots
│   └── schema.ts                # Intentionally blank (schema defined in SQL migrations)
├── docs/
│   ├── screenshots/             # UI screenshots referenced by root README.md
│   ├── product/                 # Feature inventory & PRD
│   ├── architecture/            # Architecture overview & data model
│   └── legal/                   # Third-party licenses & data/privacy notes
├── e2e/                         # Playwright smoke tests (desktop + mobile)
├── public/                      # Static assets (favicon.ico, favicon.svg)
├── qa/                          # QA test plan, report, and extended Playwright specs
├── src/
│   ├── components/
│   │   ├── job-tracker/         # Kanban board, AddJobDialog, JobDetailSheet, Snapshots, Outcomes
│   │   ├── ui/                  # Radix-based UI primitives (subset active; 30 unused)
│   │   └── *.tsx                # ResumeFlowStudio, LandingHero, AiToolsHub, LayoutEditor, etc.
│   ├── hooks/                   # use-resume-account, use-mobile, use-media-query, use-modal-history
│   ├── integrations/supabase/   # Supabase browser client, auth middleware, DB types, preview storage
│   ├── lib/
│   │   ├── job-tracker/         # Server functions, URL scraper, types, guest preview, dev local board
│   │   └── *.ts                 # BYOK AI, resume AI, DOCX/import/pagination/cloud sync/fonts/photo
│   ├── routes/                  # __root.tsx, index.tsx (/), jobs.tsx (/jobs), reset-password.tsx, admin.analytics.tsx
│   ├── router.tsx               # TanStack Router setup + Zod jitless config
│   ├── server.ts                # Custom SSR fetch handler with CSP & HTTP security headers
│   ├── start.ts                 # TanStack Start request middleware registration
│   └── styles.css               # Tailwind v4 theme tokens + @media print rules
├── .env / .env.example          # Public Supabase client identifiers (no private secrets)
├── package.json                 # Scripts, dependencies, overrides
└── vite.config.ts               # Vite + TanStack Start + Nitro + Tailwind config
```

---

## 3. System Context & Component Diagrams

### System Context Diagram

```mermaid
flowchart LR
    User[Job Seeker Browser]

    subgraph App["Resume Typeset (TanStack Start + Nitro)"]
        UI[React 19 SPA / SSR UI]
        SSR[Server Functions & SSR Handler<br/>src/server.ts & jobs.functions.ts]
    end

    SBAuth[(Supabase Auth)]
    SBDB[(Supabase Postgres<br/>11 Tables + RLS)]
    SBStore[(Supabase Storage<br/>job-attachments)]
    Fonts[Google Fonts CDN]
    AI[User's BYOK AI Provider<br/>Gemini / OpenAI / Anthropic /<br/>OpenRouter / CF / Custom]
    JobSite[External Job Boards<br/>HTML / JSON-LD]
    DoH[Cloudflare DoH 1.1.1.1<br/>SSRF DNS Check]

    User <--> UI
    UI <--> SSR
    UI <--> SBAuth
    UI <--> SBDB
    UI --> Fonts
    UI -- "Direct browser fetch<br/>(user's localStorage key)" --> AI
    SSR <--> SBDB
    SSR <--> SBStore
    SSR -- "SSRF-checked fetch" --> JobSite
    SSR --> DoH
```

### Component Diagram

```mermaid
flowchart TB
    Root[src/routes/__root.tsx<br/>QueryClientProvider + Fonts + Error Boundary]
    Root --> RIndex[src/routes/index.tsx<br/>ResumeFlowStudio]
    Root --> RJobs[src/routes/jobs.tsx<br/>JobTrackerBoard]
    Root --> RReset[src/routes/reset-password.tsx<br/>ResetPassword]

    subgraph Builder["Resume Builder (/)"]
        RIndex --> Hero[LandingHero]
        RIndex --> Start[ResumeStart]
        RIndex --> Sidebar[AppSidebar + MobileEditorBars]
        RIndex --> Editor[Content / Customize Editors<br/>RichTextField, LayoutEditor, FontPicker,<br/>HeaderCustomizer, EntryLayoutEditor]
        RIndex --> AIHub[AiToolsHub + ByokSettingsCard]
        RIndex --> Preview[Paged ResumePreview + MobilePreviewModal]
        RIndex --> Export[DownloadMenu -> Print PDF / resume-docx.ts]
        RIndex --> Sync[use-resume-account + resume-cloud.ts + ResumeSync]
    end

    subgraph Tracker["Job Tracker (/jobs)"]
        RJobs --> Kanban[Kanban Board + StageManagerDialog]
        RJobs --> AddJob[AddJobDialog -> url-scraper.server.ts]
        RJobs --> Detail[JobDetailSheet<br/>Contacts, Interviews, Offers, Attachments]
        RJobs --> Outcomes[ResumeOutcomesView + ResumeSnapshotModal]
        RJobs --> JobsFn[jobs.functions.ts<br/>TanStack createServerFn]
    end
```

---

## 4. Routing, Rendering & State Management

- **Routing (`src/routes/`):** File-based TanStack Router generates `src/routeTree.gen.ts` automatically. Active routes include `/` (`index.tsx`), `/jobs` (`jobs.tsx`), `/templates` (`templates.index.tsx`), `/templates/$slug` (`templates.$slug.tsx`), `/resume-for/$role` (`resume-for.$role.tsx`), `/sitemap.txt` (`sitemap[.]txt.ts`), `/reset-password` (`reset-password.tsx`), and the private founder-only `/admin/analytics` (`admin.analytics.tsx`, `noindex`).
- **SSR & Security Wrapper (`src/server.ts`):** Wraps the TanStack Start handler to attach strict security headers on every response: `Content-Security-Policy` (restricting `script-src`, `style-src`, `font-src`, `connect-src`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.
- **State Management:**
  - **Resume Builder (`/`):** Uses React state inside `ResumeFlowStudio.tsx` with an in-memory undo/redo stack, persisted automatically to `localStorage` (`resumeflow_studio_v1`), synchronized across open browser tabs via the `storage` event, and synced to Supabase Postgres via `use-resume-account.ts` when signed in.
  - **Job Tracker (`/jobs`):** Uses TanStack React Query (`@tanstack/react-query`) calling TanStack Start server functions (`src/lib/job-tracker/jobs.functions.ts`). Guests receive an in-memory sample board (`guest-preview.ts`); dev-only test users use `localStorage` (`dev-local-board.ts`).
  - **Navigation Persistence:** Active views/tabs persist in `sessionStorage` (`src/lib/studio-nav-state.ts`, `src/lib/job-tracker/nav-state.ts`).

---

## 5. Authentication, Database & File Storage

- **Authentication:** Supabase Email & Password auth (`src/integrations/supabase/client.ts`).
  - Browser sessions are stored via `src/integrations/supabase/previewAuthStorage.ts` (uses `localStorage` normally, or `postMessage` broker inside Lovable preview iframes).
  - Server functions receive the user's Supabase JWT via `src/integrations/supabase/auth-attacher.ts` and validate it on the server via `src/integrations/supabase/auth-middleware.ts`, constructing an RLS-scoped Supabase client per request.
  - In local development (`import.meta.env.DEV`), `src/lib/dev-test-auth.ts` provides a one-click **Quick Test Login** stored in `sessionStorage` (`resumeflow_dev_test_user`).
- **Database:** Supabase Postgres with Row-Level Security (RLS) enabled on all 11 tables (`auth.uid() = user_id` or `auth.uid() = id`). See [Data Model](./data-model.md) for the complete ERD and schemas.
- **File Storage:**
  - **Job Attachments:** Stored in a private Supabase Storage bucket (`job-attachments`), keyed by `{user_id}/{job_id}/{uuid}-{filename}`. Uploads validate magic bytes, enforce 10 MB per file and 50 MB total per user, and downloads use short-lived signed URLs with `Content-Disposition: attachment`.
  - **Resume Profile Photos:** Resized/compressed client-side to max 1200px (`src/lib/resume-photo.ts`) and stored as base64 data URLs inside the resume JSON (`resumes.data.personal.photo`).

---

## 6. Third-Party Services

| Service                                                                                            | Purpose                                                                                          | Direction                                               | Data Sent                                                                            |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Supabase** (Auth, Postgres, Storage)                                                             | User accounts, password-reset emails, cloud resume sync, Job Tracker DB & file attachments       | Client & Server -> Supabase                             | Account email/password, resume JSON, job applications, contacts, offers, attachments |
| **Google Fonts CDN**                                                                               | Loads 7 bundled + 26 lazy-loaded body fonts & 20 Name fonts (`src/lib/resume-fonts.ts`)          | Browser -> `fonts.googleapis.com` / `fonts.gstatic.com` | Standard HTTP font stylesheet/file requests (IP, User-Agent)                         |
| **User's BYOK AI Provider** (Gemini, OpenAI, Anthropic, OpenRouter, Cloudflare Workers AI, Custom) | ATS scoring, bullet rewrites, summaries, skill suggestions, cover letters (`src/lib/byok-ai.ts`) | **Browser directly -> Provider** (no backend proxy)     | User's API key + resume text + pasted job description                                |
| **External Job Websites**                                                                          | Server-side HTML scraping for "Add job by URL" (`url-scraper.server.ts`)                         | Server -> Target job URL                                | GET request with `ResumeTypesetJobBot/1.0` User-Agent (no user PII)                  |
| **Cloudflare DoH (`1.1.1.1`)**                                                                     | Edge DNS resolution fallback for SSRF IP checks (`url-scraper.server.ts`)                        | Server -> `https://1.1.1.1/dns-query`                   | Target job posting hostname only                                                     |
| **Lovable Error Reporting**                                                                        | Optional client error hook (`src/lib/lovable-error-reporting.ts`)                                | Browser -> parent/host if configured                    | Runtime error details                                                                |

_Not used in this codebase:_ No Stripe/payment processor, no Google Analytics/PostHog/Mixpanel, no third-party transactional email service (Resend/SendGrid/Postmark) beyond Supabase Auth's built-in recovery emails.

---

## 7. Resume Preview & Export Pipeline

1. **Live Paginated Preview (`src/lib/resume-pagination.ts` & `ResumeFlowStudio.tsx`):**
   - Renders resume sections into an offscreen/measured DOM container matching exact A4 (`210mm × 297mm`) or US Letter (`8.5in × 11in`) dimensions and user margins.
   - `usePagedLayout` computes block heights and slices sections/items into discrete page arrays (handling two-column main/sidebar splits and manual page breaks).
2. **PDF Export (`DownloadMenu.tsx`, `src/styles.css`):**
   - Enforces the Download Login Gate (`F-029`) if the user is not signed in.
   - Invokes `window.print()`. Dedicated `@media print` CSS hides all editor chrome, keeps `ResumePreview` mounted (`c97d23f`), removes page gaps/shadows, and applies exact `@page` size and zero-blank-leading-page rules (`f380186`).
3. **Word (`.docx`) Export (`src/lib/resume-docx.ts`):**
   - Pure client-side OOXML generator that builds `[Content_Types].xml`, `_rels/.rels`, `word/_rels/document.xml.rels`, `word/document.xml`, and `word/styles.xml`, then compresses them into a `.docx` ZIP archive via `fflate.zipSync`.
   - Preserves margins, line-height, clickable external hyperlinks, bold/italic/underline rich-text runs, entry layout, and all 12 heading styles.

---

## 8. Sequence Diagrams for Main Flows

### Flow 1: Sign In & Cloud Resume Sync

```mermaid
sequenceDiagram
    actor U as User
    participant UI as ResumeAccount / Studio
    participant Auth as Supabase Auth
    participant Cloud as resume-cloud.ts
    participant DB as Supabase Postgres (resumes)

    U->>UI: Submit email & password
    UI->>Auth: signInWithPassword()
    Auth-->>UI: Session JWT + User ID
    UI->>Cloud: fetchAccountResumes(userId)
    Cloud->>DB: SELECT id, data, revision FROM resumes
    DB-->>Cloud: AccountResume[]
    Cloud->>Cloud: reconcileResumes(cloud, local, localOwner, known)
    alt Conflicts detected
        Cloud-->>UI: conflicts[] -> open ResumeSync conflict dialog
    else Clean merge
        Cloud->>DB: saveAccountResume() with optimistic revision check
        DB-->>UI: Updated revision + "Saved" status
    end
```

### Flow 2: Edit Resume & Live Paginated Preview

```mermaid
sequenceDiagram
    actor U as User
    participant Ed as Content / Customize Editor
    participant State as ResumeFlowStudio State
    participant LS as localStorage
    participant Pag as usePagedLayout
    participant Sync as use-resume-account

    U->>Ed: Edit text, drag entry, or adjust slider
    Ed->>State: Update active resume + push undo snapshot
    State->>LS: persistResumesToStorage(resumeflow_studio_v1)
    State->>Pag: Re-measure blocks for A4/Letter geometry
    Pag-->>State: Updated page slices rendered in ResumePreview
    opt Signed in
        State->>Sync: Debounced saveAccountResume(baseRevision)
        Sync-->>State: Revision N+1 confirmed
    end
```

### Flow 3: Export PDF (with Login Gate)

```mermaid
sequenceDiagram
    actor U as User
    participant Menu as DownloadMenu
    participant Auth as Account Hook
    participant Modal as ResumeAccount Modal
    participant Browser as Browser Print Engine

    U->>Menu: Click Download -> PDF
    Menu->>Auth: Check signed-in user (Supabase or Dev Test)
    alt Guest (not signed in)
        Menu->>Modal: Open Sign In modal (store pendingExport="pdf")
        U->>Modal: Sign in / Sign up
        Modal-->>Menu: Auth succeeds -> resume pendingExport
    end
    Menu->>Browser: window.print() with @media print CSS
    Browser-->>U: Print / Save as PDF dialog (A4 or US Letter)
```

---

## 9. Environment Variables

_Names and purposes only; values are never documented._

| Variable Name                   | Scope       | Committed in `.env`?              | Purpose                                                                                                                                                                                    |
| ------------------------------- | ----------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SUPABASE_URL`                  | Server      | Yes (public URL)                  | Supabase project API URL for server functions and auth middleware.                                                                                                                         |
| `SUPABASE_PUBLISHABLE_KEY`      | Server      | Yes (public anon/publishable key) | Supabase client-safe publishable key used by `auth-middleware.ts` to create user-JWT-scoped RLS clients.                                                                                   |
| `SUPABASE_PROJECT_ID`           | Server      | Yes (public ID)                   | Supabase project reference identifier.                                                                                                                                                     |
| `VITE_SUPABASE_URL`             | Client      | Yes (public URL)                  | Exposed to browser bundle by Vite for `src/integrations/supabase/client.ts`.                                                                                                               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Client      | Yes (public anon/publishable key) | Exposed to browser bundle by Vite for Supabase Auth & RLS queries.                                                                                                                         |
| `VITE_SUPABASE_PROJECT_ID`      | Client      | Yes (public ID)                   | Exposed to browser bundle by Vite for project reference.                                                                                                                                   |
| `SUPABASE_SERVICE_ROLE_KEY`       | Server only | **No**                            | Used by `src/lib/account.functions.ts` (via `src/integrations/supabase/client.server.ts`) for self-serve account deletion (`deleteAccount`). Must NEVER be committed or exposed to client. |
| `CF_ACCOUNT_ID`                   | Server only | **No**                            | Optional Cloudflare account ID used by `src/lib/pdf-export.functions.ts` for 1-tap server-side PDF rendering via Cloudflare Browser Run REST API `/pdf`. Falls back to `window.print()` when unset. |
| `CF_BROWSER_RENDERING_API_TOKEN`  | Server only | **No**                            | Optional Cloudflare API token with `Browser Rendering - Edit` permission used by `src/lib/pdf-export.functions.ts` for 1-tap server-side PDF rendering. Must NEVER be committed or exposed to client. |
| `LOVABLE_CRON_SECRET`             | Server only | **No**                            | Referenced only in unused `src/integrations/supabase/cron-auth.ts` for future scheduled job authentication.                                                                                |
| `LOVABLE_CRON_SECRET_PREVIOUS`    | Server only | **No**                            | Optional rotation secret referenced in unused `src/integrations/supabase/cron-auth.ts`.                                                                                                    |

> **Security check:** `.env` is intentionally tracked in git for Lovable Cloud publishing (`32fcf0e`) and contains **only** the 6 public client-safe Supabase variables above. No private secrets or service-role keys are committed in the repository.

---

## 10. Build, Deployment & Running Locally

### Local Development

```bash
# 1. Install dependencies
npm install

# 2. Ensure .env has the public Supabase variables (see .env.example)
# 3. Start the Vite + TanStack Start dev server (default: http://localhost:5173)
npm run dev
```

### Verification & Build Scripts

| Command            | Purpose                                                     |
| ------------------ | ----------------------------------------------------------- |
| `npm run dev`      | Starts local Vite dev server with HMR                       |
| `npm run build`    | Production SSR + client build (`vite build` + Nitro)        |
| `npm run preview`  | Preview built output locally                                |
| `npm test`         | Run all 27 Vitest unit/component test suites (`vitest run`) |
| `npm run test:e2e` | Run Playwright desktop & mobile E2E smoke tests             |
| `npm run lint`     | Run ESLint across the repository                            |
| `npm run format`   | Format codebase with Prettier                               |

### Deployment Setup

- Configured via `@lovable.dev/vite-tanstack-config` (`vite.config.ts`) and Nitro (`3.0.260603-beta`), targeting edge deployment (Cloudflare Workers / Lovable Cloud).

---

## 11. Known Technical Debt & Risks

1. **Monolithic studio component:** `src/components/ResumeFlowStudio.tsx` is ~3,800+ lines and holds templates, state, editors, preview rendering, and sync wiring in one file. Splitting into focused modules would improve maintainability and HMR speed.
2. **Dead UI & server code:** 30 unused shadcn/ui components in `src/components/ui/` (and heavy unused deps like `recharts`, `cmdk`, `vaul`, `embla-carousel-react`) plus 3 unused files (`SectionOrderList.tsx`, `cron-auth.ts`, `resume-export-html.ts`) add maintenance noise.
3. **Blank `drizzle/schema.ts`:** Migrations live as raw SQL in `drizzle/migrations/`, while TypeScript types are generated separately in `src/integrations/supabase/types.ts`; there is no single Drizzle TypeScript schema source of truth.
4. **Browser-dependent PDF export:** Relying on `window.print()` avoids server headless-browser costs and security risks (an older unauthenticated server PDF endpoint was removed in `4544b9d`), but output fidelity varies slightly across browsers.
5. **Uncommitted working-tree changes:** Recent features (Landing Hero, download login gate, email hint, draggable contacts, dev test login) need to be committed to `main` so git history and CI stay in sync.
