# Maintaining Documentation — Resume Typeset

- **Purpose:** Lightweight rules to keep `/docs` accurate as Resume Typeset evolves, plus a ready-to-paste instruction snippet for AI coding tools.
- **Last updated:** 2026-12-25 (verified against commit `32fcf0e`).
- **Status:** Active guide.

---

## 1. Documentation Update Rules

Treat documentation updates as part of the same commit or pull request as the code change:

| When You Change...                                                                                    | Must Update in the Same PR / Commit                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Add, modify, gate, or remove a user-facing feature                                                    | `docs/product/feature-inventory.md` (assign next `F-###` ID or update status/files) **and** `docs/CHANGELOG.md` (under `[Unreleased]`) |
| Change product scope, user journeys, or confirm a `DRAFT` intent section                              | `docs/product/prd.md` (remove `DRAFT, needs confirmation` tag once confirmed by product owner)                                         |
| Add/change a route, state store, export pipeline, env var, or third-party integration                 | `docs/architecture/overview.md` (names and purposes only for env vars—never values)                                                    |
| Add or modify a database migration, table, column, RLS policy, or Resume JSON field                   | `docs/architecture/data-model.md` (including ERD and PII column markers)                                                               |
| Add, upgrade, or remove a dependency, font, icon pack, template, or static asset                      | `docs/legal/third-party-licenses.md`                                                                                                   |
| Collect a new personal data field, add a cookie/`localStorage` key, or send data to a new third party | `docs/legal/data-and-privacy-notes.md`                                                                                                 |
| Add a new doc file under `/docs`                                                                      | `docs/README.md` (add link + confidence report row)                                                                                    |

---

## 2. Release & Commit Hygiene

1. **Update headers:** Whenever you edit a doc, update its `Last updated` date and commit hash.
2. **Never commit secrets:** Only document environment variable **names and purposes**, never values.
3. **Never overwrite `/docs/screenshots/` accidentally:** Only replace screenshots when intentionally refreshing visual docs.
4. **Verify links & Mermaid diagrams:** Before merging, check that every cited `src/` or `drizzle/` file path still exists and that Mermaid blocks render cleanly.

---

## 3. Ready-to-Paste Snippet for AI Coding Tools

Paste the snippet below into your root-level AI instruction file (for example, `AGENTS.md`, `CLAUDE.md`, or `.cursorrules`) when you are ready for AI coding assistants to enforce these rules automatically. _(Note: This snippet has NOT been added to any root-level file automatically.)_

```markdown
## Documentation Maintenance Rules

This repository maintains living product, architecture, and legal documentation under `/docs` (indexed in `/docs/README.md`). Whenever you make code changes:

1. **Features:** Any new, modified, gated, or removed feature MUST update `/docs/product/feature-inventory.md` (using `F-###` IDs and verified file paths) and add a human-readable entry under `[Unreleased]` in `/docs/CHANGELOG.md` in the same change.
2. **Database & JSON Schema:** Any migration in `drizzle/migrations/` or change to the Resume JSON structure MUST update `/docs/architecture/data-model.md` (including the Mermaid ERD and PII annotations).
3. **Architecture & Env Vars:** Any new route, server function, storage bucket, third-party integration, or environment variable MUST update `/docs/architecture/overview.md` (list env var names and purposes only—NEVER print or commit secret values).
4. **Dependencies & Assets:** Any added or removed npm dependency, font, template, or asset MUST update `/docs/legal/third-party-licenses.md` and flag copyleft (`GPL`/`AGPL`/`LGPL`/`MPL`) or unknown licenses.
5. **Privacy & Storage:** Any new PII field, third-party data recipient, cookie, or `localStorage`/`sessionStorage` key MUST update `/docs/legal/data-and-privacy-notes.md`.
6. **Facts vs. Intent:** Only document behavior verified in the codebase with exact file paths. Mark unconfirmed product intent as `DRAFT, needs confirmation`.
```
