import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, FileText, Sparkles } from "lucide-react";

import BrandMark from "@/components/BrandMark";
import { DESIGN_TEMPLATES } from "@/lib/resume-templates";
import { describeTemplateForSeo, ROLE_GUIDES } from "@/lib/seo-pages";

const title = "Free ATS Resume Templates (12 Designs) — Resume Typeset";
const description =
  "Browse 12 free, watermark-free ATS resume templates for A4 and US Letter. Customize online and download PDF or Word (.docx) with no login required.";

export const Route = createFileRoute("/templates/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TemplatesIndexPage,
});

function TemplatesIndexPage() {
  return (
    <div className="min-h-screen bg-[#FBF8F6] text-[#18152B] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#ECE7E4] bg-[#FBF8F6]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="text-base font-bold tracking-tight font-display">
              Resume <span className="text-brand-primary">Typeset</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="h-9 px-4 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition"
            >
              <span>Open Builder</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        <section className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-selected-bg border border-brand-primary/20 px-3 py-1 text-xs font-semibold text-brand-primary">
            <Sparkles className="w-3.5 h-3.5" />
            <span>12 Free Templates · Zero Watermarks · No Sign-Up Required</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display">
            ATS-friendly resume templates built for real readability
          </h1>
          <p className="text-base text-[#4A4658] leading-relaxed">
            Pick any template below to inspect its layout and open it straight in the editor. Every
            template supports A4 and US Letter, 1-column or 2-column switching, and instant PDF or
            ATS Single-Column Word (.docx) export.
          </p>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {DESIGN_TEMPLATES.map((tpl) => {
            const seo = describeTemplateForSeo(tpl);
            const isTwoCol = tpl.patch.layout?.columns === "two";
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-2xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold tracking-wide uppercase text-[#18152B]">
                      {tpl.name}
                    </span>
                    <span className="rounded-full bg-[#F3F2F7] px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                      {isTwoCol ? "2 Columns" : "1 Column ATS"}
                    </span>
                  </div>
                  <p className="text-xs text-[#4A4658] leading-relaxed">{seo.summary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tpl.categories.map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded-md bg-brand-selected-bg/60 text-[10px] font-semibold text-brand-primary"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#ECE7E4]">
                  <Link
                    to="/templates/$slug"
                    params={{ slug: tpl.id }}
                    className="text-xs font-bold text-[#4A4658] hover:text-[#18152B] transition"
                  >
                    View details
                  </Link>
                  <a
                    href={`/?template=${encodeURIComponent(tpl.id)}`}
                    className="h-9 px-3.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Use template</span>
                  </a>
                </div>
              </div>
            );
          })}
        </section>

        <section className="space-y-5 pt-4 border-t border-[#ECE7E4]">
          <div>
            <h2 className="text-2xl font-extrabold font-display">Resume guides by role</h2>
            <p className="text-sm text-[#4A4658] mt-1">
              Role-specific ATS tips, skills checklists, and quantified bullet examples.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ROLE_GUIDES.map((guide) => (
              <Link
                key={guide.slug}
                to="/resume-for/$role"
                params={{ role: guide.slug }}
                className="rounded-2xl border border-[#ECE7E4] bg-white p-4 hover:border-brand-primary/50 hover:shadow-sm transition flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#18152B]">
                    {guide.roleTitle} Resume
                  </div>
                  <p className="text-xs text-[#4A4658] mt-1 leading-relaxed">{guide.bestFor}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>View guide &amp; template</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
