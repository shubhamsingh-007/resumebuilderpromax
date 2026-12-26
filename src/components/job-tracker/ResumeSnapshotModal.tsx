import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileText, Lock, Printer, ZoomIn, ZoomOut } from "lucide-react";

import { ResumePreview } from "@/components/ResumeFlowStudio";
import { deepMergeResume } from "@/lib/resume-templates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useModalHistory } from "@/hooks/use-modal-history";
import { ensureFontLoaded } from "@/lib/resume-fonts";
import type { JobResumeSnapshot } from "@/lib/job-tracker/types";

const MM_TO_PX = 96 / 25.4;

export function ResumeSnapshotModal({
  snapshot,
  open,
  onOpenChange,
}: {
  snapshot: JobResumeSnapshot | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  useModalHistory(open && Boolean(snapshot), () => onOpenChange(false), "resume-snapshot-modal");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fitZoom, setFitZoom] = useState(0.78);
  const [zoom, setZoom] = useState(0.78);

  const normalizedResume = useMemo(() => {
    if (!snapshot) return null;
    const raw = {
      ...(snapshot.snapshot_data as Record<string, unknown>),
      id: snapshot.resume_id,
      name: snapshot.resume_name,
    };
    return deepMergeResume(raw);
  }, [snapshot]);

  const pageFormat =
    normalizedResume?.customize?.document?.pageFormat === "Letter" ? "letter" : "A4";
  const pageWidthPx = (pageFormat === "letter" ? 215.9 : 210) * MM_TO_PX;

  const computeFit = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const avail = Math.max(240, el.clientWidth - 28);
    const next = Math.min(0.85, Math.max(0.28, Number((avail / pageWidthPx).toFixed(2))));
    setFitZoom(next);
    setZoom(next);
  }, [pageWidthPx]);

  useEffect(() => {
    if (!open || !normalizedResume) return;
    const bodyFont = normalizedResume.customize?.font?.body;
    const nameFont = normalizedResume.customize?.font?.name;
    if (bodyFont) ensureFontLoaded(bodyFont);
    if (nameFont && nameFont !== "same") ensureFontLoaded(nameFont);

    const raf = window.requestAnimationFrame(computeFit);
    const el = scrollRef.current;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(computeFit);
      ro.observe(el);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [open, normalizedResume, computeFit]);

  if (!snapshot || !normalizedResume) return null;

  const handlePrint = () => {
    const prevTitle = document.title;
    document.title = `${snapshot.resume_name} (Rev ${snapshot.resume_revision})`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="snapshot-print-dialog w-full h-[100dvh] max-w-none rounded-none sm:rounded-2xl sm:h-auto sm:max-w-5xl sm:w-[95vw] sm:max-h-[90dvh] flex flex-col p-0 overflow-hidden bg-[#FBF8F6]">
        <style>{`
          .pb-sheet { box-shadow: 0 12px 32px -14px rgba(24, 21, 43, 0.28), 0 1px 4px rgba(24, 21, 43, 0.06); }
          @media print {
            @page { margin: 0; size: ${pageFormat}; }
            html, body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
            .no-print, [data-slot="dialog-overlay"] { display: none !important; }
            body *:not(#resume-print-area):not(#resume-print-area *) { visibility: hidden !important; }
            .snapshot-print-dialog,
            .snapshot-print-scroll {
              position: static !important;
              inset: auto !important;
              transform: none !important;
              max-width: none !important;
              max-height: none !important;
              width: auto !important;
              height: auto !important;
              overflow: visible !important;
              padding: 0 !important;
              margin: 0 !important;
              border: none !important;
              box-shadow: none !important;
              background: #ffffff !important;
            }
            .pb-sheet { box-shadow: none !important; }
            #resume-print-area {
              visibility: visible !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              transform: none !important;
              box-shadow: none !important;
              margin: 0 !important;
              --pb-gap: 0px !important;
              min-height: 0 !important;
              height: calc(var(--pb-pages) * var(--pb-page-h) - 0.5mm) !important;
              overflow: hidden !important;
            }
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
        `}</style>

        <DialogHeader className="no-print px-4 sm:px-6 py-3.5 pt-[calc(var(--safe-top)+0.875rem)] sm:pt-4 bg-white border-b border-[#ECE7E4] shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-brand-primary shrink-0" />
              <DialogTitle className="text-base font-bold text-[#18152B] truncate">
                {snapshot.resume_name}
              </DialogTitle>
              <Badge variant="secondary" className="text-[11px] shrink-0">
                Rev {snapshot.resume_revision}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge className="hidden sm:inline-flex bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 gap-1 text-[11px]">
                <Lock className="w-3 h-3" /> Read-only snapshot
              </Badge>
              <Button
                type="button"
                size="sm"
                className="touch-target h-10 sm:h-8 rounded-xl bg-[#18152B] hover:bg-[#272245] text-white text-xs gap-1.5"
                onClick={handlePrint}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / PDF</span>
              </Button>
            </div>
          </div>
          <DialogDescription className="text-xs text-slate-600">
            Captured on {new Date(snapshot.captured_at).toLocaleString()}. Rendered in the exact
            template and styling frozen at application time.
          </DialogDescription>
        </DialogHeader>

        <div
          ref={scrollRef}
          className="snapshot-print-scroll flex-1 overflow-auto overscroll-contain p-3 sm:p-6 flex flex-col items-center pb-safe"
        >
          <div className="no-print sticky top-0 z-20 mb-4 bg-white/95 backdrop-blur border border-slate-200 shadow-xs rounded-full px-2.5 py-1 flex items-center gap-1.5 text-xs font-semibold text-[#18152B]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.28, +(z - 0.1).toFixed(2)))}
              className="touch-target p-2 sm:p-1 rounded-full hover:bg-slate-50 cursor-pointer"
              aria-label="Zoom out"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
            <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
              className="touch-target p-2 sm:p-1 rounded-full hover:bg-slate-50 cursor-pointer"
              aria-label="Zoom in"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
            <div className="w-[1px] h-4 bg-slate-200" />
            <button
              type="button"
              onClick={() => setZoom(fitZoom)}
              className="px-2.5 py-1.5 sm:py-0.5 rounded hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              Fit
            </button>
          </div>

          <div className="pb-12 flex justify-center w-full print:block print:pb-0">
            <ResumePreview resume={normalizedResume} zoom={zoom} printable={true} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
