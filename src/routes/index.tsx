import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import ResumeFlowStudio from "@/components/ResumeFlowStudio";

const title = "ResumeFlow Studio — Resume builder with AI tools";
const description =
  "Write, style and export a polished resume. Pick a template, fine-tune the layout, and use AI to match job descriptions, sharpen bullets and draft cover letters.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// Resumes live in the visitor's browser storage, so the studio renders only in the browser.
function Index() {
  return (
    <ClientOnly fallback={<div className="min-h-screen bg-[#FBF8F6]" />}>
      <ResumeFlowStudio />
    </ClientOnly>
  );
}
