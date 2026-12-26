import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { LandingHero } from "@/components/LandingHero";
import ResumeFlowStudio from "@/components/ResumeFlowStudio";

const title = "Resume Typeset — Free ATS Resume Builder (No Login to Download)";
const description =
  "Import your PDF or Word resume or start from a professionally typeset template. Download clean, watermark-free PDF and ATS single-column Word (.docx) resumes with no sign-up required.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
  }),
  component: Index,
});

const noop = () => {};

function LandingSsrFallback() {
  return (
    <LandingHero
      templates={[]}
      renderPreview={() => null}
      onStartResume={noop}
      onBrowseTemplates={noop}
      onPickTemplate={noop}
      onImportResume={noop}
      importing={false}
      userName={null}
      hasExistingResumes={false}
      onLogin={noop}
      onSignup={noop}
    />
  );
}

// Server-render the full LandingHero for crawlers and instant FCP, then hydrate the interactive studio.
function Index() {
  return (
    <ClientOnly fallback={<LandingSsrFallback />}>
      <ResumeFlowStudio />
    </ClientOnly>
  );
}
