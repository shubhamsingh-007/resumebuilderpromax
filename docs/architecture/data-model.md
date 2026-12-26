# Data Model — Resume Typeset

- **Purpose:** Complete database schema reference (all 11 Postgres tables, 1 Storage bucket, constraints, RLS policies, ERD) plus the JSON schema of resume content and customization settings, with every personal data (PII) field explicitly marked.
- **Last updated:** 2026-12-25 (verified against commit `32fcf0e`).
- **Status:** Verified from `drizzle/migrations/0000..0004` and `src/integrations/supabase/types.ts`.

---

## 1. Migrations & Schema Management

- **Migration directory:** `drizzle/migrations/`
  - `0000_create_resumes.sql` — Creates `public.resumes` table and RLS policy.
  - `0001_create_profiles.sql` — Creates `public.profiles` table, RLS policy, and `auth.users` signup trigger.
  - `0002_add_resume_revision.sql` — Adds `revision` integer column to `public.resumes` for optimistic concurrency.
  - `0003_create_job_tracker.sql` / `0004_apply_job_tracker_schema.sql` — Creates all 9 Job Tracker tables (`job_stages`, `jobs`, `job_resume_snapshots`, `job_contacts`, `job_interview_rounds`, `job_offers`, `job_attachments`, `job_activity_events`, `job_url_fetch_logs`), indexes, check constraints, RLS policies, and the private `job-attachments` Storage bucket.
- **TypeScript types:** Generated in `src/integrations/supabase/types.ts`.
- **Drizzle ORM schema file:** `drizzle/schema.ts` is intentionally blank; SQL migration files are the source of truth.
- **Row-Level Security (RLS):** Enabled on **every** table in `public`. All policies restrict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to rows where `auth.uid() = user_id` (or `auth.uid() = id` on `profiles`).

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "1:1 id"
    AUTH_USERS ||--o{ RESUMES : "owns"
    AUTH_USERS ||--o{ JOB_STAGES : "owns"
    AUTH_USERS ||--o{ JOBS : "owns"
    AUTH_USERS ||--o{ JOB_URL_FETCH_LOGS : "rate-limits"

    JOB_STAGES ||--o{ JOBS : "stage_id (RESTRICT)"
    JOBS ||--o{ JOB_RESUME_SNAPSHOTS : "job_id (CASCADE)"
    JOBS ||--o{ JOB_CONTACTS : "job_id (CASCADE)"
    JOBS ||--o{ JOB_INTERVIEW_ROUNDS : "job_id (CASCADE)"
    JOBS ||--o| JOB_OFFERS : "job_id UNIQUE (CASCADE)"
    JOBS ||--o{ JOB_ATTACHMENTS : "job_id (CASCADE)"
    JOBS ||--o{ JOB_ACTIVITY_EVENTS : "job_id (CASCADE)"

    PROFILES {
        uuid id PK
        text display_name "PII"
        timestamptz created_at
        timestamptz updated_at
    }

    RESUMES {
        uuid user_id PK
        text id PK
        text name
        jsonb data "PII inside JSON"
        int revision
        timestamptz created_at
        timestamptz updated_at
    }

    JOB_STAGES {
        uuid id PK
        uuid user_id
        text name
        text color
        int position
        boolean is_applied_stage
    }

    JOBS {
        uuid id PK
        uuid user_id
        uuid stage_id FK
        int position
        text title
        text company
        text location
        text work_mode
        text job_type
        text source_url
        text priority
        date date_applied
        timestamptz next_follow_up_at
        timestamptz archived_at
    }

    JOB_RESUME_SNAPSHOTS {
        uuid id PK
        uuid user_id
        uuid job_id FK
        text resume_id
        text resume_name
        int resume_revision
        jsonb snapshot_data "PII inside JSON"
        timestamptz captured_at
    }

    JOB_CONTACTS {
        uuid id PK
        uuid user_id
        uuid job_id FK
        text name "PII"
        text role
        text email "PII"
        text phone "PII"
        text linkedin_url "PII"
    }

    JOB_INTERVIEW_ROUNDS {
        uuid id PK
        uuid user_id
        uuid job_id FK
        text round_type
        timestamptz scheduled_at
        text interviewer "PII"
        text outcome
    }

    JOB_OFFERS {
        uuid id PK
        uuid user_id
        uuid job_id UK
        int offered_base "Sensitive/Financial"
        int offered_bonus "Sensitive/Financial"
        text offered_equity
        text currency
    }

    JOB_ATTACHMENTS {
        uuid id PK
        uuid user_id
        uuid job_id FK
        text file_name "May contain PII"
        text storage_path UK
        int size_bytes
        text category
    }

    JOB_ACTIVITY_EVENTS {
        uuid id PK
        uuid user_id
        uuid job_id FK
        text event_type
        text summary
        jsonb metadata
    }

    JOB_URL_FETCH_LOGS {
        uuid id PK
        uuid user_id
        timestamptz created_at
    }
```

---

## 3. Database Entities & Personal Data Classification

### `public.profiles`

| Field          | Type          | Constraints / Default                            | Personal Data? | Description                      |
| -------------- | ------------- | ------------------------------------------------ | -------------- | -------------------------------- |
| `id`           | `uuid`        | `PK`, FK -> `auth.users(id)` `ON DELETE CASCADE` | Yes (User ID)  | Matches Supabase Auth user UUID. |
| `display_name` | `text`        | Nullable                                         | **Yes (PII)**  | Optional display name.           |
| `created_at`   | `timestamptz` | `NOT NULL DEFAULT now()`                         | No             | Account profile creation time.   |
| `updated_at`   | `timestamptz` | `NOT NULL DEFAULT now()`                         | No             | Last profile update time.        |

_Note: User email address, salted password hash, and non-PII UI preferences (such as `user_metadata.app_accent` for the 6-preset app chrome accent theme) live in Supabase's managed `auth.users` schema._

### `public.resumes`

| Field        | Type          | Constraints / Default                               | Personal Data?     | Description                                                                                          |
| ------------ | ------------- | --------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------- |
| `user_id`    | `uuid`        | Composite `PK(user_id, id)`, FK -> `auth.users(id)` | Yes (User ID)      | Owner user UUID.                                                                                     |
| `id`         | `text`        | Composite `PK(user_id, id)`                         | No                 | Client-generated unique resume ID.                                                                   |
| `name`       | `text`        | `NOT NULL`                                          | Possibly           | User-chosen resume label (e.g., "Senior PM Resume").                                                 |
| `data`       | `jsonb`       | `NOT NULL`                                          | **Yes (High PII)** | Complete resume JSON (contact info, photo, work/education history, layout settings — see Section 4). |
| `revision`   | `integer`     | `NOT NULL DEFAULT 1`                                | No                 | Monotonic counter used for optimistic concurrency conflict detection (`src/lib/resume-cloud.ts`).    |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                            | No                 | Creation timestamp.                                                                                  |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()`                            | No                 | Last sync timestamp.                                                                                 |

### `public.job_stages`

| Field                       | Type          | Constraints / Default          | Personal Data? | Description                                                      |
| --------------------------- | ------------- | ------------------------------ | -------------- | ---------------------------------------------------------------- |
| `id`                        | `uuid`        | `PK DEFAULT gen_random_uuid()` | No             | Stage UUID.                                                      |
| `user_id`                   | `uuid`        | `NOT NULL`                     | Yes (User ID)  | Owner user UUID.                                                 |
| `name`                      | `text`        | `NOT NULL`                     | No             | Column title (e.g., Saved, Applied, Interview, Offer, Rejected). |
| `color`                     | `text`        | `NOT NULL`                     | No             | Hex or palette token for column accent.                          |
| `position`                  | `integer`     | `NOT NULL`                     | No             | Display order on Kanban board.                                   |
| `is_applied_stage`          | `boolean`     | `NOT NULL DEFAULT false`       | No             | When true, moving a job here auto-populates `jobs.date_applied`. |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()`       | No             | Audit timestamps.                                                |

### `public.jobs`

| Field                          | Type          | Constraints / Default                                                      | Personal Data?   | Description                                          |
| ------------------------------ | ------------- | -------------------------------------------------------------------------- | ---------------- | ---------------------------------------------------- |
| `id`                           | `uuid`        | `PK DEFAULT gen_random_uuid()`                                             | No               | Job application UUID.                                |
| `user_id`                      | `uuid`        | `NOT NULL`                                                                 | Yes (User ID)    | Owner user UUID.                                     |
| `stage_id`                     | `uuid`        | `NOT NULL`, FK -> `job_stages(id)` `ON DELETE RESTRICT`                    | No               | Current pipeline stage.                              |
| `position`                     | `integer`     | `NOT NULL DEFAULT 0`                                                       | No               | Sort order within stage column.                      |
| `title`                        | `text`        | `NOT NULL`                                                                 | No               | Job role title.                                      |
| `company`                      | `text`        | `NOT NULL`                                                                 | No               | Employer name.                                       |
| `location`                     | `text`        | Nullable                                                                   | No               | Job location.                                        |
| `work_mode`                    | `text`        | `CHECK` in `('remote','hybrid','onsite','unspecified')`                    | No               | Remote/hybrid/onsite classification.                 |
| `job_type`                     | `text`        | `CHECK` in `('full_time','part_time','contract','internship','freelance')` | No               | Employment type.                                     |
| `source_url` / `source_name`   | `text`        | Nullable                                                                   | No               | Original posting URL and extracted domain name.      |
| `date_posted` / `date_applied` | `date`        | Nullable                                                                   | Career data      | Posting date and date user applied.                  |
| `priority`                     | `text`        | `CHECK` in `('low','medium','high')`                                       | No               | User-assigned priority.                              |
| `description`                  | `text`        | Nullable                                                                   | No               | Scraped or pasted job description.                   |
| `notes`                        | `text`        | Nullable                                                                   | **Possibly PII** | Free-form personal application notes.                |
| `archived_at`                  | `timestamptz` | Nullable                                                                   | No               | Soft-archive timestamp.                              |
| `next_follow_up_at`            | `timestamptz` | Nullable                                                                   | Career data      | Planned follow-up date (no email reminder sent yet). |
| `created_at` / `updated_at`    | `timestamptz` | `NOT NULL DEFAULT now()`                                                   | No               | Audit timestamps.                                    |

### `public.job_resume_snapshots`

| Field             | Type          | Constraints / Default                            | Personal Data?     | Description                                              |
| ----------------- | ------------- | ------------------------------------------------ | ------------------ | -------------------------------------------------------- |
| `id`              | `uuid`        | `PK DEFAULT gen_random_uuid()`                   | No                 | Snapshot UUID.                                           |
| `user_id`         | `uuid`        | `NOT NULL`                                       | Yes (User ID)      | Owner user UUID.                                         |
| `job_id`          | `uuid`        | `NOT NULL`, FK -> `jobs(id)` `ON DELETE CASCADE` | No                 | Linked job application.                                  |
| `resume_id`       | `text`        | `NOT NULL`                                       | No                 | Source resume ID at capture time.                        |
| `resume_name`     | `text`        | `NOT NULL`                                       | Possibly           | Source resume name at capture time.                      |
| `resume_revision` | `integer`     | Nullable                                         | No                 | Source resume revision number at capture time.           |
| `snapshot_data`   | `jsonb`       | `NOT NULL`                                       | **Yes (High PII)** | Immutable frozen copy of the full resume JSON submitted. |
| `captured_at`     | `timestamptz` | `NOT NULL DEFAULT now()`                         | No                 | Timestamp when snapshot was frozen.                      |

### `public.job_contacts`

| Field                       | Type          | Constraints / Default                            | Personal Data?            | Description                       |
| --------------------------- | ------------- | ------------------------------------------------ | ------------------------- | --------------------------------- |
| `id`                        | `uuid`        | `PK DEFAULT gen_random_uuid()`                   | No                        | Contact UUID.                     |
| `user_id`                   | `uuid`        | `NOT NULL`                                       | Yes (User ID)             | Owner user UUID.                  |
| `job_id`                    | `uuid`        | `NOT NULL`, FK -> `jobs(id)` `ON DELETE CASCADE` | No                        | Linked job application.           |
| `name`                      | `text`        | `NOT NULL`                                       | **Yes (Third-party PII)** | Recruiter or hiring manager name. |
| `role`                      | `text`        | Nullable                                         | No                        | Contact's job title.              |
| `email`                     | `text`        | Nullable                                         | **Yes (Third-party PII)** | Contact's email address.          |
| `phone`                     | `text`        | Nullable                                         | **Yes (Third-party PII)** | Contact's phone number.           |
| `linkedin_url`              | `text`        | Nullable                                         | **Yes (Third-party PII)** | Contact's LinkedIn profile URL.   |
| `notes`                     | `text`        | Nullable                                         | **Possibly PII**          | Outreach or conversation notes.   |
| `last_contacted_at`         | `timestamptz` | Nullable                                         | No                        | Last interaction date.            |
| `created_at` / `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()`                         | No                        | Audit timestamps.                 |

### `public.job_interview_rounds`

| Field                                                | Type          | Constraints / Default                                  | Personal Data?            | Description                                             |
| ---------------------------------------------------- | ------------- | ------------------------------------------------------ | ------------------------- | ------------------------------------------------------- |
| `id`                                                 | `uuid`        | `PK DEFAULT gen_random_uuid()`                         | No                        | Interview round UUID.                                   |
| `user_id`                                            | `uuid`        | `NOT NULL`                                             | Yes (User ID)             | Owner user UUID.                                        |
| `job_id`                                             | `uuid`        | `NOT NULL`, FK -> `jobs(id)` `ON DELETE CASCADE`       | No                        | Linked job application.                                 |
| `round_type`                                         | `text`        | `NOT NULL`                                             | No                        | Round label (e.g., Recruiter Screen, Technical, Final). |
| `scheduled_at`                                       | `timestamptz` | Nullable                                               | Career data               | Interview date/time.                                    |
| `interviewer`                                        | `text`        | Nullable                                               | **Yes (Third-party PII)** | Interviewer name(s).                                    |
| `format_or_link`                                     | `text`        | Nullable                                               | Possibly                  | Video meeting URL or office address.                    |
| `prep_notes` / `questions_asked` / `follow_up_notes` | `text`        | Nullable                                               | Possibly                  | Free-form interview prep and retrospective notes.       |
| `outcome`                                            | `text`        | `CHECK` in `('pending','passed','failed','cancelled')` | Career data               | Round outcome.                                          |
| `position`                                           | `integer`     | `NOT NULL DEFAULT 0`                                   | No                        | Order of rounds.                                        |
| `created_at` / `updated_at`                          | `timestamptz` | `NOT NULL DEFAULT now()`                               | No                        | Audit timestamps.                                       |

### `public.job_offers`

| Field                                     | Type          | Constraints / Default                                   | Personal Data?               | Description                           |
| ----------------------------------------- | ------------- | ------------------------------------------------------- | ---------------------------- | ------------------------------------- |
| `id`                                      | `uuid`        | `PK DEFAULT gen_random_uuid()`                          | No                           | Offer UUID.                           |
| `user_id`                                 | `uuid`        | `NOT NULL`                                              | Yes (User ID)                | Owner user UUID.                      |
| `job_id`                                  | `uuid`        | `NOT NULL UNIQUE`, FK -> `jobs(id)` `ON DELETE CASCADE` | No                           | 1:1 link to job application.          |
| `posted_salary_min` / `posted_salary_max` | `integer`     | Nullable                                                | No                           | Job posting salary range.             |
| `expected_salary`                         | `integer`     | Nullable                                                | **Yes (Financial PII)**      | User's target compensation.           |
| `offered_base` / `offered_bonus`          | `integer`     | Nullable                                                | **Yes (Financial PII)**      | Offered base salary and bonus.        |
| `offered_equity` / `offered_benefits`     | `text`        | Nullable                                                | **Yes (Financial PII)**      | Equity grant and benefits notes.      |
| `currency`                                | `text`        | `NOT NULL DEFAULT 'USD'`                                | No                           | ISO currency code.                    |
| `response_deadline`                       | `date`        | Nullable                                                | Career data                  | Offer expiration date.                |
| `negotiation_notes`                       | `text`        | Nullable                                                | **Yes (Financial/Personal)** | Free-form negotiation strategy notes. |
| `created_at` / `updated_at`               | `timestamptz` | `NOT NULL DEFAULT now()`                                | No                           | Audit timestamps.                     |

### `public.job_attachments` & Storage Bucket `job-attachments`

| Field          | Type          | Constraints / Default                                                         | Personal Data?                | Description                                                                                      |
| -------------- | ------------- | ----------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `id`           | `uuid`        | `PK DEFAULT gen_random_uuid()`                                                | No                            | Attachment metadata UUID.                                                                        |
| `user_id`      | `uuid`        | `NOT NULL`                                                                    | Yes (User ID)                 | Owner user UUID.                                                                                 |
| `job_id`       | `uuid`        | `NOT NULL`, FK -> `jobs(id)` `ON DELETE CASCADE`                              | No                            | Linked job application.                                                                          |
| `file_name`    | `text`        | `NOT NULL`                                                                    | **Possibly PII**              | Original uploaded filename.                                                                      |
| `mime_type`    | `text`        | `NOT NULL`                                                                    | No                            | Verified MIME type (PDF, DOCX, PNG, JPEG, WEBP, TXT).                                            |
| `size_bytes`   | `integer`     | `CHECK (size_bytes > 0 AND size_bytes <= 10485760)`                           | No                            | File size (max 10 MB; 50 MB total user quota enforced in `jobs.functions.ts`).                   |
| `storage_path` | `text`        | `NOT NULL UNIQUE`                                                             | No                            | Private path in `job-attachments` bucket (`{user_id}/{job_id}/{uuid}-{file}`).                   |
| `category`     | `text`        | `CHECK` in `('cover_letter','offer_letter','assignment','portfolio','other')` | **High PII in file contents** | Binary files stored in private Storage bucket may contain offer letters, resumes, or portfolios. |
| `created_at`   | `timestamptz` | `NOT NULL DEFAULT now()`                                                      | No                            | Upload timestamp.                                                                                |

### `public.job_activity_events`

| Field        | Type          | Constraints / Default                            | Personal Data? | Description                                                                                 |
| ------------ | ------------- | ------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------- |
| `id`         | `uuid`        | `PK DEFAULT gen_random_uuid()`                   | No             | Event UUID.                                                                                 |
| `user_id`    | `uuid`        | `NOT NULL`                                       | Yes (User ID)  | Owner user UUID.                                                                            |
| `job_id`     | `uuid`        | `NOT NULL`, FK -> `jobs(id)` `ON DELETE CASCADE` | No             | Linked job application.                                                                     |
| `event_type` | `text`        | `NOT NULL`                                       | No             | Action code (e.g., `job_created`, `stage_changed`, `resume_attached`, `offer_updated`).     |
| `summary`    | `text`        | `NOT NULL`                                       | Minimal        | Human-readable timeline message.                                                            |
| `metadata`   | `jsonb`       | `NOT NULL DEFAULT '{}'`                          | No (scrubbed)  | Structured event context; code explicitly omits salary figures and contact email/phone PII. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                         | No             | Event timestamp.                                                                            |

### `public.job_url_fetch_logs`

| Field        | Type          | Constraints / Default          | Personal Data? | Description                                           |
| ------------ | ------------- | ------------------------------ | -------------- | ----------------------------------------------------- |
| `id`         | `uuid`        | `PK DEFAULT gen_random_uuid()` | No             | Log entry UUID.                                       |
| `user_id`    | `uuid`        | `NOT NULL`                     | Yes (User ID)  | User who triggered URL scrape.                        |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`       | No             | Timestamp used to enforce 15 scrapes/hour rate limit. |

---

## 4. Resume JSON Shape (`resumes.data` & `job_resume_snapshots.snapshot_data`)

Verified from `src/components/ResumeFlowStudio.tsx`, `src/lib/resume-docx.ts`, `src/lib/header-style.ts`, `src/lib/entry-layout.ts`, and `src/lib/section-heading-styles.ts`.

```jsonc
{
  "id": "resume-uuid",
  "name": "Senior Product Manager",
  "updatedAt": "2026-12-25T10:00:00.000Z",
  "template": "modern-classic", // One of 12 DESIGN_TEMPLATES IDs

  // PERSONAL DATA (HIGH PII)
  "personal": {
    "fullName": "Elena Vance", // PII
    "title": "Principal Product Manager", // Career PII
    "email": "elena@example.com", // PII
    "phone": "+1 (555) 010-2020", // PII
    "location": "San Francisco, CA", // PII
    "linkedin": "linkedin.com/in/...", // PII
    "website": "elenavance.dev", // PII
    "github": "github.com/...", // PII
    "photo": "data:image/jpeg;base64,...", // PII (optional headshot, <=1200px)
    "contactOrder": ["email", "phone", "location", "linkedin", "website", "github"],
  },

  // RESUME CONTENT (PII: employment, education, projects, references)
  "sections": [
    {
      "id": "sec-summary",
      "type": "summary", // summary | experience | education | skills | projects | certifications | awards | publications | volunteering | languages | interests | references | custom
      "title": "Professional Summary",
      "visible": true,
      "column": "main", // "main" | "sidebar"
      "pageBreakBefore": false,
      "options": {
        "showHeading": true,
        "order": "role-first", // "role-first" | "org-first"
      },
      "summaryText": "@resume-rich:...", // Rich text or plain string (for type="summary")
      "skills": [
        // Used when type="skills"
        { "id": "sk-1", "group": "Tools", "items": "SQL, Figma, Jira", "visible": true },
      ],
      "items": [
        // Used for entry-based sections
        {
          "id": "item-1",
          "role": "Senior Product Manager",
          "org": "Acme Corp",
          "location": "New York, NY",
          "startDate": "2022-03",
          "endDate": "",
          "present": true,
          "description": "@resume-rich:...",
          "visible": true,
        },
      ],
    },
  ],

  // VISUAL CUSTOMIZATION (Non-PII)
  "customize": {
    "document": {
      "pageFormat": "A4", // "A4" | "Letter"
      "dateFormat": "MMM YYYY", // "MMM YYYY" | "MM/YYYY" | "YYYY" | etc.
    },
    "layout": {
      "columns": 1, // 1 | 2
      "sidebarPosition": "left", // "left" | "right"
      "sidebarWidth": 34, // Percentage
    },
    "font": {
      "body": "Inter", // One of 33 body fonts
      "name": "same", // "same" or one of 20 Name Fonts
    },
    "fontSize": {
      "base": 10, // Base pt size
      "fullNameOffset": 10,
      "titleOffset": 2,
      "headingOffset": 2,
      "entryHeaderOffset": 0.5,
    },
    "spacing": {
      "lineHeight": 1.25,
      "marginX": 15, // mm
      "marginY": 13, // mm
      "sectionGap": 14,
      "entryGap": 8,
    },
    "colors": {
      "applyTo": "full", // "full" | "header" | "border"
      "mode": "single", // "single" | "multi" | "image" ("border" forces single/image)
      "primary": "#1E4363",
      "secondary": "#475569",
      "accentNone": false,
      "bodyPalette": { "text": "#18181B", "background": "#FFFFFF", "accent": "#1E4363" },
      "headerPalette": { "text": "#FFFFFF", "background": "#162A3A", "accent": "#74C7E5" },
      "multiCustom": false,
      "borderSize": "m", // "s" | "m" | "l"
      "borderSides": { "top": true, "right": true, "bottom": true, "left": true },
      "imageId": "img-corridor", // curated texture ID or "custom"
      "customImageUrl": "", // optional uploaded data URL
      "customSuggestedColors": [], // extracted palette from uploaded image
      "applyAccent": {
        "name": true,
        "jobTitle": false,
        "headings": true,
        "headingsLine": true,
        "headerIcons": false,
        "dotsBarsBubbles": true,
        "dates": false,
        "entryTitle": false,
        "entrySubtitle": true,
        "linkIcons": true,
      },
    },
    "header": {
      "alignment": "left", // "left" | "center" | "right"
      "sameLineTitle": false,
      "nameStyle": "bold",
      "titleStyle": "italic",
      "separator": "bullet", // "bullet" | "bar" | "icon" | "space"
      "showIcons": true,
    },
    "headings": {
      "style": 0, // 0..11 (12 heading styles)
      "capitalization": "uppercase", // "uppercase" | "capitalize" | "normal"
      "centered": false,
    },
    "entries": {
      "structure": "stacked", // "stacked" | "columns"
      "subtitlePlacement": "same-line", // "same-line" | "below"
      "subtitleStyle": "italic",
      "datePos": "right",
      "dateLocationOrder": "date-location",
      "dateStyle": "normal",
      "locationStyle": "normal",
      "separator": " | ",
      "indentBody": false,
      "listStyle": "bullet",
    },
    "links": {
      "underline": false,
      "blueColor": false,
      "linkIcon": false,
      "clickable": true,
      "showIcons": true,
      "hideHttps": true,
      "headerApply": {
        "email": false,
        "phone": false,
        "linkedin": true,
        "website": false,
      },
    },
    "footer": {
      "showPageNumbers": false,
      "showEmail": false,
      "showName": false,
      "showCustomFooter": false,
      "customText": "",
    },
  },
}
```
