import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Download,
  FileCheck2,
  FileText,
  Kanban,
  Link2,
  Palette,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import BrandMark from "@/components/BrandMark";
import { ScaledPage, type StartTemplate } from "@/components/ResumeStart";
import { isTelemetryOptedOut, setTelemetryOptOut } from "@/lib/telemetry";

interface LandingHeroProps<T extends StartTemplate> {
  templates: T[];
  renderPreview: (template: T) => ReactNode;
  onStartResume: () => void;
  onBrowseTemplates: () => void;
  onPickTemplate: (template: T) => void;
  onImportResume: () => void;
  importing: boolean;
  userName: string | null;
  hasExistingResumes: boolean;
  onLogin: () => void;
  onSignup: () => void;
}

const STEPS = [
  {
    num: "01",
    title: "Choose a template",
    desc: "Pick an ATS-friendly design or import your existing PDF or Word (.docx) resume to start faster.",
  },
  {
    num: "02",
    title: "Write & polish with AI",
    desc: "Add your experience with drag-and-drop sections, sharpen bullets, and match job descriptions.",
  },
  {
    num: "03",
    title: "Customize every detail",
    desc: "Adjust fonts, colors, spacing, header layout, and columns while watching your resume update live.",
  },
  {
    num: "04",
    title: "Download & track jobs",
    desc: "Export crisp PDF or Word files and organize every application and interview on your Kanban board.",
  },
];

const FEATURES = [
  {
    icon: Palette,
    title: "Live Design Control",
    desc: "Switch between 1- and 2-column layouts, curated fonts, spacing, and header styles with instant preview.",
  },
  {
    icon: Kanban,
    title: "Built-in Job Tracker",
    desc: "Track applications across customizable stages with contacts, interview rounds, offers, and resume snapshots.",
  },
  {
    icon: Sparkles,
    title: "AI Resume Toolkit (BYOK)",
    desc: "Bring your own AI key (Gemini, OpenAI, Claude, OpenRouter, Cloudflare & custom endpoints) — stored only in your browser, never on our servers.",
  },
  {
    icon: Download,
    title: "Clean PDF & Word Exports",
    desc: "Download crisp, text-based A4 or US Letter PDFs and single-column ATS-safe .docx files with zero watermarks and no sign-up required.",
  },
  {
    icon: Upload,
    title: "Import Your Current Resume",
    desc: "Upload an existing PDF or Word document to extract and structure your experience automatically.",
  },
  {
    icon: Cloud,
    title: "Optional Cloud Sync",
    desc: "Build and download right away in your browser. Sign in for free anytime if you want to sync resumes across devices.",
  },
];

const FAQS = [
  {
    q: "Is Resume Typeset really free with no watermarks?",
    a: "Yes. You can build, customize, and download crisp A4 or US Letter PDFs and editable single-column Word (.docx) files with zero watermarks and no account required. Creating a free account is optional and syncs your resumes across devices.",
  },
  {
    q: "Do I need to create an account to download?",
    a: "No. You can import an old resume or start from scratch and download your PDF or Word file right away as a guest. Sign in for free only if you want cloud sync across devices or to save applications in the Job Tracker.",
  },
  {
    q: "Are the templates ATS-friendly?",
    a: "Yes. PDFs are exported as crisp, selectable text (never flattened images), and Word (.docx) files preserve clean headings, margins, and clickable links so Applicant Tracking Systems can parse your resume reliably.",
  },
  {
    q: "Can I import my existing PDF or Word resume?",
    a: "Yes. Upload an existing .pdf or .docx resume directly from this page or the start screen to extract and structure your details locally in your browser—and optionally refine them with your own AI key.",
  },
  {
    q: "How are my resume data and AI API key stored?",
    a: "Guest resumes live in your browser's local storage; signed-in resumes and Job Tracker data sync privately to your account with row-level security. Your Bring-Your-Own-Key (BYOK) AI API key is stored only in your browser and sent directly to your chosen provider—never to our servers.",
  },
];

type FooterInfoModal = "privacy" | "terms" | "contact" | null;

const GITHUB_REPO_URL = "https://github.com/shubhamsingh-007/resumebuilderpromax";

const FOOTER_INFO_CONTENT: Record<
  Exclude<FooterInfoModal, null>,
  { title: string; badge: string; paragraphs: string[]; showGitHubLink?: boolean }
> = {
  privacy: {
    title: "Privacy Policy",
    badge: "Open-Source · Local-First",
    paragraphs: [
      "Resume Typeset is an open-source hobby project designed to keep your data under your control.",
      "Guest resumes are stored only in your browser's local storage. If you choose to create an account, your resumes and Job Tracker records sync privately to Supabase with Row-Level Security so only your account can access them.",
      "Bring-Your-Own-Key (BYOK) AI keys are stored only in your browser and sent directly to the AI provider you select—never to our servers.",
      "First-party analytics: we record anonymous usage counts (page route, device type, export/feature counts) using a random browser ID (resumeflow_visitor_id_v1). We never collect resume text, email addresses, or ad-tracking cookies, and you can opt out below at any time.",
      "Data deletion: guests can clear browser storage anytime; signed-in users can delete their account and cloud data directly in Account Settings.",
    ],
    showGitHubLink: true,
  },
  terms: {
    title: "Terms of Service",
    badge: "Open-Source Hobby Project",
    paragraphs: [
      "Resume Typeset is a free, open-source project provided 'as is' without warranties of any kind.",
      "You retain 100% ownership of your resume content, uploaded files, and Job Tracker records.",
      "AI suggestions, bullet rewrites, and ATS keyword checks are assistive tools—always review outputs for accuracy before applying. They do not guarantee interviews or hiring outcomes.",
      "Please only upload or store third-party contact details (such as recruiter info) that you have permission to keep.",
    ],
  },
  contact: {
    title: "Contact & Feedback",
    badge: "Open Source on GitHub",
    paragraphs: [
      "Resume Typeset is maintained as an open-source hobby project.",
      "Have a bug report, template idea, or privacy question? Open an issue on the public GitHub repository.",
    ],
    showGitHubLink: true,
  },
};

export function LandingHero<T extends StartTemplate>({
  templates,
  renderPreview,
  onStartResume,
  onBrowseTemplates,
  onPickTemplate,
  onImportResume,
  importing,
  userName,
  onLogin,
  onSignup,
}: LandingHeroProps<T>) {
  const heroTemplate = templates[0];
  const showcaseTemplates = templates.slice(0, 6);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [footerModal, setFooterModal] = useState<FooterInfoModal>(null);
  const [analyticsOptOut, setAnalyticsOptOut] = useState<boolean>(() => isTelemetryOptedOut());

  return (
    <div
      className="no-print min-h-screen bg-[#FBF8F6] text-[#18152B] flex flex-col"
      data-testid="landing-hero"
    >
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#ECE7E4]/90 bg-[#FBF8F6]/90 backdrop-blur-md pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer rounded-xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <BrandMark className="h-9 w-9" />
            <span className="whitespace-nowrap text-[17px] font-bold tracking-tight text-[#18152B] font-display">
              Resume <span className="text-brand-primary">Typeset</span>
            </span>
          </button>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A4658]"
          >
            <button
              type="button"
              onClick={onStartResume}
              className="hover:text-[#18152B] transition-colors cursor-pointer"
            >
              Resume Builder
            </button>
            <a href="#templates" className="hover:text-[#18152B] transition-colors">
              Templates
            </a>
            <Link to="/jobs" className="hover:text-[#18152B] transition-colors">
              Job Tracker
            </Link>
            <a href="#features" className="hover:text-[#18152B] transition-colors">
              Features
            </a>
            <a href="#faq" className="hover:text-[#18152B] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {userName ? (
              <button
                type="button"
                onClick={onStartResume}
                className="h-9 px-4 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
              >
                <span>Open Resumes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onLogin}
                  className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F3F2F7] text-xs sm:text-sm font-semibold text-[#18152B] transition-colors cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={onStartResume}
                  className="h-9 px-4 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                >
                  <span>Start now</span>
                  <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#ECE7E4]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-[-10%] h-[420px] w-[420px] rounded-full bg-brand-primary/[0.06] blur-3xl"
          />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy & CTAs */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-brand-primary/20 bg-brand-selected-bg px-3.5 py-1.5 text-xs font-semibold text-brand-primary">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Free Resume Builder &amp; Job Tracker</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-[#18152B] leading-[1.08] font-display">
                  Build a clean, ATS-ready resume in minutes
                </h1>

                <p className="text-base sm:text-lg text-[#4A4658] leading-relaxed max-w-xl">
                  Import your existing PDF or Word file—or start from a professionally typeset
                  template—and download with zero watermarks and no sign-up required.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={importing}
                    onClick={onImportResume}
                    data-testid="hero-import-cta"
                    className="h-12 px-6 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-sm sm:text-base font-bold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{importing ? "Reading resume…" : "Import PDF / Word (.docx)"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onStartResume}
                    data-testid="hero-start-cta"
                    className="h-12 px-6 rounded-xl border border-slate-200 bg-white hover:bg-[#F3F2F7] text-[#18152B] text-sm sm:text-base font-bold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-brand-primary" />
                    <span>Start from Scratch</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 max-w-xl">
                  {["No login to download", "Zero watermarks", "PDF & Word (.docx)"].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 rounded-xl border border-[#ECE7E4] bg-white/80 px-3 py-2 text-xs font-semibold text-[#18152B]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-brand-primary shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Live Miniature Resume Preview */}
              {heroTemplate && (
                <div className="lg:col-span-5 flex justify-center lg:justify-end">
                  <div className="relative w-full max-w-[370px]">
                    <div
                      aria-hidden="true"
                      className="absolute -inset-3 rounded-[24px] bg-gradient-to-br from-[#EFECE7] via-white to-brand-selected-bg border border-[#ECE7E4] -rotate-2"
                    />
                    <div className="relative rounded-[18px] bg-white p-2.5 shadow-[0_18px_45px_rgba(24,21,43,0.12)] ring-1 ring-black/5">
                      <div className="overflow-hidden rounded-[12px] ring-1 ring-slate-200/80">
                        <ScaledPage>{renderPreview(heroTemplate)}</ScaledPage>
                      </div>
                    </div>

                    {/* Floating accent chips */}
                    <div className="hidden sm:flex items-center gap-2 absolute -left-6 bottom-10 rounded-xl border border-[#ECE7E4] bg-white px-3.5 py-2 shadow-md">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      <span className="text-xs font-bold text-[#18152B]">
                        Live Side-by-Side Preview
                      </span>
                    </div>
                    <div className="hidden sm:flex items-center gap-1.5 absolute -right-4 top-8 rounded-xl border border-brand-primary/20 bg-brand-selected-bg px-3 py-1.5 shadow-sm">
                      <Sparkles className="w-3.5 h-3.5 text-brand-primary" />
                      <span className="text-[11px] font-bold text-brand-primary">AI-Powered</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18152B] font-display">
              Create a standout resume in minutes
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#4A4658]">
              Go from a blank page—or an outdated file—to a tailored application without fighting
              formatting.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-2xs"
              >
                <span className="inline-flex h-7 items-center rounded-lg bg-brand-selected-bg px-2.5 text-xs font-extrabold text-brand-primary">
                  {step.num}
                </span>
                <h3 className="mt-3 text-base font-bold text-[#18152B]">{step.title}</h3>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#4A4658]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Live Template Showcase */}
        <section id="templates" className="border-y border-[#ECE7E4] bg-[#F4F1EC]/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18152B] font-display">
                  Start from a professionally typeset template
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#4A4658]">
                  Click any design below to open it right in the editor—you can switch templates
                  anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={onBrowseTemplates}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-[#F3F2F7] text-sm font-semibold text-[#18152B] inline-flex items-center gap-1.5 self-start sm:self-auto shadow-xs transition-colors cursor-pointer shrink-0"
              >
                <span>Browse all {templates.length > 0 ? templates.length : 12} templates</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcaseTemplates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => onPickTemplate(template)}
                  aria-label={`Use the ${template.name} template`}
                  className="group flex flex-col gap-2.5 text-left focus:outline-hidden cursor-pointer"
                >
                  <span className="relative block rounded-[16px] bg-white border border-[#ECE7E4] p-2.5 transition-all duration-200 group-hover:-translate-y-1 group-hover:border-brand-primary/60 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-brand-primary">
                    <span className="block overflow-hidden rounded-[10px] shadow-[0_2px_10px_rgba(24,21,43,0.08)] ring-1 ring-black/5">
                      <ScaledPage>{renderPreview(template)}</ScaledPage>
                    </span>
                    <span className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="rounded-full bg-[#292524] px-3.5 py-1.5 text-xs font-bold text-white shadow-md">
                        Use template
                      </span>
                    </span>
                  </span>
                  <span className="px-1 text-xs font-bold uppercase tracking-wider text-slate-600 group-hover:text-[#18152B] transition-colors">
                    {template.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Job Tracker & Resume Snapshots Spotlight */}
        <section
          id="job-tracker"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 border-b border-[#ECE7E4]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-primary/20 bg-brand-selected-bg px-3 py-1 text-xs font-semibold text-brand-primary">
                <Kanban className="w-3.5 h-3.5" />
                <span>Integrated Job Tracker</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18152B] leading-tight font-display">
                See which resume version actually gets interviews
              </h2>

              <p className="text-sm sm:text-base text-[#4A4658] leading-relaxed">
                Move applications across custom Kanban stages, freeze an immutable snapshot of the
                exact resume you submitted, and compare interview conversion across versions.
              </p>

              <ul className="space-y-2.5 text-xs sm:text-sm text-[#18152B]">
                {[
                  {
                    icon: Link2,
                    text: "Paste any job URL to auto-fill role, company, and description",
                  },
                  {
                    icon: FileCheck2,
                    text: "Attach an immutable resume snapshot to every application",
                  },
                  {
                    icon: ShieldCheck,
                    text: "Track recruiter contacts, interview rounds, offers, and notes privately",
                  },
                ].map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-brand-selected-bg text-brand-primary">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="font-medium leading-snug">{text}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-1">
                <Link
                  to="/jobs"
                  className="h-11 px-5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Explore Job Tracker</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Right Visual Kanban + Snapshot Mockup */}
            <div className="lg:col-span-7">
              <div className="rounded-3xl border border-[#ECE7E4] bg-white p-4 sm:p-5 shadow-[0_14px_38px_rgba(24,21,43,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#ECE7E4]">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-selected-bg text-brand-primary">
                      <Kanban className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-[#18152B]">Application Pipeline</p>
                      <p className="text-[11px] text-[#4A4658]">
                        Drag cards across stages · Resume versions frozen per role
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <FileCheck2 className="w-3 h-3" />
                    <span>Resume v2 · 3 interviews</span>
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Column 1: Applied */}
                  <div className="rounded-2xl bg-[#FBF8F6] border border-[#ECE7E4] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                        <span className="h-2 w-2 rounded-full bg-sky-500" />
                        Applied
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">2</span>
                    </div>
                    <div className="rounded-xl border border-[#ECE7E4] bg-white p-2.5 shadow-2xs space-y-1.5">
                      <p className="text-xs font-bold text-[#18152B]">Senior Product Analyst</p>
                      <p className="text-[11px] text-[#4A4658]">Stripe · Hybrid</p>
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F3F2F7] px-2 py-0.5 text-[10px] font-semibold text-[#18152B]">
                        <FileText className="w-2.5 h-2.5 text-brand-primary" />
                        PM Resume v2
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#ECE7E4] bg-white p-2.5 shadow-2xs space-y-1.5">
                      <p className="text-xs font-bold text-[#18152B]">Business Analyst</p>
                      <p className="text-[11px] text-[#4A4658]">Atlassian · Remote</p>
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F3F2F7] px-2 py-0.5 text-[10px] font-semibold text-[#18152B]">
                        <FileText className="w-2.5 h-2.5 text-brand-primary" />
                        BA Resume v1
                      </span>
                    </div>
                  </div>

                  {/* Column 2: Interview */}
                  <div className="rounded-2xl bg-[#FBF8F6] border border-[#ECE7E4] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                        <span className="h-2 w-2 rounded-full bg-brand-primary" />
                        Interview
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">1</span>
                    </div>
                    <div className="rounded-xl border border-brand-primary/35 bg-white p-2.5 shadow-xs space-y-2">
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <p className="text-xs font-bold text-[#18152B]">Lead Business Analyst</p>
                          <p className="text-[11px] text-[#4A4658]">Razorpay · Bengaluru</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <span className="inline-flex items-center gap-1 rounded-md bg-brand-selected-bg px-2 py-0.5 text-[10px] font-bold text-brand-primary">
                          <FileCheck2 className="w-2.5 h-2.5" />
                          Snapshot v2
                        </span>
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Round 2
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: Offer */}
                  <div className="rounded-2xl bg-[#FBF8F6] border border-[#ECE7E4] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Offer
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">1</span>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-white p-2.5 shadow-2xs space-y-1.5">
                      <p className="text-xs font-bold text-[#18152B]">Product Manager</p>
                      <p className="text-[11px] text-[#4A4658]">Freshworks · Hybrid</p>
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Snapshot v2 · Offer logged
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18152B] font-display">
              Everything you need for your job search
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#4A4658]">
              Build tailored resumes and manage your application pipeline without juggling separate
              tools.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-[#ECE7E4] bg-white p-5 shadow-2xs"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-selected-bg text-brand-primary">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="mt-3.5 text-base font-bold text-[#18152B]">{feat.title}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#4A4658]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section id="faq" className="border-t border-[#ECE7E4] bg-[#F4F1EC]/50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18152B] font-display">
                Frequently asked questions
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#4A4658]">
                Straight answers about exports, ATS compatibility, imports, and privacy.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-[#ECE7E4] bg-white shadow-2xs overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${idx}`}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#FBF8F6]/60 transition-colors"
                    >
                      <span className="text-sm sm:text-base font-bold text-[#18152B]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#4A4658] transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-brand-primary" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={`faq-answer-${idx}`}
                        className="px-5 pb-4 text-xs sm:text-sm leading-relaxed text-[#4A4658] border-t border-[#ECE7E4]/70 pt-3"
                      >
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="rounded-3xl bg-[#292524] px-6 py-10 sm:px-12 sm:py-12 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display">
                Ready to build your next resume?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-white/75">
                Start crafting your resume right now, or jump into the Job Tracker to organize your
                pipeline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onStartResume}
                className="h-11 px-5 rounded-xl bg-white hover:bg-[#F3F2F7] text-[#18152B] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Start Building Free</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/jobs"
                className="h-11 px-5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <Briefcase className="w-4 h-4" />
                <span>Go to Job Tracker</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#ECE7E4] bg-[#EFECE7]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-5 text-xs text-[#4A4658]">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="flex items-center gap-2 cursor-pointer rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <BrandMark className="h-7 w-7" />
              <span className="font-bold text-[#18152B] font-display">
                Resume <span className="text-brand-primary">Typeset</span>
              </span>
            </button>
            <div className="flex flex-wrap items-center justify-center gap-5 font-medium">
              <button
                type="button"
                onClick={onStartResume}
                className="hover:text-[#18152B] transition-colors cursor-pointer"
              >
                Resume Builder
              </button>
              <Link to="/templates" className="hover:text-[#18152B] transition-colors">
                Templates
              </Link>
              <Link to="/jobs" className="hover:text-[#18152B] transition-colors">
                Job Tracker
              </Link>
              <a href="#faq" className="hover:text-[#18152B] transition-colors">
                FAQ
              </a>
              {!userName && (
                <button
                  type="button"
                  onClick={onSignup}
                  className="hover:text-[#18152B] transition-colors cursor-pointer"
                >
                  Create free account
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-[#ECE7E4] pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#4A4658]/90">
            <span>© {new Date().getFullYear()} Resume Typeset. Built for job seekers.</span>
            <div className="flex flex-wrap items-center justify-center gap-4 font-medium">
              <button
                type="button"
                onClick={() => setFooterModal("privacy")}
                className="hover:text-[#18152B] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setFooterModal("terms")}
                className="hover:text-[#18152B] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => setFooterModal("contact")}
                className="hover:text-[#18152B] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Contact / Feedback
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal (Privacy / Terms / Contact placeholders) */}
      {footerModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-info-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setFooterModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#ECE7E4] bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center rounded-full bg-brand-selected-bg px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                  {FOOTER_INFO_CONTENT[footerModal].badge}
                </span>
                <h3
                  id="footer-info-title"
                  className="mt-2 text-lg font-extrabold text-[#18152B] font-display"
                >
                  {FOOTER_INFO_CONTENT[footerModal].title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#18152B] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-[#4A4658] max-h-[55vh] overflow-y-auto pr-1">
              {FOOTER_INFO_CONTENT[footerModal].paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}

              {footerModal === "privacy" && (
                <label className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] px-3.5 py-2.5 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#18152B]">
                      Opt out of anonymous analytics
                    </div>
                    <div className="text-[11px] text-[#4A4658]">
                      Stops all first-party event logging and clears your browser visitor ID.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="telemetry-opt-out-toggle"
                    checked={analyticsOptOut}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAnalyticsOptOut(next);
                      setTelemetryOptOut(next);
                    }}
                    className="h-4 w-4 accent-brand-primary cursor-pointer shrink-0"
                  />
                </label>
              )}

              {FOOTER_INFO_CONTENT[footerModal].showGitHubLink && (
                <div className="pt-1">
                  <a
                    href={`${GITHUB_REPO_URL}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-primary hover:underline"
                  >
                    <span>Open an issue on GitHub</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                className="h-9 px-4 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
