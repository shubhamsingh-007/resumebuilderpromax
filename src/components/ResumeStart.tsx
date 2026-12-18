import { useEffect, useRef, useState, type ReactNode } from "react";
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
  LayoutGrid,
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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print w-[calc(100%-1.5rem)] max-w-6xl max-h-[92dvh] overflow-y-auto rounded-3xl border-[#ECE7E4] bg-white p-5 sm:rounded-3xl sm:p-9">
        <div className="flex flex-col gap-4 pr-8 md:flex-row md:items-center md:gap-8">
          <DialogTitle className="text-3xl font-extrabold tracking-tight text-[#18152B] sm:text-4xl">Add content</DialogTitle>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-[#DAD3FF] bg-[#F6F3FF] px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#18152B]">Already have a resume?</p>
              <DialogDescription className="text-xs text-slate-600">
                Import it to prefill your content. {IMPORT_HINT}.
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={onImport}
              disabled={importing}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#5B45FF] px-3.5 py-2 text-sm font-bold text-white transition hover:bg-[#4a36e0] disabled:opacity-60"
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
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
              className={`flex flex-col rounded-2xl p-4 text-left transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF] ${
                option.id === "custom"
                  ? "border border-dashed border-[#18152B]/60 bg-white hover:bg-[#F6F3FF]"
                  : "border border-transparent bg-[#F5F4F7] hover:border-[#5B45FF]/50 hover:bg-[#F6F3FF]"
              }`}
            >
              <span className="flex items-center gap-2 text-base font-extrabold text-[#18152B]">
                <SectionIcon kind={option.id} className="h-4 w-4 shrink-0" />
                {option.title}
              </span>
              <span className="mt-1.5 block text-sm leading-snug text-slate-500">{option.description}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A4 width at 96 dpi; the preview inside is drawn at full size and scaled down to fit. */
const PAGE_WIDTH_PX = (210 / 25.4) * 96;

function ScaledPage({ children }: { children: ReactNode }) {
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
    <div ref={frame} className="relative aspect-[210/297] w-full overflow-hidden bg-white" aria-hidden="true" inert>
      {scale > 0 && (
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: PAGE_WIDTH_PX, transform: `scale(${scale})` }}>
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
  onLogout,
  onClose,
}: {
  templates: T[];
  /** Draws the template at full page size, filled with the sample person. */
  renderPreview: (template: T) => ReactNode;
  onPick: (template: T) => void;
  onImport: () => void;
  importing: boolean;
  /** Name or email of the signed-in person, or null when signed out. */
  userName: string | null;
  onLogin: () => void;
  onSignup: () => void;
  onLogout: () => void;
  /** Present only when the person already has resumes to go back to. */
  onClose?: () => void;
}) {
  const [filter, setFilter] = useState("All Templates");
  const shown = templates.filter((t) => filter === "All Templates" || t.categories.includes(filter));

  const account = userName ? (
    <div className="flex items-center gap-2 lg:flex-col lg:items-stretch">
      <p className="min-w-0 truncate text-sm text-slate-600 max-lg:hidden">Signed in as {userName}</p>
      <button type="button" onClick={onLogout} className="rounded-xl border-2 border-[#18152B] px-4 py-2 text-sm font-bold text-[#18152B] hover:bg-white lg:py-3">
        Log out
      </button>
    </div>
  ) : (
    <div className="flex items-center gap-2 lg:flex-col lg:items-stretch lg:gap-3">
      <button type="button" onClick={onLogin} className="rounded-xl border-2 border-[#18152B] px-4 py-2 text-sm font-bold text-[#18152B] hover:bg-white lg:py-3">
        Login
      </button>
      <button type="button" onClick={onSignup} className="rounded-xl border-2 border-[#18152B] bg-[#18152B] px-4 py-2 text-sm font-bold text-white hover:bg-[#2a2549] lg:py-3">
        Signup
      </button>
    </div>
  );

  return (
    <div className="no-print fixed inset-0 z-[45] flex flex-col bg-[#F3F1EC] lg:flex-row" data-testid="start-screen">
      <aside className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2DDD5] bg-[#ECE8E1] px-4 py-3 lg:w-64 lg:flex-col lg:items-stretch lg:border-b-0 lg:px-6 lg:py-8">
        <div className="lg:space-y-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#F43F7A] shadow-xs">
              <FileText className="h-5 w-5" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#18152B]">ResumeFlow</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden w-full items-center gap-2 rounded-xl bg-white px-4 py-3 text-left text-sm font-bold text-[#18152B] shadow-xs hover:bg-white/70 lg:flex"
            >
              <LayoutGrid className="h-4 w-4" /> My resumes
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {account}
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Back to my resumes" className="rounded-xl p-2 text-slate-600 hover:bg-white lg:hidden">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </aside>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-10 lg:py-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#18152B] sm:text-4xl">Start building your resume</h1>
        <p className="mt-2 text-base text-slate-500 sm:text-lg">Choose a design you like. You can customize or switch it later.</p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Template style">
            {FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={filter === name}
                onClick={() => setFilter(name)}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  filter === name ? "border-[#18152B] bg-white text-[#18152B] shadow-xs" : "border-slate-300 text-slate-600 hover:bg-white"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onImport}
            disabled={importing}
            className="flex items-center gap-2 rounded-xl border-2 border-[#18152B] bg-white px-4 py-2.5 text-sm font-bold text-[#18152B] transition hover:bg-[#F6F3FF] disabled:opacity-60"
          >
            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {importing ? "Reading your resume…" : "Import existing resume"}
          </button>
        </div>
        <p className="mt-2 text-right text-xs text-slate-500">Import works with {IMPORT_HINT} files.</p>

        <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-8 pb-10 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => onPick(template)}
              aria-label={`Use the ${template.name} template`}
              className="group flex flex-col gap-3 text-left focus:outline-hidden"
            >
              <span className="block overflow-hidden rounded-lg border border-slate-200 shadow-sm transition group-hover:-translate-y-0.5 group-hover:border-[#5B45FF]/60 group-hover:shadow-xl group-focus-visible:ring-3 group-focus-visible:ring-[#5B45FF]">
                <ScaledPage>{renderPreview(template)}</ScaledPage>
              </span>
              <span className="px-0.5 text-sm font-medium uppercase tracking-wide text-[#18152B]">{template.name}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
