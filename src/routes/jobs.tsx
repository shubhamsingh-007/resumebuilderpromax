import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { JobTrackerBoard } from "@/components/job-tracker/JobTrackerBoard";

const title = "Job Tracker — ResumeFlow Studio";
const description =
  "Organize your job search on a customizable Kanban board with interview rounds, contacts, offer tracking, attachments, and frozen resume snapshots.";

export const Route = createFileRoute("/jobs")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  return (
    <ClientOnly fallback={<div className="min-h-screen bg-[#FBF8F6]" />}>
      <JobTrackerBoard />
    </ClientOnly>
  );
}
