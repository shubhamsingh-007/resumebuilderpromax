# Changelog — Resume Typeset

- **Purpose:** Human-readable history of notable product, architecture, and security changes reconstructed from git history in [Keep a Changelog](https://keepachangelog.com/) format.
- **Last updated:** 2026-12-25 (verified against commit `32fcf0e`, grouped by month since no git version tags exist).
- **Status:** Verified from `git log` and local working tree.

---

## [Unreleased] — Working Tree (Local Changes on Top of `32fcf0e`)

### Added
- **Landing hero page** (`src/components/LandingHero.tsx`): FlowCV-inspired entry screen with `Start Building Free` / `Open Resumes` CTAs, live template showcase, Job Tracker & Resume Snapshots spotlight, multi-provider BYOK AI highlight, interactive FAQ accordion, and footer Privacy Policy / Terms of Service / Contact placeholders; clicking the top-left Resume Typeset logo navigates back to the hero page.
- **Download login gate**: Guests can build and preview resumes without signing in, and are prompted to sign in when clicking Download PDF or Word (automatically resuming export after sign-in).
- **Draggable contact fields**: Users can reorder personal header contact fields via drag-and-drop.
- **Non-blocking email hint**: Gentle inline warning under the Personal Details email field when the entered address is not a valid email format (`name@domain.tld`), without blocking edits or saving.
- **Dev-only Quick Test Login** (`src/lib/dev-test-auth.ts`, `src/lib/job-tracker/dev-local-board.ts`): Local-dev (`import.meta.env.DEV`) one-click test account supporting both the Resume Builder and a `localStorage`-backed Job Tracker board.
- **Account Settings & self-serve account deletion (`F-040`)** (`src/components/ResumeAccount.tsx`, `src/lib/account.functions.ts`, `src/hooks/use-resume-account.ts`): Clicking the signed-in account section in the sidebar (`/` & `/jobs`), editor header dropdown, mobile options sheet, or Start Screen now opens an Account Settings modal showing account name, email, sign-in method (Google, Email & Password, or Dev Test), member-since date, and sync status, with display name editing, password reset email & inline password change, logout, and permanent account deletion (purging Storage attachments, Postgres data, and Supabase Auth user).
- **Inline section customizations (`F-041`)** (`src/components/InlineSectionCustomizations.tsx`, `src/components/customizers/SectionCustomizerCards.tsx`, `src/lib/section-customization-map.ts`): Added a FlowCV-style collapsible **Show / Hide customizations for this section** drawer directly below the **Done** button inside the Content editor for Personal Details and every section type (Summary, Work Experience, Internships, Education, Skills, Languages, Interests, Certifications, Courses, Awards, Projects, Declaration, and Custom sections), displaying only the applicable customization cards with clear `This section` / `All entries` / `All sections` scope badges and shared single-source-of-truth components with the Customize tab.
- **FlowCV-style Colors customization overhaul (`F-021`)** (`src/lib/resume-colors.ts`, `src/components/ColorsCustomizer.tsx`, `src/components/ResumeFlowStudio.tsx`, `src/lib/resume-docx.ts`): Added `Full Page` / `Header` / `Border` visual placement cards, `Single` / `Multi` / `Image` modes (hiding `Multi` in `Border` mode), 16 single swatches (`None` + 14 presets + custom color wheel), 4 Full Page + 8 Header multi-color presets with `Custom` Text/Background/Accent pickers, `Border` thickness (`S`/`M`/`L`) and per-side toggles (`Top`/`Bottom`/`Right`/`Left`) supporting both solid and image frames, `Image` mode with 6 built-in offline SVG textures + custom image upload + `Colors suggested based on your image` palette swatches, and 10 granular `Apply Accent Color` checkboxes wired into `ResumePreview` and backward-compatible normalization.
- **FlowCV-style Link Styling & Footer customization (`F-042`)** (`src/lib/link-footer-style.ts`, `src/components/customizers/SectionCustomizerCards.tsx`, `src/components/InlineSectionCustomizations.tsx`, `src/components/ResumeFlowStudio.tsx`): Upgraded `LinksCustomizerCard` to **Link Styling** (`Underline`, `Blue color`, `Link icon`, plus collapsible `Advanced Settings` with `Apply underline and blue color to header` toggles for `Email`, `Phone`, `LinkedIn`, and conditional `Website`, while keeping `Clickable PDF hyperlinks` and `Hide https:// prefix`) and added `FooterCustomizerCard` (`Page numbers`, `Email`, `Name`, plus collapsible `Advanced Settings` with `Custom footer` toggle and input), wired into `ResumePreview` inline rich-text links, header contacts, and page footers with backward-compatible normalization.
- **App accent color theme (`F-043`)** (`src/lib/app-accent.ts`, `src/styles.css`, `src/components/ResumeAccount.tsx`, `src/hooks/use-resume-account.ts`, `src/routes/__root.tsx`, and 33 UI components): Migrated hardcoded app-chrome accent hexes to semantic Tailwind v4 `@theme inline` brand tokens (`brand-primary`, `brand-primary-hover`, `brand-selected-bg`, `brand-selected-text`, `--brand-primary-rgb`) and added a curated 6-preset **Appearance** picker (`Refined Pink`, `Royal Indigo`, `Ocean Blue`, `Deep Teal`, `Forest Emerald`, `Warm Terracotta` — no custom color picker) in **Account Settings** with live preview, multi-tab `localStorage` sync, Supabase Auth `user_metadata.app_accent` cloud sync, and automatic reset on sign-out, while keeping resume content colors untouched.
- **Automatic BYOK fallback API key & provider failover (`F-030`)** (`src/lib/byok-ai.ts`, `src/components/ByokSettingsCard.tsx`, `src/components/ResumeFlowStudio.tsx`): Added an optional **Automatic Fallback Key** section in BYOK API Settings (supporting a second key on the same provider or any other supported provider). When the primary provider fails due to high demand, rate limits (`429`), quota exhaustion (`402`), transient server outages (`500`/`502`/`503`/`504`/`529`), or timeouts, `callByokAI` automatically retries using the fallback key and surfaces a subtle toast notification; invalid auth (`401`) errors still surface directly so misconfigured keys are never masked. `testByokConnection` verifies both primary and fallback keys on save.
- **Same-key model step-down, `404` self-healing & zero-deploy remote AI model catalog (`F-030`)** (`src/lib/ai-model-catalog.ts`, `src/lib/byok-ai.ts`, `src/components/ByokSettingsCard.tsx`, `src/components/ResumeFlowStudio.tsx`, `src/routes/__root.tsx`, `supabase/ai_model_catalog.sql`): Added cost-safe same-key model fallback (on by default via a single checkbox in BYOK Settings, e.g. `gemini-helium` -> `gemini-3.8-flash` -> `gemini-3.5-flash-lite`; skipped on account-wide `402`/billing quota errors so requests jump straight to the fallback key), one-shot `404` retired-model auto-migration, and a read-only Supabase `ai_model_catalog` registry with a 24-hour `localStorage` cache (`resumeflow_ai_model_catalog_v1`), bundled offline fallback, and silent background refresh whenever provider errors occur.

### Changed
- Replaced all remaining native `<select>` dropdowns with custom Radix `Select` components for consistent styling.

---

## [2026-12]

### Added
- **Initial ResumeFlow Studio application** (`321f041`, `1a6e7ea`): Scaffolded React + TanStack Start + Vite app and migrated core resume builder with built-in AI tools.
- **Paginated preview & Word-style rich text** (`f5b957b`, `84fd670`, `3ee88b0`, `76b9168`, `b1d5903`): Multi-page preview with realistic page gaps matching PDF output, independent editor/preview scrolling, Word-style bold/italic/underline, paragraph alignment, selected-text hyperlinks, and draggable subheadings with visibility toggles.
- **Accounts, cloud sync & conflict resolution** (`a34771f`, `99f1645`, `eb506b0`, `1129ee6`): Supabase email/password accounts, Postgres `profiles` & `resumes` tables with optimistic `revision` concurrency, sync status indicator, multi-device conflict resolution dialog, and cross-account isolation.
- **Start screen & PDF/Word import** (`9f4c31c`, `2f7556a`, `a8895c7`): Guided onboarding with templates, blank resumes, client-side PDF/DOCX import, full Add Content section library, and graceful handling when deleting the last resume.
- **Typography, layout & customization overhaul** (`e0ad25a`, `302f593`, `0f9c2e1`, `acaf0ef`, `35bac07`): 33 body fonts with hover preview, 20 FlowCV-style Name Fonts, 12 section heading styles, Header icon/typography controls, drag handles and column-aware page breaks in two-column layouts, Entry layout overhaul, client-side `.docx` export, and mobile responsive bars + Preview modal.
- **BYOK AI Hub & connection testing** (`acaf0ef`, `35bac07`, `aec352d`, `7c7d4b2`): Multi-provider Bring-Your-Own-Key AI settings stored exclusively in `localStorage`, live connection test gating AI tools, and redesigned Guided AI Hub.
- **Job Tracker full vertical slice** (`0e3c6a6`, `aec352d`): Postgres schema (9 tables + private `job-attachments` Storage bucket), drag-and-drop Kanban board, custom stages, server-side URL scraper, job detail drawer (notes, contacts, interviews, offers, attachments, activity timeline), immutable resume snapshots, resume outcomes analytics, and interactive guest preview.
- **Playwright E2E test suite & project README** (`66f38f4`, `e9b557e`, `fbdce59`, `4a362e1`): Desktop and mobile smoke tests (`e2e/smoke.spec.ts`) and repository documentation with screenshots.

### Changed
- **Download menu & print layout** (`f8c1fd2`, `f380186`): Simplified Download menu to PDF & Word (`.docx`), removed blank leading print page, and excluded Lovable badges from printed PDFs.
- **Security hardening** (`b6ef3f3`, `5e69aa5`, `bfb0482`, `87ee4cd`, `25991d1`, `c156a54`, `c1f4f22`, `a6dfdba`): Added strict CSP and HTTP security headers on SSR responses; fixed IPv6 hex SSRF bypass and added Cloudflare DoH DNS fallback; validated URLs and contact `href`s against unsafe schemes; enforced parent-job ownership, upload magic-byte checks, sandboxed preview iframe, and `Content-Disposition: attachment` on downloads; moved Gemini BYOK key to request header with `AbortController` timeouts.
- **Code quality & strict TypeScript** (`c821436`, `6184c64`, `2074724`, `fefcfe2`, `32fcf0e`): Removed `@ts-nocheck` from `ResumeFlowStudio.tsx`, aligned sidebar layout and account icons, fixed editor tab switching, synced `package-lock.json`, and tracked public `.env` for Lovable Cloud publishing.

### Fixed
- **PDF print & mobile modal bugs** (`c97d23f`, `dd6422c`): Kept `ResumePreview` mounted during `@media print` for reliable A4/Letter export; fixed `useModalHistory` under React StrictMode so the mobile Preview modal stays open.
- **Job Tracker bugs** (`077d7b6`, `87bc837`, `f64e61e`, `7a7fd6e`, `eb191c9`, `15857fb`, `d5b5736`): Preserved local timezone when editing interview times; checked batch Supabase errors; synced `AddJobDialog` stage selection and cleared stale guest stage IDs on sign-in; formatted Zod errors cleanly; exposed Job Tracker navigation on mobile.
- **Export, import, photo & CSP fixes** (`d0cc61a`, `1a84f12`, `3cef565`, `54d3f23`, `6b0cc36`, `e1f914c`, `fb03a7c`): Compressed uploaded photos to max 1200px and surfaced `localStorage` quota errors; preserved underline, clickable links, custom margins, and line-height in DOCX export; validated JSON backup imports; enabled Zod `jitless` mode globally to eliminate CSP `eval` violations.

### Removed
- **Unauthenticated server PDF endpoint** (`4544b9d`): Removed unused `renderResumePdf` server endpoint to eliminate SSRF/DoS surface.
- **Leftover scaffolding & branding** (`d9ab2d9`, `89715c4`, `e13b17a`): Removed leftover Lovable meta branding tags and unused BYOK storage key constants.

---

## [2026-04]

### Added
- **Repository initialization** (`c261c4a`): Initial repository template with `.gitignore`.
