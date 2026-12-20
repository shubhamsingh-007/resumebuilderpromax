import React, { useRef, useState } from "react";
import { ChevronDown, Download, FileText, Loader2, Printer } from "lucide-react";

import { useClickOutside } from "@/hooks/use-click-outside";

interface DownloadMenuProps {
  downloadingPdf: boolean;
  onDownloadPdf: () => void;
  onDownloadDocx: () => void;
  onPrintFallback: () => void;
}

/**
 * Split-chevron Download button:
 *  - Primary click triggers 1-click PDF download (Headless Chromium with Print fallback).
 *  - Chevron opens a menu with PDF, Word (.docx), and Print / Save as PDF.
 */
export function DownloadMenu({
  downloadingPdf,
  onDownloadPdf,
  onDownloadDocx,
  onPrintFallback,
}: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  useClickOutside(menuRef, () => setOpen(false), open);

  return (
    <div ref={menuRef} className="relative inline-flex items-stretch">
      <button
        type="button"
        disabled={downloadingPdf}
        onClick={() => {
          setOpen(false);
          onDownloadPdf();
        }}
        data-testid="download-pdf-primary"
        className="pl-4 pr-3 py-2 rounded-l-xl bg-[#18152B] hover:bg-[#272245] disabled:opacity-70 text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
      >
        <span className="hidden lg:inline">{downloadingPdf ? "Generating…" : "Download"}</span>
        {downloadingPdf ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
      </button>

      <button
        type="button"
        disabled={downloadingPdf}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More download formats"
        data-testid="download-menu-chevron"
        onClick={() => setOpen((o) => !o)}
        className="px-2 py-2 rounded-r-xl bg-[#18152B] hover:bg-[#272245] disabled:opacity-70 border-l border-white/15 text-white flex items-center justify-center shadow-sm transition cursor-pointer"
      >
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          data-testid="download-menu-popover"
          className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#ECE7E4] p-1.5 z-50 text-left"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDownloadPdf();
            }}
            data-testid="download-opt-pdf"
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F3F0FF] flex items-start gap-2.5 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#5B45FF] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#18152B]">Download PDF</div>
              <div className="text-[11px] text-slate-500">ATS-safe vector PDF (exact layout)</div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDownloadDocx();
            }}
            data-testid="download-opt-docx"
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F3F0FF] flex items-start gap-2.5 transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#18152B]">Download Word (.docx)</div>
              <div className="text-[11px] text-slate-500">Editable, ATS-safe Word file</div>
            </div>
          </button>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onPrintFallback();
            }}
            data-testid="download-opt-print"
            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-start gap-2.5 transition cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-slate-700">Print / Save as PDF</div>
              <div className="text-[11px] text-slate-500">Native browser print dialog</div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
