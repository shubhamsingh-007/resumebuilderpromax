import React, { useRef, useState } from "react";
import { ChevronDown, Download, FileText } from "lucide-react";

import { useClickOutside } from "@/hooks/use-click-outside";

interface DownloadMenuProps {
  onDownloadPdf: () => void;
  onDownloadDocx: () => void;
}

/**
 * Split-chevron Download button:
 *  - Primary click opens Print / Save as PDF directly.
 *  - Chevron opens a menu with Download as PDF and Download as Word (.docx).
 */
export function DownloadMenu({ onDownloadPdf, onDownloadDocx }: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  useClickOutside(menuRef, () => setOpen(false), open);

  return (
    <div ref={menuRef} className="relative inline-flex items-stretch">
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          onDownloadPdf();
        }}
        data-testid="download-pdf-primary"
        className="pl-4 pr-3 py-2 rounded-l-xl bg-[#292524] hover:bg-[#1C1917] text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
      >
        <span className="hidden lg:inline">Download</span>
        <Download className="w-4 h-4" />
      </button>

      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More download formats"
        data-testid="download-menu-chevron"
        onClick={() => setOpen((o) => !o)}
        className="px-2 py-2 rounded-r-xl bg-[#292524] hover:bg-[#1C1917] border-l border-white/15 text-white flex items-center justify-center shadow-sm transition cursor-pointer"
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
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-brand-selected-bg flex items-start gap-2.5 transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#18152B]">Download as PDF</div>
              <div className="text-[11px] text-slate-600">
                Exact visual layout via print dialog
              </div>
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
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-brand-selected-bg flex items-start gap-2.5 transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#18152B]">
                Word (.docx — ATS Single-Column)
              </div>
              <div className="text-[11px] text-slate-600">
                Clean single-column Word file for ATS &amp; recruiters
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
