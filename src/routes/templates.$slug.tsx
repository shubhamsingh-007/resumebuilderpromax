import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, Download, FileText } from "lucide-react";

import BrandMark from "@/components/BrandMark";
import { describeTemplateForSeo, getTemplateBySlug } from "@/lib/seo-pages";

export const Route = createFileRoute("/templates/$slug")({
  loader: ({ params }) => {
    const template = getTemplateBySlug(params.slug);
    if (!template) throw notFound();
    return { template };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Template Not Found — Resume Typeset" }] };
    const seo = describeTemplateForSeo(loaderData.template);
    return {
      meta: [
        { title: seo.title },
        { name: "description", content: seo.summary },
        { property: "og:title", content: seo.title },
        { property: "og:description", content: seo.summary },
        { property: "og:type", content: "website" },
      ],
    };
  },
  component: TemplateDetailPage,
});

function TemplateDetailPage() {
  const { template } = Route.useLoaderData();
  const seo = describeTemplateForSeo(template);
  const isTwoCol = template.patch.layout?.columns === "two";
  const bodyFont = template.patch.font?.body || "Inter";

  return (
    <div className="min-h-screen bg-[#FBF8F6] text-[#18152B] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#ECE7E4] bg-[#FBF8F6]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="text-base font-bold tracking-tight font-display">
              Resume <span className="text-brand-primary">Typeset</span>
            </span>
          </Link>
          <Link
            to="/templates"
            className="text-xs sm:text-sm font-semibold text-[#4A4658] hover:text-[#18152B] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Templates</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-8">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-selected-bg border border-brand-primary/20 px-3 py-1 text-xs font-semibold text-brand-primary">
              {isTwoCol ? "2-Column Layout" : "1-Column ATS Safe"}
            </span>
            <span className="rounded-full bg-white border border-[#ECE7E4] px-3 py-1 text-xs font-semibold text-slate-700">
              Font: {bodyFont}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-display">
            {template.name} Resume Template
          </h1>

          <p className="text-base text-[#4A4658] leading-relaxed">{seo.summary}</p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={`/?template=${encodeURIComponent(template.id)}`}
              className="h-12 px-6 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition"
            >
              <FileText className="w-4 h-4" />
              <span>Use {template.name} Free</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              to="/"
              className="h-12 px-5 rounded-xl border border-slate-200 bg-white hover:bg-[#F3F2F7] text-[#18152B] text-sm font-bold inline-flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4 text-brand-primary" />
              <span>Import Existing Resume</span>
            </Link>
          </div>
        </div>

        <section className="rounded-2xl border border-[#ECE7E4] bg-white p-6 space-y-3">
          <h2 className="text-lg font-extrabold font-display">Why this template works</h2>
          <ul className="space-y-2.5 text-sm text-[#4A4658]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{seo.atsNote}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Free, watermark-free PDF and ATS Single-Column Word (.docx) export with no sign-up
                required.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                One-click A4 (India / UK) or US Letter sizing and Compact / Balanced / Spacious
                density presets.
              </span>
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
