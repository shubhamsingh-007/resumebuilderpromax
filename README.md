<div align="center">

# ResumeFlow — Resume Builder

**Build, design and download a polished resume in your browser.**
Pick a template, add only the sections you need, and watch the pages update as you type.

[**Open the live app →**](https://resumebuilderpromax.lovable.app)

![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack-Start-FF4154)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)

![The editor with a live, paged preview](docs/screenshots/editor.png)

</div>

## Contents

- [Features](#features)
- [A quick tour](#a-quick-tour)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [How saving works](#how-saving-works)
- [Tests](#tests)
- [Built with Lovable](#built-with-lovable)

## Features

|                                    |                                                                                                                                                                                                                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **12 templates**                   | Simple, modern and creative designs, each previewed with sample content. Switch templates at any time without losing your text.                                                                                                                                        |
| **Start blank, add what you need** | A new resume starts with just the title block. Add content from 15 section types: Summary, Education, Professional Experience, Skills, Languages, Certificates, Interests, Projects, Courses, Awards, Organisations, Publications, References, Declaration and Custom. |
| **Import an existing resume**      | Upload a PDF or Word (.docx) file and its content is filled in for you.                                                                                                                                                                                                |
| **Live paged preview**             | The preview shows real, separate pages exactly as they will print, with zoom and fit controls.                                                                                                                                                                         |
| **Word-style editing**             | Bold, italic, lists, paragraph alignment and editable links inside every text field. Reorder sections and drag entries into place, and hide any of them without deleting.                                                                                              |
| **Deep design controls**           | Layout and columns, font and font size, spacing, headings, colors, header, photo, links, footer and page format (A4 or US Letter).                                                                                                                                     |
| **AI tools**                       | Job description matcher with a score, bullet polisher, summary writer, resume audit and cover letter writer. Works out of the box, or with your own Gemini key.                                                                                                        |
| **Accounts and sync**              | Works without an account. Log in with email and password to keep your resumes in your account and open them on any device.                                                                                                                                             |
| **Safe on several devices**        | A status in the top bar shows whether each change is saved. If a resume was changed on two devices, you review both versions and choose which to keep.                                                                                                                 |
| **Clean PDF download**             | Only the resume is printed — no page chrome, buttons or badges.                                                                                                                                                                                                        |

## A quick tour

### 1. Choose a template

Every new resume starts here: browse all templates with sample content, filter by style, or import a resume you already have.

![Start screen with the template gallery](docs/screenshots/start.png)

### 2. Add your content

A blank resume shows only the title block. **Add Content** opens the full list of sections.

![Add content window with 15 section types](docs/screenshots/add-content.png)

### 3. Customize the design

Change the template, layout, fonts, spacing and colors. The preview on the right updates immediately.

![Customize tab with design settings](docs/screenshots/customize.png)

### 4. Improve it with AI

Paste a job description to see how well your resume matches, polish bullet points, or draft a summary and cover letter.

![AI tools tab](docs/screenshots/ai-tools.png)

### 5. Manage all your resumes

Overview lists every resume. Open, rename, duplicate or delete them, and log in to keep them in your account.

![Overview with saved resumes](docs/screenshots/overview.png)

## Tech stack

| Area              | What is used                                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| App framework     | [TanStack Start](https://tanstack.com/start) (React 19, TanStack Router, server functions), built with Vite |
| Language          | TypeScript (strict)                                                                                         |
| Styling           | Tailwind CSS 4, Radix UI primitives, lucide icons                                                           |
| Accounts and data | Lovable Cloud: email/password sign-in and a `resumes` table protected by row-level security                 |
| AI                | Lovable AI Gateway through one task-based server function; optional personal Gemini key in the browser      |
| Drag and drop     | dnd-kit                                                                                                     |
| Tests             | Vitest and Testing Library                                                                                  |

## Getting started

You need [Bun](https://bun.sh).

```sh
git clone <this-repository-url>
cd <repository-name>
bun install
bun run dev
```

The app opens at `http://localhost:8080`.

### Environment variables

The app reads its backend connection from `.env`:

| Variable                                                          | Used for                        |
| ----------------------------------------------------------------- | ------------------------------- |
| `VITE_SUPABASE_URL`                                               | Backend address (browser)       |
| `VITE_SUPABASE_PUBLISHABLE_KEY`                                   | Public key (browser)            |
| `VITE_SUPABASE_PROJECT_ID`                                        | Backend project id (browser)    |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID` | The same values for server code |

Without an account everything still works: resumes are kept in the browser.

### Scripts

| Command              | What it does                  |
| -------------------- | ----------------------------- |
| `bun run dev`        | Start the development server  |
| `bun run build`      | Build for production          |
| `bun run test`       | Run the unit tests once       |
| `bun run test:watch` | Run the tests in watch mode   |
| `bun run lint`       | Check the code with ESLint    |
| `bun run format`     | Format the code with Prettier |

## Project structure

```text
src/
  routes/                  Pages: "/" (the studio) and "/reset-password"
  components/
    ResumeFlowStudio.tsx   The resume studio: editor, design settings, AI tools, preview
    ResumeStart.tsx        Template gallery and the Add content window
    ResumeAccount.tsx      Log in, sign up and password reset
    ResumeSync.tsx         Save status and the review window for conflicting versions
    RichTextField.tsx      Word-style text editing
  hooks/
    use-resume-account.ts  Loads and saves resumes for a signed-in person
  lib/
    resume-cloud.ts        Rules for merging and saving resumes to an account
    resume-starters.ts     Blank resumes, section types and the sample content
    resume-pagination.ts   Splits a resume into printable pages
    resume-import.ts       Reads PDF and Word files
    resume-ai.*            The built-in AI tools (server function and instructions)
    rich-text.ts           Formatting helpers
  test/                    Unit tests
supabase/                  Backend configuration and database migrations
docs/screenshots/          Images used on this page
```

## How saving works

- **Signed out:** resumes are stored in the browser only.
- **Signed in:** resumes sync to the account. Work done before logging in is added to the account.
- **Several devices:** every save carries the version number that device last saw. If the account already holds a newer version, nothing is overwritten — the app asks which version to keep, or keeps both.

## Tests

```sh
bun run test
```

The tests cover the rules that decide what gets saved, merged or deleted, how pages break, text formatting, and what a new resume contains.

## Built with Lovable

This project is built with [Lovable](https://lovable.dev). Changes made in Lovable are committed to this repository, and commits pushed to `main` sync back into Lovable.
