# Third-Party Licenses & Asset Register — Resume Typeset

- **Purpose:** Inventory of third-party npm dependencies (direct and flagged transitive) and repository/external visual assets, with SPDX licenses and risk flags.
- **Last updated:** 2026-12-25 (verified against `package.json`, `package-lock.json`, and repo files at commit `32fcf0e`).
- **Status:** Verified from lockfile and repository assets; unverified asset origins marked **Needs verification**.

> **Disclaimer:** This document is a technical inventory compiled from package metadata and repository files. **This is not legal advice.** Consult a qualified attorney before relying on license classifications for commercial distribution.

---

## 1. Executive Summary & Risk Flags

A full scan of `package.json` and `package-lock.json` (60 direct runtime dependencies, 25 direct dev dependencies, and 617 transitive packages) found:

- **Strong Copyleft (`GPL`, `AGPL`, `LGPL`):** **0 packages found.**
- **Non-Commercial Licenses:** **0 packages found.**
- **Weak Copyleft (`MPL-2.0`):** **12 transitive build-time packages** (`lightningcss` `1.33.0` and its 11 OS/CPU native binary packages, pulled in by Tailwind CSS v4). These run only at build time to compile CSS and are not shipped in client JavaScript bundles, and `MPL-2.0` permits combination with proprietary or differently licensed code so long as modifications to MPL-licensed files themselves remain under `MPL-2.0`.
- **Attribution Data License (`CC-BY-4.0`):** **1 transitive build-time package** (`caniuse-lite` `1.0.30001835`), used at build time for browser compatibility lookups.
- **Assets Needing Verification:** Individual Google Font family licenses (typically SIL OFL 1.1 or Apache-2.0) and `public/favicon.ico` / `public/favicon.svg` origin should be verified before commercial launch.

---

## 2. Flagged Transitive Dependencies (Copyleft / Non-Standard / Dual)

| Package | Version | SPDX License | License Type | Dependency Type | Where Used / Pulled In By | Risk Note |
|---|---|---|---|---|---|---|
| `lightningcss` (+ 11 platform binaries: `lightningcss-darwin-arm64`, `lightningcss-linux-x64-gnu`, etc.) | `1.33.0` | `MPL-2.0` | Weak copyleft | Transitive | Build-time CSS bundling via `@tailwindcss/vite` (`tailwindcss` v4) | Build tool only; not redistributed in browser JS. File-level copyleft applies only if `lightningcss` source itself is modified. |
| `caniuse-lite` | `1.0.30001835` | `CC-BY-4.0` | Attribution (data) | Transitive | Build-time browser prefix/target database | Build-time dependency; if bundled, requires attribution to caniuse.com. |
| `victory-vendor` | `36.9.2` | `MIT AND ISC` | Permissive (dual) | Transitive | Pulled in by `recharts` (currently unused in active app code) | Both MIT and ISC are permissive; removing unused `recharts` eliminates this tree. |

---

## 3. Direct Runtime Dependencies (`package.json`)

All 60 direct runtime dependencies use permissive licenses (`MIT`, `ISC`, or `Apache-2.0`).

| Package | Version | SPDX License | License Type | Direct / Transitive | Where Used |
|---|---|---|---|---|---|
| `react`, `react-dom` | `^19.2.0` | `MIT` | Permissive | Direct | Core UI rendering (`src/`) |
| `@tanstack/react-start` | `1.168.61` | `MIT` | Permissive | Direct | SSR & server functions (`src/server.ts`, `jobs.functions.ts`) |
| `@tanstack/react-router`, `@tanstack/router-plugin` | `1.170.42` / `1.168.43` | `MIT` | Permissive | Direct | File-based routing (`src/routes/`, `src/router.tsx`) |
| `@tanstack/react-query` | `^5.101.1` | `MIT` | Permissive | Direct | Job Tracker server-state caching (`JobTrackerBoard.tsx`) |
| `@supabase/supabase-js` | `^2.120.1` | `MIT` | Permissive | Direct | Auth, Postgres RLS queries, Storage (`src/integrations/supabase/`) |
| `tailwindcss`, `@tailwindcss/vite` | `^4.3.5` | `MIT` | Permissive | Direct | Styling system (`src/styles.css`, `vite.config.ts`) |
| `tw-animate-css` | `^1.3.4` | `MIT` | Permissive | Direct | CSS utility animations (`src/styles.css`) |
| `lucide-react` | `^0.575.0` | `ISC` | Permissive | Direct | UI icons across builder and Job Tracker |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | `^6.3.1` / `^10.0.0` / `^3.2.2` | `MIT` | Permissive | Direct | Kanban drag-and-drop, section/entry/contact reordering |
| `pdfjs-dist` | `^6.5.438` | `Apache-2.0` | Permissive | Direct | Client-side PDF resume import (`src/lib/resume-import.ts`) |
| `fflate` | `^0.8.4` | `MIT` | Permissive | Direct | Client-side DOCX ZIP import & export (`resume-import.ts`, `resume-docx.ts`) |
| `zod` | `^4.6.7` | `MIT` | Permissive | Direct | Input & JSON validation (`jobs.functions.ts`, `resume-import.ts`) |
| `date-fns` | `^4.1.0` | `MIT` | Permissive | Direct | Date formatting & calendar helpers |
| `react-day-picker` | `^9.14.0` | `MIT` | Permissive | Direct | Date pickers (`src/components/ui/date-pickers.tsx`) |
| `class-variance-authority`, `clsx`, `tailwind-merge` | `^0.7.1` / `^2.1.1` / `^3.5.0` | `Apache-2.0` / `MIT` / `MIT` | Permissive | Direct | Conditional Tailwind class composition (`src/lib/utils.ts`) |
| `vite-tsconfig-paths` | `^6.0.2` | `MIT` | Permissive | Direct | `@/` path alias resolution (`vite.config.ts`) |
| `@radix-ui/react-dialog`, `dropdown-menu`, `label`, `popover`, `select`, `separator`, `slot`, `tabs`, `toggle`, `tooltip` (10 active primitives) | `^1.1.x`–`^2.2.x` | `MIT` | Permissive | Direct | Active UI modals, dropdowns, tabs, selects, tooltips (`src/components/ui/`) |
| `@radix-ui/react-accordion`, `alert-dialog`, `aspect-ratio`, `avatar`, `checkbox`, `collapsible`, `context-menu`, `hover-card`, `menubar`, `navigation-menu`, `progress`, `radio-group`, `scroll-area`, `slider`, `switch`, `toggle-group` (16 unused primitives) | `^1.1.x`–`^2.2.x` | `MIT` | Permissive | Direct | Only imported by unused `src/components/ui/*.tsx` scaffolding |
| `@hookform/resolvers`, `react-hook-form`, `cmdk`, `embla-carousel-react`, `input-otp`, `react-resizable-panels`, `recharts`, `sonner`, `vaul` (9 unused UI packages) | Various | `MIT` | Permissive | Direct | Only imported by unused `src/components/ui/*.tsx` scaffolding (candidates for cleanup) |

---

## 4. Direct Dev Dependencies (`package.json`)

All 25 direct dev dependencies use permissive licenses (`MIT`, `Apache-2.0`, or `Unlicense`).

| Package | Version | SPDX License | License Type | Direct / Transitive | Where Used |
|---|---|---|---|---|---|
| `vite`, `@vitejs/plugin-react` | `8.1.7` / `^5.2.0` | `MIT` | Permissive | Direct (dev) | Dev server & production bundler |
| `nitro` | `3.0.260603-beta` | `MIT` | Permissive | Direct (dev) | Edge/SSR server build adapter |
| `@lovable.dev/vite-tanstack-config` | `2.31.0` | `MIT` | Permissive | Direct (dev) | Vite + TanStack Start preset (`vite.config.ts`) |
| `typescript`, `@types/node`, `@types/react`, `@types/react-dom` | `^5.8.3` / `^22.16.5` / `^19.2.0` | `Apache-2.0` / `MIT` | Permissive | Direct (dev) | Type checking |
| `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` | `^4.1.12` / `^16.0.0` / `^6.6.0` / `^20.0.3` | `MIT` | Permissive | Direct (dev) | Unit & component test suite (`npm test`) |
| `@playwright/test` | `^1.66.1` | `Apache-2.0` | Permissive | Direct (dev) | Desktop & mobile E2E tests (`e2e/`, `qa/`) |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-config-prettier`, `eslint-plugin-prettier`, `prettier`, `globals` | Various | `MIT` | Permissive | Direct (dev) | Linting & code formatting |
| `drizzle-kit`, `drizzle-orm` | `0.x` | `Apache-2.0` | Permissive | Direct (dev) | SQL migration tooling (`drizzle/`) |
| `postgres` | `^4.3.0` | `Unlicense` | Permissive (Public Domain) | Direct (dev) | Postgres driver for migration tooling |

---

## 5. Repository & External Assets (Templates, Fonts, Icons, Images)

| Asset Category | Location / Source | License | Type | Verification Status | Notes |
|---|---|---|---|---|---|
| **12 Resume Templates** | `src/components/ResumeFlowStudio.tsx` (`DESIGN_TEMPLATES`) | Project-owned original React/CSS code | Proprietary / Project | Verified | Authored directly in repository; no third-party LaTeX or Word templates embedded. |
| **3 Sample Personas** | `src/lib/sample-resumes.ts` (`Elena Vance`, `Marcus Chen`, `Priya Nair`) | Project-owned fictional data | Proprietary / Project | Verified | Fictional starter profiles authored in repository. |
| **Google Fonts (33 body + 20 Name Fonts)** | Loaded dynamically from `fonts.googleapis.com` (`src/lib/resume-fonts.ts`, `src/routes/__root.tsx`) | Mostly `OFL-1.1` (SIL Open Font License) or `Apache-2.0` | Permissive (open fonts) | **Needs verification** | Verify the exact license of each of the 53 font families on Google Fonts if self-hosting or bundling font files in the future. |
| **UI Icons** | `lucide-react` (`^0.575.0`) + `src/components/BrandMark.tsx` | `ISC` (`lucide-react`); original SVG (`BrandMark.tsx`) | Permissive / Project | Verified | Clean commercial-safe icon license. |
| **Favicons** | `public/favicon.ico`, `public/favicon.svg` | Unknown | Unknown | **Needs verification** | Binary/SVG assets in `public/`; origin and copyright status are not recorded in the repo. |
| **Documentation Screenshots** | `docs/screenshots/*.png` (6 files) | Project-owned app screenshots | Proprietary / Project | Verified | Captures of Resume Typeset UI referenced by root `README.md`. |
