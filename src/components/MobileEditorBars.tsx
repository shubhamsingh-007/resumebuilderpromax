import * as React from "react";
import {
  Briefcase,
  Check,
  ChevronDown,
  Copy,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileText,
  LayoutGrid,
  Loader2,
  MoreVertical,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Sliders,
  Undo2,
  Upload,
  User,
  Wand2,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { ResponsiveModal } from "@/components/ui/responsive-modal";

export interface MobileResumeItem {
  id: string;
  name: string;
}

export interface MobileEditorBarsProps {
  view: "content" | "customize" | "ai";
  onChangeView: (view: "overview" | "content" | "customize" | "ai") => void;
  activeResume: MobileResumeItem;
  resumes: MobileResumeItem[];
  onSelectResume: (id: string) => void;
  onRenameActive: () => void;
  onCreateNew: () => void;
  onDuplicate: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onResetToSample: () => void;
  onDownload: () => void;
  onDownloadDocx: () => void;
  onPrintFallback: () => void;
  downloadingPdf?: boolean;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenPreview: () => void;
  previewButtonRef: React.RefObject<HTMLButtonElement | null>;
  keyboardOpen: boolean;
  userLabel: string | null;
  onOpenAccount: () => void;
  onLogout: () => void;
}

/**
 * Mobile-only (<1024px) condensed top bar + fixed bottom navigation & Preview bar.
 * Desktop (>=1024px) keeps the existing top navigation bar untouched.
 */
export function MobileEditorBars({
  view,
  onChangeView,
  activeResume,
  resumes,
  onSelectResume,
  onRenameActive,
  onCreateNew,
  onDuplicate,
  onExportJson,
  onImportJson,
  onResetToSample,
  onDownload,
  onDownloadDocx,
  onPrintFallback,
  downloadingPdf = false,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenPreview,
  previewButtonRef,
  keyboardOpen,
  userLabel,
  onOpenAccount,
  onLogout,
}: MobileEditorBarsProps) {
  const [resumeSheetOpen, setResumeSheetOpen] = React.useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = React.useState(false);
  const [downloadSheetOpen, setDownloadSheetOpen] = React.useState(false);

  return (
    <>
      {/* CONDENSED MOBILE TOP HEADER (<lg) */}
      <header className="no-print lg:hidden sticky top-0 z-40 min-h-[var(--header-h-mobile)] pt-safe bg-white/95 dark:bg-background/95 backdrop-blur border-b border-[#ECE7E4] dark:border-border px-2 sm:px-4 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onChangeView("overview")}
            aria-label="Back to Overview"
            title="Overview"
            className="touch-target inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#18152B] dark:text-foreground hover:bg-slate-100 dark:hover:bg-muted transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
          >
            <LayoutGrid className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setResumeSheetOpen(true)}
            aria-label={`Switch resume (${activeResume.name})`}
            className="touch-target inline-flex h-11 min-w-0 max-w-[165px] sm:max-w-[240px] items-center gap-1.5 rounded-xl bg-[#F3F2F7] dark:bg-muted px-3 text-sm font-semibold text-[#18152B] dark:text-foreground hover:bg-[#EAE8F2] transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
          >
            <span className="truncate">{activeResume.name}</span>
            <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 dark:text-foreground hover:bg-slate-100 dark:hover:bg-muted disabled:opacity-30 transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 dark:text-foreground hover:bg-slate-100 dark:hover:bg-muted disabled:opacity-30 transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => setDownloadSheetOpen(true)}
            aria-label="Download resume"
            title="Download resume"
            className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#18152B] dark:bg-primary text-white dark:text-primary-foreground hover:opacity-95 disabled:opacity-70 transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            aria-label="More options"
            title="More options"
            className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 dark:text-foreground hover:bg-slate-100 dark:hover:bg-muted transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* FIXED MOBILE BOTTOM TAB & PREVIEW BAR (<lg, hides while software keyboard is open) */}
      <nav
        aria-label="Editor navigation"
        className={`no-print lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#ECE7E4] dark:border-border bg-white/95 dark:bg-background/95 backdrop-blur px-2 pt-1.5 pb-[calc(var(--safe-bottom)+0.375rem)] shadow-[0_-4px_20px_-6px_rgba(24,21,43,0.12)] transition-transform duration-150 ${
          keyboardOpen ? "translate-y-full pointer-events-none" : "translate-y-0"
        }`}
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-1">
          {[
            { id: "content" as const, label: "Content", icon: FileText },
            { id: "customize" as const, label: "Customize", icon: Sliders },
            { id: "ai" as const, label: "AI Tools", icon: Wand2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                aria-current={active ? "page" : undefined}
                className={`touch-target flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[11px] font-semibold transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF] ${
                  active
                    ? "bg-[#FFF0F5] text-[#F43F7A]"
                    : "text-slate-600 dark:text-muted-foreground hover:text-[#18152B] dark:hover:text-foreground"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <button
            ref={previewButtonRef}
            type="button"
            data-testid="mobile-preview-button"
            onClick={onOpenPreview}
            className="touch-target inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#5B45FF] hover:bg-[#4B35F0] px-4 text-xs sm:text-sm font-bold text-white shadow-sm shadow-[#5B45FF]/25 transition active:scale-[0.98] cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF] focus-visible:ring-offset-2"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>Preview</span>
          </button>
        </div>
      </nav>

      {/* RESUME SWITCHER BOTTOM SHEET */}
      <ResponsiveModal
        open={resumeSheetOpen}
        onOpenChange={setResumeSheetOpen}
        title="Your Resumes"
        variant="sheet"
        contentClassName="p-3 space-y-2"
      >
        <div className="space-y-1">
          {resumes.map((r) => {
            const active = r.id === activeResume.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onSelectResume(r.id);
                  setResumeSheetOpen(false);
                }}
                className={`touch-target w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl text-sm text-left transition cursor-pointer ${
                  active
                    ? "bg-[#F3F0FF] text-[#5B45FF] font-bold"
                    : "hover:bg-muted text-foreground font-medium"
                }`}
              >
                <span className="truncate">{r.name}</span>
                {active && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="border-t border-border pt-2 space-y-1">
          <button
            type="button"
            onClick={() => {
              setResumeSheetOpen(false);
              onRenameActive();
            }}
            className="touch-target w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-muted-foreground" />
            <span>Rename Active Resume</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setResumeSheetOpen(false);
              onCreateNew();
            }}
            className="touch-target w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm font-bold text-[#5B45FF] hover:bg-[#F3F0FF] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Resume</span>
          </button>
        </div>
      </ResponsiveModal>

      {/* MORE OPTIONS BOTTOM SHEET */}
      <ResponsiveModal
        open={moreSheetOpen}
        onOpenChange={setMoreSheetOpen}
        title="Resume Options"
        variant="sheet"
        contentClassName="p-3 space-y-1"
      >
        <Link
          to="/jobs"
          onClick={() => setMoreSheetOpen(false)}
          className="touch-target w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition"
        >
          <Briefcase className="w-4 h-4 text-muted-foreground" />
          <span>Job Tracker</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            setMoreSheetOpen(false);
            onDuplicate();
          }}
          className="touch-target w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition cursor-pointer"
        >
          <Copy className="w-4 h-4 text-muted-foreground" />
          <span>Duplicate Resume</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMoreSheetOpen(false);
            onExportJson();
          }}
          className="touch-target w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition cursor-pointer"
        >
          <FileDown className="w-4 h-4 text-muted-foreground" />
          <span>Export JSON Backup</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMoreSheetOpen(false);
            onImportJson();
          }}
          className="touch-target w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition cursor-pointer"
        >
          <Upload className="w-4 h-4 text-muted-foreground" />
          <span>Import JSON</span>
        </button>

        <div className="my-1.5 border-t border-border" />

        {userLabel ? (
          <button
            type="button"
            onClick={() => {
              setMoreSheetOpen(false);
              onLogout();
            }}
            className="touch-target w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition cursor-pointer"
          >
            <span className="flex items-center gap-3 min-w-0">
              <User className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="truncate">{userLabel}</span>
            </span>
            <span className="text-xs font-semibold text-rose-600 shrink-0">Log out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMoreSheetOpen(false);
              onOpenAccount();
            }}
            className="touch-target w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-[#5B45FF] hover:bg-[#F3F0FF] transition cursor-pointer"
          >
            <User className="w-4 h-4" />
            <span>Log in / Create Account</span>
          </button>
        )}

        <div className="my-1.5 border-t border-border" />

        <button
          type="button"
          onClick={() => {
            setMoreSheetOpen(false);
            onResetToSample();
          }}
          className="touch-target w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset to Sample</span>
        </button>
      </ResponsiveModal>

      {/* DOWNLOAD FORMATS BOTTOM SHEET */}
      <ResponsiveModal
        open={downloadSheetOpen}
        onOpenChange={setDownloadSheetOpen}
        title="Download Resume"
        variant="sheet"
        contentClassName="p-3 space-y-1.5"
      >
        <button
          type="button"
          disabled={downloadingPdf}
          onClick={() => {
            setDownloadSheetOpen(false);
            onDownload();
          }}
          className="touch-target w-full flex items-start gap-3 px-3.5 py-3 rounded-xl hover:bg-[#F3F0FF] text-left transition cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4 text-[#5B45FF] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-[#18152B] dark:text-foreground">Download PDF</div>
            <div className="text-xs text-slate-500">ATS-safe vector PDF with exact layout</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setDownloadSheetOpen(false);
            onDownloadDocx();
          }}
          className="touch-target w-full flex items-start gap-3 px-3.5 py-3 rounded-xl hover:bg-[#F3F0FF] text-left transition cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-[#18152B] dark:text-foreground">Download Word (.docx)</div>
            <div className="text-xs text-slate-500">Editable, ATS-safe Word document</div>
          </div>
        </button>

        <div className="my-1 border-t border-border" />

        <button
          type="button"
          onClick={() => {
            setDownloadSheetOpen(false);
            onPrintFallback();
          }}
          className="touch-target w-full flex items-start gap-3 px-3.5 py-3 rounded-xl hover:bg-muted text-left transition cursor-pointer"
        >
          <Printer className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-slate-700 dark:text-foreground">Print / Save as PDF</div>
            <div className="text-xs text-slate-500">Native browser print dialog</div>
          </div>
        </button>
      </ResponsiveModal>
    </>
  );
}
