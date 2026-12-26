import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import BrandMark from "@/components/BrandMark";
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  FileText,
  FolderKanban,
  GraduationCap,
  Heart,
  Languages,
  Loader2,
  Newspaper,
  PenLine,
  Puzzle,
  ScrollText,
  Sparkles,
  Trophy,
  Upload,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useModalHistory } from "@/hooks/use-modal-history";
import { ADD_CONTENT_OPTIONS, type AddContentOption } from "@/lib/resume-starters";

const SECTION_ICONS: Record<string, LucideIcon> = {
  summary: UserRound,
  education: GraduationCap,
  experience: Briefcase,
  internship: Briefcase,
  skills: Sparkles,
  languages: Languages,
  certifications: ScrollText,
  interests: Heart,
  projects: FolderKanban,
  courses: BookOpen,
  awards: Trophy,
  organisations: Building2,
  publications: Newspaper,
  references: Users,
  declaration: PenLine,
  custom: Puzzle,
};

/** Icon for a section, by the option that made it or by how it is stored. */
export function SectionIcon({ kind, className = "w-4 h-4" }: { kind: string; className?: string }) {
  const Icon = SECTION_ICONS[kind] ?? (kind === "certificates" ? Award : FileText);
  return <Icon className={className} aria-hidden="true" />;
}

const IMPORT_HINT = "PDF or Word (.docx)";

export function AddContentDialog({
  open,
  onOpenChange,
  onAdd,
  onImport,
  importing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (option: AddContentOption) => void;
  onImport: () => void;
  importing: boolean;
}) {
  useModalHistory(open, () => onOpenChange(false), "add-content-dialog");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print w-[calc(100%-1.5rem)] max-w-5xl max-h-[90dvh] overflow-y-auto rounded-[18px] border-[#ECE7E4] bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-4 pr-8 md:flex-row md:items-center md:justify-between md:gap-6">
          <DialogTitle className="text-2xl font-bold tracking-tight text-[#18152B] sm:text-3xl font-display">
            Add content
          </DialogTitle>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-[#ECE7E4] bg-[#F3F2F7] px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#18152B]">Already have a resume?</p>
              <DialogDescription className="text-xs text-slate-600">
                Import it to prefill your content. {IMPORT_HINT}.
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={onImport}
              disabled={importing}
              className="flex shrink-0 items-center gap-1.5 rounded-[10px] bg-[#18152B] hover:bg-[#272245] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {importing ? "Reading…" : "Import resume"}
            </button>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ADD_CONTENT_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onAdd(option)}
              className={`group flex flex-col rounded-[14px] p-4 text-left transition-all duration-[150ms] cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary ${
                option.id === "custom"
                  ? "border border-dashed border-slate-200 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50"
                  : "border border-[#ECE7E4] bg-[#F3F2F7]/70 hover:border-brand-primary/50 hover:bg-white hover:shadow-xs"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-[#18152B]">
                <SectionIcon
                  kind={option.id}
                  className="h-4 w-4 shrink-0 text-slate-600 group-hover:text-brand-primary transition-colors"
                />
                {option.title}
              </span>
              <span className="mt-1.5 block text-xs leading-relaxed text-slate-600">
                {option.description}
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A4 width at 96 dpi; the preview inside is drawn at full size and scaled down to fit. */
const PAGE_WIDTH_PX = (210 / 25.4) * 96;

export function ScaledPage({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => setScale(node.clientWidth / PAGE_WIDTH_PX);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frame}
      className="relative aspect-[210/297] w-full overflow-hidden bg-white"
      aria-hidden="true"
      inert
    >
      {scale > 0 && (
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width: PAGE_WIDTH_PX, transform: `scale(${scale})` }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export interface StartTemplate {
  id: string;
  name: string;
  categories: string[];
}

const FILTERS = ["All Templates", "Simple", "Modern", "Creative"];

export function StartScreen<T extends StartTemplate>({
  templates,
  renderPreview,
  onPick,
  onImport,
  importing,
  userName,
  onLogin,
  onSignup,
  onOpenSettings,
  onLogout,
  onClose,
  onLogoClick,
}: {
  templates: T[];
  renderPreview: (template: T) => ReactNode;
  onPick: (template: T) => void;
  onImport: () => void;
  importing: boolean;
  userName: string | null;
  onLogin: () => void;
  onSignup: () => void;
  onOpenSettings?: () => void;
  onLogout: () => void;
  onClose?: () => void;
  onLogoClick?: () => void;
}) {
  const [filter, setFilter] = useState("All Templates");
  const shown = templates.filter(
    (t) => filter === "All Templates" || t.categories.includes(filter),
  );

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const account = userName ? (
    <div className="flex items-center gap-2 lg:flex-col lg:items-stretch">
      <button
        type="button"
        onClick={onOpenSettings}
        className="h-9 rounded-[10px] border border-slate-200 bg-white px-3 text-left text-xs font-semibold text-[#18152B] shadow-xs hover:bg-[#F3F2F7] transition-colors cursor-pointer truncate"
        title="Account settings"
      >
        {userName}
      </button>
      <button
        type="button"
        onClick={onLogout}
        className="h-9 rounded-[10px] border border-slate-200 bg-white px-4 text-sm font-semibold text-[#18152B] shadow-xs hover:bg-[#F3F2F7] transition-colors cursor-pointer"
      >
        Log out
      </button>
    </div>
  ) : (
    <div className="flex items-center gap-2 lg:flex-col lg:items-stretch lg:gap-2.5">
      <button
        type="button"
        onClick={onLogin}
        className="h-9 lg:h-10 rounded-[10px] border border-slate-200 bg-white px-4 text-sm font-semibold text-[#18152B] shadow-xs hover:bg-[#F3F2F7] transition-colors cursor-pointer"
      >
        Login
      </button>
      <button
        type="button"
        onClick={onSignup}
        className="h-9 lg:h-10 rounded-[10px] bg-[#18152B] hover:bg-[#272245] px-4 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer"
      >
        Signup
      </button>
    </div>
  );

  return (
    <div
      className="no-print fixed inset-0 h-dvh z-[45] flex flex-col bg-[#FBF8F6] text-[#18152B] lg:flex-row"
      data-testid="start-screen"
    >
      <aside className="flex shrink-0 flex-row items-center justify-between gap-2 sm:gap-3 border-b border-[#E7E2DC] bg-[#EFECE7] px-3 sm:px-4 py-2.5 sm:py-3 pt-[calc(var(--safe-top)+0.625rem)] lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:flex-col lg:items-stretch lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 lg:flex-col lg:items-stretch lg:gap-6">
          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center gap-2.5 px-1 sm:px-1.5 shrink-0 text-left cursor-pointer rounded-xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <BrandMark className="h-9 w-9" />
            <span className="whitespace-nowrap text-[17px] font-bold tracking-tight text-[#18152B] font-display">
              Resume <span className="text-brand-primary">Typeset</span>
            </span>
          </button>
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex lg:flex-col lg:items-stretch lg:gap-1"
          >
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="touch-target flex items-center justify-center lg:justify-start gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition cursor-pointer whitespace-nowrap bg-white font-bold text-[#18152B] shadow-xs"
              >
                <FileText className="h-4 w-4 shrink-0" />
                <span>Resume</span>
              </button>
            )}
            <Link
              to="/jobs"
              className="touch-target flex items-center justify-center lg:justify-start gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition cursor-pointer whitespace-nowrap font-medium text-[#4A4658] hover:bg-white/60 hover:text-[#18152B]"
            >
              <Briefcase className="h-4 w-4 shrink-0" />
              <span>Job Tracker</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0 lg:flex-col lg:items-stretch lg:gap-3 lg:border-t lg:border-[#E2DDD6] lg:pt-4">
          <Link
            to="/jobs"
            aria-label="Job Tracker"
            className="flex h-9 items-center gap-1.5 rounded-[10px] border border-[#ECE7E4] bg-white px-3 text-xs font-semibold text-[#18152B] shadow-xs hover:bg-[#F3F2F7] transition-colors lg:hidden"
          >
            <Briefcase className="h-4 w-4 shrink-0 text-brand-primary" />
            <span className="hidden sm:inline">Job Tracker</span>
          </Link>
          {account}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to my resumes"
              className="touch-target rounded-[10px] p-2.5 text-slate-600 hover:bg-white hover:text-[#18152B] lg:hidden cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </aside>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 pb-safe sm:px-8 lg:px-10 lg:py-10">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-2xl font-bold tracking-tight text-[#18152B] sm:text-3xl font-display">
            Start building your resume
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
            Choose a design you like. You can customize or switch it later.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Template style">
              {FILTERS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filter === name}
                  onClick={() => setFilter(name)}
                  className={`h-9 rounded-full border px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary ${
                    filter === name
                      ? "border-slate-200 bg-white text-[#18152B] font-semibold shadow-xs"
                      : "border-[#ECE7E4] bg-transparent text-slate-600 hover:bg-white/70 hover:text-[#18152B]"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={onImport}
                disabled={importing}
                className="flex h-9 items-center gap-2 rounded-[10px] border border-slate-200 bg-white px-4 text-sm font-semibold text-[#18152B] shadow-xs transition-colors hover:bg-[#F3F2F7] cursor-pointer disabled:opacity-60"
              >
                {importing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {importing ? "Reading your resume…" : "Import existing resume"}
              </button>
              <p className="text-[11px] text-slate-600">Import works with {IMPORT_HINT} files.</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-x-7 gap-y-7 pb-10 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onPick(template)}
                aria-label={`Use the ${template.name} template`}
                className="group flex flex-col gap-2.5 text-left focus:outline-hidden cursor-pointer"
              >
                <span className="block rounded-[14px] bg-[#F3F2F7] border border-[#ECE7E4] p-2.5 transition-all duration-[180ms] group-hover:-translate-y-0.5 group-hover:border-brand-primary/60 group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-brand-primary">
                  <span className="block overflow-hidden rounded-[8px] shadow-[0_2px_10px_rgba(24,21,43,0.10)] ring-1 ring-black/5">
                    <ScaledPage>{renderPreview(template)}</ScaledPage>
                  </span>
                </span>
                <span className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-600 group-hover:text-[#18152B] transition-colors">
                  {template.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
