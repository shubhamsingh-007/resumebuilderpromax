# ResumeFlow Studio — End-to-End QA Report

**Date:** 2026-12-24  
**Target URL:** `http://localhost:8080` (local Vite / TanStack Start dev server)  
**Browser & Viewports:** Chromium (Playwright `1.66.1`) — Desktop (`1440×900`) & Mobile (`390×844`, touch enabled)  
**Test Plan:** `qa/test-plan.md`  
**Test Suite:** `qa/tests/00-smoke.spec.ts` through `qa/tests/09-mobile-a11y-perf.spec.ts`  
**Application Code Modified:** None (strictly files under `qa/`)

---

## 1. Summary

### Overall Test Results

| Flow Group                        | Spec File                              | Passed | Failed | Skipped | Notes                                                                                             |
| --------------------------------- | -------------------------------------- | -----: | -----: | ------: | ------------------------------------------------------------------------------------------------- |
| **0. Smoke**                      | `00-smoke.spec.ts`                     |      1 |      0 |       0 | Home page loads HTTP 200, hydrates cleanly, 0 console/page errors (2.1s)                          |
| **1. Start Screen & Navigation**  | `01-start-and-navigation.spec.ts`      |      8 |      0 |       0 | Templates, filter tabs, `/jobs`, `/reset-password`, 404 route, Back/Forward, double-clicks        |
| **2. Resume CRUD & Overview**     | `02-resume-crud-overview.spec.ts`      |      6 |      0 |       0 | Create, rename (empty/220-char/XSS), duplicate, delete + last-resume recovery, JSON import/export |
| **3. Content Editor & Inputs**    | `03-content-editor-and-inputs.spec.ts` |      4 |      0 |       0 | Personal details, rich text, sections, long/Unicode/XSS inputs, Undo/Redo, reload persistence     |
| **4. Customize & Live Preview**   | `04-customize-and-preview.spec.ts`     |      2 |      0 |       0 | Document settings, templates, layout, font size, spacing, colors, header, links, footer           |
| **5. Import & Export (DOCX/PDF)** | `05-import-and-export.spec.ts`         |      2 |  **1** |       1 | 5A (DOCX export/import + `@media print` layout) PASSED; **5B FAILED → BUG-02**                    |
| **6. AI Tools & BYOK**            | `06-ai-tools-and-byok.spec.ts`         |      2 |  **2** |       0 | 6B (mocked BYOK + all 5 AI tools + 500 error recovery + Clear Key) PASSED; **6A FAILED → BUG-01** |
| **7. Auth, Sync, Reset & RLS**    | `07-auth-sync-and-security.spec.ts`    |      6 |      0 |       2 | Mocked signup/forgot/reset, live login/cloud sync/500 recovery/cleanup/logout, RLS anon check     |
| **8. Job Tracker (`/jobs`)**      | `08-job-tracker.spec.ts`               |      3 |  **1** |       2 | 8A (guest preview) & 8C (live CRUD + archive/restore + delete) PASSED; **8B FAILED → BUG-03**     |
| **9. Mobile UX, A11y & Perf**     | `09-mobile-a11y-perf.spec.ts`          |      2 |  **1** |       1 | 9A (overflow/a11y/links/perf) PASSED (logged **BUG-04**); **9B FAILED → BUG-05**                  |
| **Total**                         | **10 spec files**                      | **36** |  **5** |   **6** | **All 5 failures are confirmed, reproducible app bugs (0 flaky tests)**                           |

_Skipped tests (6 total)_ were intentionally scoped to a single viewport to avoid redundant live-account writes or platform-specific N/A runs: 5B on mobile (same dev-server 404 as desktop), 7.3 & 7.4 on mobile (single live-account cloud sync + single RLS API check), 8B & 8C on mobile (single live Job Tracker write/cleanup), and 9B on desktop (`MobilePreviewModal` is `< 1024px` only).

### Telemetry, Export Verification & Performance Snapshot

- **Console errors / uncaught page errors:** `0` across all passing flows.
- **Broken internal links (`/` and `/jobs`):** `0` (all checked internal routes returned `< 400`).
- **Horizontal overflow:** `0` across all 7 audited views on both desktop (`1440/1440px`) and mobile (`390/390px`).
- **Page load timings (`qa/artifacts/audit-desktop.json` & `audit-mobile.json`):**
  - Start Screen (`/`): **690ms** desktop / **648ms** mobile
  - Job Tracker (`/jobs`): **394ms** desktop / **484ms** mobile
  - Reset Password (`/reset-password`): **151ms** desktop / **158ms** mobile
- **DOCX export verification (`qa/artifacts/exported-desktop.docx`, 2,416 bytes):** Verified as a valid OOXML ZIP containing `word/document.xml` with all edited resume content (`"Vikram Nair"`, `"FinScale Systems"`, `"48%"`).
- **Print / PDF layout verification (`qa/artifacts/print-media-desktop.png`):** Visually inspected under `@media print` — clean A4 layout, crisp typography, all sections present, `0` visible `.no-print` elements, and zero UI chrome leakage.

### What Could Not Be Tested & Why

1. **Binary PDF file generation via Chromium `Page.printToPDF`:** Under macOS Seatbelt sandbox, Chromium must run with `--single-process`, which disables the out-of-process Skia PDF compositor and emits an empty 1,825-byte PDF shell. Instead, we verified the exact `@media print` stylesheet, bounding boxes, `.no-print` suppression, and visual A4 rendering via `page.emulateMedia({ media: "print" })` (`qa/artifacts/print-media-desktop.png`). Testing actual OS print-to-PDF output should be done once in a normal non-sandboxed Chrome window.
2. **Cross-user IDOR / horizontal privilege escalation (User A accessing User B's rows):** Only one test account (`obbm4u57@xoned.shop`) was available. We verified unauthenticated RLS isolation (`GET /rest/v1/resumes` with the publishable anon key returns `0` rows), but cross-account isolation between two authenticated users could not be tested without a second test account.
3. **Real email delivery (sign-up verification & password reset emails):** Per QA rules, `/auth/v1/signup`, `/auth/v1/recover`, and `/auth/v1/user` were mocked so no real emails were sent.
4. **Real external LLM API calls & job-URL scraping against live third-party sites:** All BYOK AI endpoints (Gemini / OpenAI / Anthropic) were mocked to avoid real API billing and network flakiness; real third-party job board scraping (`scrapeJobUrl`) was not executed against live external job sites.
5. **Two-device cloud sync conflict resolution dialog (`ConflictDialog`):** Requires concurrent conflicting edits from two separate sessions against the same cloud resume revision; not triggered in a single-session run.

---

## 2. Bugs (Sorted by Severity)

### BUG-01 — [High] Mobile Preview Modal Immediately Closes on Open (`useModalHistory` Race)

- **Severity:** High (Core mobile feature completely unusable)
- **Repro Test:** `qa/tests/09-mobile-a11y-perf.spec.ts` → Test `9B [BUG-05 repro]` (mobile project, 100% reproducible)
- **Steps to Reproduce:**
  1. Open `http://localhost:8080/` at a mobile viewport (`390×844`, `< 1024px`).
  2. Pick any template from the Start Screen to enter the Content editor.
  3. Tap the **"Preview"** button (`[data-testid="mobile-preview-button"]`) in the fixed bottom bar.
- **Expected Result:** Full-screen `MobilePreviewModal` (`role="dialog"`) opens and remains open until the user taps Close, presses Escape, or navigates Back.
- **Actual Result:** The modal flashes and immediately closes itself in `< 300ms`. Tracing browser history events shows the exact sequence:
  1. `history.pushState({ __TSR_index: 0, ..., __rfModal: "resume-preview" })`
  2. `history.back()` (fired by `useModalHistory` cleanup during React StrictMode / mount cycle)
  3. `history.pushState({ __TSR_index: 0, ..., __rfModal: "resume-preview" })`
  4. Async `popstate` arrives from step 2 → `handlePopState()` invokes `onOpenChange(false)`, immediately closing the modal.
- **Evidence:**
  - Screenshot: `qa/results/09-mobile-a11y-perf-Group--568a4--MobilePreviewModal-visible-mobile/test-failed-1.png`
  - Trace: `qa/results/09-mobile-a11y-perf-Group--568a4--MobilePreviewModal-visible-mobile/trace.zip`
- **Likely Files:**
  - `src/hooks/use-modal-history.ts` (lines 17–30, 44–97)
  - `src/components/ResumeFlowStudio.tsx` (line 7339, conditional mount `{view !== "overview" && mobilePreviewOpen && <MobilePreviewModal ... />}`)
- **Suggested Fix:**
  - In `useModalHistory`, ignore `popstate` events while `window.history.state?.__rfModal === modalKey` (or track a unique modal token per push rather than a static string), and avoid calling `history.back()` inside a `setTimeout(0)` on unmount when the modal is still opening/remounting. Alternatively, keep `<MobilePreviewModal open={mobilePreviewOpen} ... />` mounted while `view !== "overview"` so `open` transitions cleanly instead of mount/unmount racing with `useModalHistory`.

---

### BUG-02 — [High] Offline PDF Resume Import Fails With HTTP 404 on `pdfjs-dist` in Vite Dev Server

- **Severity:** High (Primary resume import format broken in dev environment)
- **Repro Test:** `qa/tests/05-import-and-export.spec.ts` → Test `5B [BUG-02 repro]` (desktop project, 100% reproducible)
- **Steps to Reproduce:**
  1. Open `http://localhost:8080/` and click **"Import PDF or Word"** on the Start Screen.
  2. Upload a valid text-based PDF (e.g., `qa/artifacts/sample-import.pdf`, verified readable by `pdfjs-dist/legacy/build/pdf.mjs` in Node).
- **Expected Result:** Text is extracted offline via `pdfjs-dist`, parsed into resume sections, and loaded into the editor.
- **Actual Result:** The browser requests `GET /node_modules/.vite/deps/pdfjs-dist.js?v=c9b45a22`, which returns **HTTP 404 Not Found**. `extractResumeText` catches the dynamic import failure and shows the misleading error toast: _"This file could not be opened. Check that it is a PDF or Word (.docx) file."_
- **Evidence:**
  - Repro test & sample PDF: `qa/tests/05-import-and-export.spec.ts` (Test 5B), `qa/artifacts/sample-import.pdf`
- **Likely Files:**
  - `src/lib/resume-import.ts` (lines 43–45, `await import("pdfjs-dist")`, and line 99 catch block)
  - `vite.config.ts` (`optimizeDeps` configuration)
- **Suggested Fix:**
  - Configure `optimizeDeps: { include: ["pdfjs-dist"] }` (or `exclude: ["pdfjs-dist"]` with explicit ESM worker URL via `?url`) in `vite.config.ts`, and verify with a fresh Vite cache (`rm -rf node_modules/.vite`).
  - In `extractResumeText`, distinguish module-load / worker-init failures from corrupt-PDF errors so users don't get told their valid PDF is corrupt.

---

### BUG-03 — [High] BYOK AI Hub Gate Is Bypassed Before Key Verification (and Even After 401 Failure)

- **Severity:** High (Broken gate/validation state; misleads users into thinking an invalid key is active)
- **Repro Test:** `qa/tests/06-ai-tools-and-byok.spec.ts` → Test `6A [BUG-01 repro]` (desktop & mobile projects, 100% reproducible)
- **Steps to Reproduce:**
  1. Open the **AI Tools** tab with no API key configured (hub cards are locked behind the BYOK gate).
  2. Type an invalid API key (e.g., `AIza-invalid-key`) into the BYOK API key input (`[data-testid="byok-api-key"]`).
  3. Observe the UI before clicking **"Test & Connect"**, and also after clicking **"Test & Connect"** when the provider returns HTTP 401.
- **Expected Result:** The AI Tools hub remains locked and displays the unconfigured/failed gate until `testByokConnection` succeeds.
- **Actual Result:** The moment any character is typed into `byok-api-key`, `byokConfig` updates directly, `byokReady = isByokConfigured(byokConfig)` flips to `true`, `ByokSettingsCard` switches from `mode="gate"` to `mode="pill"` showing **"Gemini Active"**, and all 5 AI tool cards (`ai-hub-card-*`) unlock—even before testing and even after a 401 failure.
- **Evidence:**
  - Repro test: `qa/tests/06-ai-tools-and-byok.spec.ts` (Test 6A, fails on both desktop and mobile)
- **Likely Files:**
  - `src/components/ResumeFlowStudio.tsx` (~line 6302, `const byokReady = isByokConfigured(byokConfig)`)
  - `src/components/ByokSettingsCard.tsx`
- **Suggested Fix:**
  - Keep a separate draft state for the BYOK form inputs and only commit to `byokConfig` (or set a `verified: boolean` flag on `ByokConfig`) after `testByokConnection` resolves successfully. Keep `byokReady` false whenever the key is unverified or failed its last test.

---

### BUG-04 — [High] Job Tracker Sign-In Race Condition Submits Guest Stage ID & Renders Raw Zod JSON Error

- **Severity:** High (Immediate error on first action after signing in on `/jobs`, plus raw internal schema leak in UI)
- **Repro Test:** `qa/tests/08-job-tracker.spec.ts` → Test `8B [BUG-03 repro]` (desktop project, 100% reproducible)
- **Steps to Reproduce:**
  1. Navigate to `/jobs` as a signed-out guest (guest preview board loads with `GUEST_PREVIEW_STAGES`, e.g., `"preview-stage-saved"`).
  2. Click **"Sign In"** on the guest banner and log in with a valid account.
  3. As soon as the login dialog closes and the guest banner disappears, click **"Add Job"** in the header, fill in Title + Company, and click **"Save Job"**.
- **Expected Result:** Either **"Add Job"** stays disabled until real cloud stages finish loading, or the dialog updates its `stage_id` when cloud stages arrive; and any validation error is displayed in plain human-readable language.
- **Actual Result:** In the brief render frame after `user` becomes truthy and before the `useEffect` resets `stages` and triggers `loadBoard()`, `loading` is still `false` and `orderedStages` still holds `GUEST_PREVIEW_STAGES`. Clicking **"Add Job"** opens `AddJobDialog` with `stage_id: "preview-stage-saved"`. Submitting fails server-side Zod UUID validation and displays the raw Zod JSON array in `role="alert"`:
  ```json
  [
    {
      "origin": "string",
      "code": "invalid_format",
      "format": "uuid",
      "path": ["stage_id"],
      "message": "Invalid UUID"
    }
  ]
  ```
- **Evidence:**
  - Screenshot: `qa/results/08-job-tracker-Group-8-Job-d642f-age-ID-or-show-raw-Zod-JSON-desktop/test-failed-1.png`
  - Trace: `qa/results/08-job-tracker-Group-8-Job-d642f-age-ID-or-show-raw-Zod-JSON-desktop/trace.zip`
- **Likely Files:**
  - `src/components/job-tracker/JobTrackerBoard.tsx` (lines 488–503, 730–745)
  - `src/components/job-tracker/AddJobDialog.tsx` (`formatJobDialogError`, lines 60–86)
- **Suggested Fix:**
  - Track `boardOwnerId` (or clear `GUEST_PREVIEW_STAGES` and set `loading = true` synchronously inside `applyUser` when transitioning from guest to authenticated) so **"Add Job"** stays disabled until cloud stages with real UUIDs are loaded.
  - Also update `AddJobDialog` to sync its selected `stageId` when `stages` prop changes, and fix `formatJobDialogError` to parse JSON-stringified Zod error arrays returned by TanStack Start server functions into friendly messages.

---

### BUG-05 — [Medium] Accessibility: 5 Form Controls in Customize Panel Lack Accessible Labels

- **Severity:** Medium (WCAG 2.1 Level A — 1.3.1 Info & Relationships / 4.1.2 Name, Role, Value)
- **Repro Test:** `qa/tests/09-mobile-a11y-perf.spec.ts` → Test `9A` (recorded in both `qa/artifacts/audit-desktop.json` and `qa/artifacts/audit-mobile.json`)
- **Steps to Reproduce:**
  1. Open any resume in the editor and switch to the **Customize** tab.
  2. Inspect the accessible names of controls in **Document Settings**, **Colors**, and **Footer**.
- **Expected Result:** Every `<select>` and `<input>` has a programmatically associated `<label htmlFor="...">` or `aria-label`.
- **Actual Result:** 5 form controls have no programmatic accessible name:
  1. Document Settings → **Language** `<select>` (`<label>` is not linked via `htmlFor`/`id`)
  2. Document Settings → **Date Format** `<select>` (`<label>` is not linked via `htmlFor`/`id`)
  3. Document Settings → **Page Format** `<select>` (`<label>` is not linked via `htmlFor`/`id`)
  4. Colors → Custom color `<input type="color">` (only has `title="Custom color"`, no `aria-label`)
  5. Footer → Optional footer text `<input type="text" placeholder="Optional footer text...">` (placeholder only, no `<label>` or `aria-label`)
- **Evidence:** `qa/artifacts/audit-desktop.json` & `qa/artifacts/audit-mobile.json` (`a11yByView.customize`)
- **Likely File:** `src/components/ResumeFlowStudio.tsx` (Customize panel: `#cust-document`, `#cust-colors`, `#cust-footer`)
- **Suggested Fix:** Add matching `id`/`htmlFor` pairs to the three `<select>` labels in `#cust-document`, add `aria-label="Custom accent color"` to the `<input type="color">`, and add `aria-label="Optional footer text"` (or a visible `<label>`) to the footer text input.

---

## 3. UX Problems

1. **Start Screen Flicker / Pop-Back on Login (`ResumeFlowStudio.tsx`):** When a signed-out user logs in from the Start Screen and their cloud account has 0 resumes, `startShown = startOpen || (onlyPlaceholder && account.status !== "loading")` hides the Start Screen during the `"loading"` state (briefly revealing the empty editor underneath) and then snaps the Start Screen back over the editor once `"saved"` resolves. Showing a clean loading state inside the Start Screen (or keeping it mounted until cloud resumes are actually present) would eliminate the jarring flash.
2. **Duplicate `role="status"` Live Regions Interfere With Screen Readers:** On `/jobs`, `@dnd-kit` mounts `#DndLiveRegion-0` with `role="status"` alongside the app's own toast `<div role="status">`. Using `aria-live="polite"` with distinct roles or labels avoids screen-reader announcement collisions.
3. **Misleading PDF Import Error Copy:** When `pdfjs-dist` fails to load (BUG-02), the toast blames the user's file (_"Check that it is a PDF or Word (.docx) file"_). Error messages should distinguish unsupported/corrupt files from client/network loading failures.
4. **Raw Schema Validation Errors Exposed to Users:** In `AddJobDialog` (BUG-04), a failed Zod check dumps raw JSON regex patterns (`/^([0-9a-fA-F]{8}-...`) directly into the red alert banner instead of a clear human message.
5. **Overview vs. Editor Navigation Asymmetry on Mobile:** Desktop has a persistent top bar with an explicit **"Overview"** button, whereas mobile uses an icon-only button (`aria-label="Back to Overview"`) on the far left of the header and hides the Job Tracker link inside the `More options` bottom sheet. Adding a subtle label or keeping Job Tracker one tap away would improve discoverability on mobile.
6. **Confirm Dialog Button Label Inconsistency:** Some destructive dialogs use **"Delete"** or **"Delete Permanently"** (Job Tracker, section deletion), while deleting a resume from Overview uses generic **"Confirm"**. Using specific verb labels (e.g., **"Delete Resume"**) makes destructive actions clearer.

---

## 4. Feature Ideas (Ranked by User Value & Effort)

|   Rank | Feature Idea                                                               | User Value | Effort | Rationale                                                                                                                                                                                                                     |
| -----: | -------------------------------------------------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  **1** | **One-Click "Tailor Resume for This Job" Bridge (`/jobs` ↔ AI Tools)**     | Very High  | Medium | Users already track job descriptions in `/jobs` and have a JD Match analyzer in AI Tools; passing a job card's JD straight into JD Match / Bullet Polisher removes manual copy-pasting.                                       |
|  **2** | **True Client-Side PDF Download (No Print Dialog Required)**               | Very High  | Medium | Relying on `window.print()` forces users to manually disable browser headers/footers and pick "Save as PDF". A direct PDF export button (or server-side headless print) gives a 1-click file download like DOCX already does. |
|  **3** | **Real-Time ATS Readability & Completeness Score in Editor**               | High       | Low    | A lightweight offline checklist (contact info present, action verbs, quantified metrics, length warning > 1–2 pages) gives immediate value without requiring a BYOK API key.                                                  |
|  **4** | **Inline Diff View & Section-Level Undo When Re-Parsing Imported Resumes** | High       | Low    | Users importing a PDF/DOCX and clicking "Re-parse with AI" currently overwrite the whole resume in one shot; showing a quick before/after preview builds trust.                                                               |
|  **5** | **Keyboard Shortcuts Cheatsheet & Quick Switcher (`Cmd/Ctrl+K`)**          | Medium     | Low    | Power users editing multiple tailored resumes and moving jobs across stages would benefit from quick resume switching, section jumping, and visible undo/redo hints.                                                          |
|  **6** | **Shareable Read-Only Public Resume Link (With Expiry/Toggle)**            | High       | Medium | Letting users publish a clean, read-only web link (with download button) for recruiters—backed by existing Supabase storage—unlocks portfolio and outreach workflows.                                                         |
|  **7** | **Job Tracker Reminders & Interview Prep Checklist**                       | High       | Medium | Adding follow-up due dates, browser/calendar `.ics` export for interview rounds, and per-round prep notes turns `/jobs` from a passive board into an active job-search assistant.                                             |
|  **8** | **Side-by-Side Resume Version Comparison**                                 | Medium     | Medium | Candidates maintaining multiple role-specific resumes (e.g., Product vs. Engineering) could compare two saved resumes or frozen job snapshots to see what changed.                                                            |
|  **9** | **CSV / JSON Export for Job Tracker Board**                                | Medium     | Low    | Resume JSON backup already exists, but `/jobs` has no export; a 1-click CSV export lets users back up or analyze their job search funnel externally.                                                                          |
| **10** | **Template-Specific Sample Data Preview Toggle**                           | Low–Medium | Low    | Letting users preview templates using _their own_ current resume content inside the Start Screen / Template Modal (rather than only John Doe sample data) speeds up template selection.                                       |

---

_End of report. Ready for your review — let me know which bugs, UX issues, or features you'd like to prioritize._
