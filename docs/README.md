# Resume Typeset — Documentation Index

- **Purpose:** Central navigation hub for all product, architecture, changelog, legal, and maintenance documentation for Resume Typeset (`resumebuilderpromax`), plus a confidence report on what is verified vs. inferred vs. unknown.
- **Last updated:** 2026-12-25 (verified against commit `32fcf0e` + uncommitted working-tree changes).
- **Status:** Complete initial baseline; intent sections in PRD await product owner confirmation.

---

## Document Index

| Document | Category | One-Line Description |
|---|---|---|
| [Feature Inventory](./product/feature-inventory.md) | Product | Complete code-verified catalog of all 39 features (`F-001`–`F-039`), partial/dead code, and roadmap status. |
| [Product Requirements Document (PRD)](./product/prd.md) | Product | Reverse-engineered PRD with verified user journeys, functional scope, and `DRAFT` intent/metrics for owner review. |
| [Architecture Overview](./architecture/overview.md) | Architecture | Tech stack (React 19 + TanStack Start + Vite + Nitro + Supabase), diagrams, export pipeline, env vars, and tech debt. |
| [Data Model](./architecture/data-model.md) | Architecture | ERD and field-level reference for all 11 Postgres tables, `job-attachments` Storage bucket, and Resume JSON with PII markers. |
| [Changelog](./CHANGELOG.md) | History | Keep a Changelog history reconstructed from git commits (grouped by month) plus uncommitted working-tree changes. |
| [Third-Party Licenses](./legal/third-party-licenses.md) | Legal | SPDX license audit of all direct and flagged transitive npm dependencies plus templates, fonts, icons, and assets. |
| [Data & Privacy Notes](./legal/data-and-privacy-notes.md) | Legal | Personal data inventory, third-party recipients, browser storage keys, security controls, and Privacy Policy / ToS gaps. |
| [Maintaining Docs](./maintaining-docs.md) | Process | Simple rules to keep `/docs` current and a ready-to-paste instruction snippet for AI coding tools. |

*Existing visual assets:* UI screenshots used by the root `README.md` are preserved untouched in [`docs/screenshots/`](./screenshots/).

---

## Documentation Confidence Report

| Document | Verified from Code | Inferred / Proposed (`DRAFT`) | Unknown / Needs Owner Input |
|---|---|---|---|
| **[Feature Inventory](./product/feature-inventory.md)** | All 39 features (`F-001`–`F-039`), exact routes, UI locations, file paths, dependencies, dead code (30 UI + 4 non-UI files), and working-tree additions. | None. | Exact target launch scope/timeline for `Planned` items (dark mode, email reminders, cover letter templates, additional resume templates). |
| **[PRD](./product/prd.md)** | User journeys (Mermaid flows), functional scope linked to `F-###`, technical constraints (CSP, quotas, print-to-PDF), confirmed Target Users & Non-Goals (no dark mode, no follow-up email reminders), India jurisdiction. | Problem statement, value proposition, architectural non-goals, and proposed KPIs (marked `DRAFT, needs confirmation`). | Monetization plan, analytics choice. |
| **[Architecture Overview](./architecture/overview.md)** | Full tech stack & versions (TanStack Start/Vite/Nitro, not Next.js), repo layout, SSR/CSP headers, auth/sync flow, preview/PDF/DOCX pipeline, env var names, test/build scripts, tech debt. | High-level system context grouping. | Production hosting domain, CI/CD pipeline configuration outside the repo, and backup/DR procedures on Supabase. |
| **[Data Model](./architecture/data-model.md)** | All 11 Postgres tables, column types, constraints, RLS policies, Storage bucket, and Resume/Customize JSON shape. | PII sensitivity classifications (standard privacy practice). | Data retention periods for archived jobs, snapshots, and `job_url_fetch_logs`. |
| **[Changelog](./CHANGELOG.md)** | Every commit hash, date, and change summary from `git log` (`c261c4a` to `32fcf0e`) plus current working-tree diff. | Human-friendly grouping into Keep a Changelog sections (`Added`, `Changed`, `Fixed`, `Removed`). | Semantic version numbering scheme (no git tags currently exist). |
| **[Third-Party Licenses](./legal/third-party-licenses.md)** | SPDX licenses for all 60 direct runtime, 25 direct dev, and 617 transitive packages from `package-lock.json`; original repo templates & sample personas. | Build-time vs. runtime impact summary of `MPL-2.0` (`lightningcss`) and `CC-BY-4.0` (`caniuse-lite`). | Exact individual licenses of all 53 Google Font families if ever self-hosted; origin/license of `public/favicon.ico` and `public/favicon.svg`. |
| **[Data & Privacy Notes](./legal/data-and-privacy-notes.md)** | All DB/Storage/browser storage keys, third-party endpoints, security controls (RLS, CSP, SSRF, magic bytes), missing export/delete UI, and confirmed **India** target jurisdiction. | Recommended Privacy Policy and Terms of Service topics. | Legal entity name, contact email for privacy requests, and Supabase hosting region. |
| **[Maintaining Docs](./maintaining-docs.md)** | File paths and repo conventions. | Maintenance checklist and AI instruction snippet. | Confirmed (2026-12-25): keep snippet in `docs/maintaining-docs.md` only; do not modify root `AGENTS.md`. |
