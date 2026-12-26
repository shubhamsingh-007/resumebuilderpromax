import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileText, Palette, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

import { ResponsiveModal } from "@/components/ui/responsive-modal";

const MM_TO_PX = 96 / 25.4;

export interface MobilePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resumeName: string;
  pageFormat?: "A4" | "Letter" | string;
  onDownload: () => void;
  onDownloadDocx?: () => void;
  onOpenTemplates?: () => void;
  /** Return focus to the Preview button when closing. */
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
  /** Renders the shared ResumePreview component with the computed WYSIWYG scale. */
  renderPreview: (opts: {
    zoom: number;
    onPageCountChange: (count: number) => void;
  }) => React.ReactNode;
}

function touchDistance(t1: React.Touch, t2: React.Touch): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

/**
 * Full-screen mobile resume preview modal.
 * - Mounts ResumePreview ONLY while open (saves memory & CPU while typing).
 * - Renders at exact physical A4/Letter dimensions scaled via CSS transform to fit screen width.
 * - Supports vertical multi-page scroll, "Page X of Y" tracking, pinch-to-zoom, double-tap zoom,
 *   orientation/resize recomputation, Escape & Android/browser Back button closing, and WCAG AA focus management.
 */
export function MobilePreviewModal({
  open,
  onOpenChange,
  resumeName,
  pageFormat = "A4",
  onDownload,
  onDownloadDocx,
  onOpenTemplates,
  returnFocusRef,
  renderPreview,
}: MobilePreviewModalProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pageWidthPx = (pageFormat === "Letter" ? 215.9 : 210) * MM_TO_PX;
  const computeInitialFit = () => {
    if (typeof window === "undefined") return 0.42;
    const availW = Math.max(240, window.innerWidth - 24);
    return Math.min(1.1, Math.max(0.25, availW / pageWidthPx));
  };
  const [fitScale, setFitScale] = useState(computeInitialFit);
  const [zoomMultiplier, setZoomMultiplier] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);

  // Pinch & double-tap tracking refs
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartMultRef = useRef(1);
  const lastTapTimeRef = useRef(0);

  const effectiveZoom = Number((fitScale * zoomMultiplier).toFixed(3));
  const isZoomed = zoomMultiplier > 1.02;

  // Measure available width and recompute fit-to-width on resize / orientation change
  const recomputeFit = useCallback(() => {
    const el = stageRef.current;
    const width =
      el && el.clientWidth > 0
        ? el.clientWidth
        : typeof window !== "undefined"
          ? window.innerWidth
          : 390;
    const availW = Math.max(240, width - 24);
    const nextFit = Math.min(1.1, Math.max(0.25, availW / pageWidthPx));
    setFitScale(nextFit);
  }, [pageWidthPx]);

  useEffect(() => {
    if (!open) {
      setZoomMultiplier(1);
      setCurrentPage(1);
      return;
    }

    // Measure immediately and observe resizes / orientation changes
    recomputeFit();
    const raf = window.requestAnimationFrame(() => {
      recomputeFit();
    });

    const el = stageRef.current;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => recomputeFit());
      ro.observe(el);
    }

    const onOrientationOrResize = () => {
      window.setTimeout(recomputeFit, 80);
    };
    window.addEventListener("resize", onOrientationOrResize);
    window.addEventListener("orientationchange", onOrientationOrResize);

    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", onOrientationOrResize);
      window.removeEventListener("orientationchange", onOrientationOrResize);
    };
  }, [open, recomputeFit]);

  // Track visible page ("Page X of Y") as the user scrolls vertically
  useEffect(() => {
    if (!open || pageCount <= 1) {
      setCurrentPage(1);
      return;
    }
    const stage = stageRef.current;
    if (!stage || typeof IntersectionObserver === "undefined") return;

    const sheets = Array.from(stage.querySelectorAll<HTMLElement>("[data-page-index]"));
    if (sheets.length === 0) return;

    const ratios = new Map<number, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset["pageIndex"] ?? 1);
          ratios.set(idx, entry.intersectionRatio);
        }
        let bestPage = 1;
        let bestRatio = -1;
        ratios.forEach((ratio, idx) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = idx;
          }
        });
        setCurrentPage(bestPage);
      },
      { root: stage, threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    sheets.forEach((sheet) => io.observe(sheet));
    return () => io.disconnect();
  }, [open, pageCount, effectiveZoom]);

  const clampMult = (m: number) => Math.min(2.6, Math.max(0.75, Number(m.toFixed(2))));

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const t0 = e.touches.item(0);
      const t1 = e.touches.item(1);
      if (t0 && t1) {
        pinchStartDistRef.current = touchDistance(t0, t1);
        pinchStartMultRef.current = zoomMultiplier;
      }
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTimeRef.current < 280) {
        // Double-tap toggles between fit-to-width (1x) and 1.75x zoom
        setZoomMultiplier((prev) => (prev > 1.05 ? 1 : 1.75));
        lastTapTimeRef.current = 0;
      } else {
        lastTapTimeRef.current = now;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const t0 = e.touches.item(0);
      const t1 = e.touches.item(1);
      if (t0 && t1) {
        const dist = touchDistance(t0, t1);
        const scaleFactor = dist / pinchStartDistRef.current;
        setZoomMultiplier(clampMult(pinchStartMultRef.current * scaleFactor));
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
  };

  const handleCloseAutoFocus = (event: Event) => {
    if (returnFocusRef?.current) {
      event.preventDefault();
      returnFocusRef.current.focus();
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={`Preview: ${resumeName}`}
      description="Live WYSIWYG resume preview"
      variant="fullscreen"
      historyKey="resume-preview"
      hideTitle
      hideDefaultClose
      onCloseAutoFocus={handleCloseAutoFocus}
      className="bg-background text-foreground"
      contentClassName="flex flex-col overflow-hidden p-0"
    >
      {/* Modal Header (follows theme / dark mode) */}
      <header className="no-print flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-border bg-background/95 backdrop-blur shrink-0 pt-safe">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-foreground truncate">
            {resumeName}
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {pageFormat} · {Math.round(effectiveZoom * 100)}%
            {pageCount > 1 ? ` · Page ${currentPage} of ${pageCount}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenTemplates && (
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onOpenTemplates();
              }}
              aria-label="Switch template"
              title="Switch template"
              className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <Palette className="h-4 w-4" />
            </button>
          )}

          {onDownloadDocx && (
            <button
              type="button"
              onClick={onDownloadDocx}
              aria-label="Download Word (.docx — ATS Single-Column)"
              title="Download Word (.docx — ATS Single-Column)"
              data-testid="mobile-preview-download-docx"
              className="touch-target inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <FileText className="h-4 w-4 text-[#2563EB]" />
              <span>Word</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDownload}
            data-testid="mobile-preview-download-pdf"
            className="touch-target inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#18152B] dark:bg-primary px-3.5 text-xs font-semibold text-white dark:text-primary-foreground hover:opacity-95 transition cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Download className="h-4 w-4" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close preview"
            className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Scrollable / Zoomable Preview Stage */}
      <div
        ref={stageRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 min-h-0 overflow-auto overscroll-contain bg-[#F3EFEA] dark:bg-zinc-900 p-3 pb-24"
        style={{
          touchAction: isZoomed ? "pan-x pan-y" : "pan-y",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {/* Resume page always renders with real export colors (never inverted in dark mode) */}
        <div
          className="flex justify-center mx-auto"
          style={{ width: `${Math.ceil(pageWidthPx * effectiveZoom)}px` }}
        >
          {open ? renderPreview({ zoom: effectiveZoom, onPageCountChange: setPageCount }) : null}
        </div>
      </div>

      {/* Bottom Floating Controls: Page X of Y + Zoom controls */}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-center justify-center px-4 pb-[calc(var(--safe-bottom)+0.75rem)]">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-border bg-background/95 backdrop-blur px-2 py-1 shadow-lg text-xs font-semibold text-foreground">
          {pageCount > 1 && (
            <>
              <span
                data-testid="mobile-preview-page-indicator"
                aria-live="polite"
                className="px-2.5 py-1 text-xs font-bold tabular-nums text-foreground"
              >
                Page {currentPage} of {pageCount}
              </span>
              <div className="h-4 w-[1px] bg-border" aria-hidden="true" />
            </>
          )}

          <button
            type="button"
            onClick={() => setZoomMultiplier((m) => clampMult(m - 0.25))}
            disabled={zoomMultiplier <= 0.75}
            aria-label="Zoom out preview"
            className="touch-target inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted disabled:opacity-35 transition cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setZoomMultiplier(1)}
            aria-label="Reset preview zoom to fit width"
            className="inline-flex h-10 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold text-foreground hover:bg-muted transition cursor-pointer tabular-nums"
          >
            {isZoomed ? <RotateCcw className="h-3 w-3" /> : null}
            <span>{isZoomed ? "Fit" : `${Math.round(effectiveZoom * 100)}%`}</span>
          </button>

          <button
            type="button"
            onClick={() => setZoomMultiplier((m) => clampMult(m + 0.25))}
            disabled={zoomMultiplier >= 2.6}
            aria-label="Zoom in preview"
            className="touch-target inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted disabled:opacity-35 transition cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
