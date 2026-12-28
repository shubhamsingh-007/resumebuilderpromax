import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, Sparkles } from "lucide-react";

import BrandMark from "@/components/BrandMark";
import { getRoleGuideBySlug } from "@/lib/seo-pages";

export const Route = createFileRoute("/resume-for/$role")({
  loader: ({ params }) => {
    const guide = getRoleGuideBySlug(params.role);
    if (!guide) throw notFound();
    return { guide };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Resume Guide — Resume Typeset" }] };
    const { guide } = loaderData;
    return {
      meta: [
        { title: `${guide.headline} — Resume Typeset` },
        { name: "description", content: guide.metaDescription },
        { property: "og:title", content: `${guide.headline} — Resume Typeset` },
        { property: "og:description", content: guide.metaDescription },
        { property: "og:type", content: "website" },
      ],
    };
  },
  component: RoleGuidePage,
});

function RoleGuidePage() {
  const { guide } = Route.useLoaderData();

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

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-10">
        <section className="space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-selected-bg border border-brand-primary/20 px-3 py-1 text-xs font-semibold text-brand-primary">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{guide.bestFor}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display leading-tight">
            {guide.headline}
          </h1>
          <p className="text-base text-[#4A4658] leading-relaxed">{guide.metaDescription}</p>
          <div className="pt-2">
            <a
              href={`/?template=${encodeURIComponent(guide.recommendedTemplateId)}`}
              className="h-12 px-6 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm transition"
            >
              <FileText className="w-4 h-4" />
              <span>Build your {guide.roleTitle} resume free</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>

        <section className="rounded-2xl border border-[#ECE7E4] bg-white p-6 space-y-4">
          <h2 className="text-lg font-extrabold font-display">
            High-signal skills recruiters scan for
          </h2>
          <div className="flex flex-wrap gap-2">
            {guide.keySkills.map((skill) => (
              <span
                key={skill}
                className="px-3 py-1.5 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4] text-xs font-bold text-[#18152B]"
              >
                {skill}
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#ECE7E4] bg-white p-6 space-y-4">
          <h2 className="text-lg font-extrabold font-display">ATS &amp; formatting checklist</h2>
          <ul className="space-y-2.5 text-sm text-[#4A4658]">
            {guide.atsTips.map((tip) => (
              <li key={tip} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#ECE7E4] bg-white p-6 space-y-4">
          <h2 className="text-lg font-extrabold font-display">
            Example quantified bullets ({guide.roleTitle})
          </h2>
          <ul className="space-y-2.5 text-sm text-[#18152B]">
            {guide.sampleBullets.map((b) => (
              <li
                key={b}
                className="rounded-xl bg-[#FBF8F6] border border-[#ECE7E4] px-4 py-3 leading-relaxed"
              >
                • {b}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
