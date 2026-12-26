import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

import { useClickOutside } from "@/hooks/use-click-outside";
import {
  FONT_CATEGORIES,
  RESUME_FONTS,
  ensureFontsLoaded,
  fontStack,
  type ResumeFont,
} from "@/lib/resume-fonts";

interface FontPickerProps {
  label: string;
  value: string;
  /** Optional custom font list (renders as a flat list when provided, e.g. curated Name Fonts). */
  fonts?: ResumeFont[];
  /** Extra first choice, such as "Same as body font". */
  sameOption?: { value: string; label: string; previewFont: string };
  onSelect: (font: string) => void;
  /** Called with a font while it is hovered or focused, and with null when that ends. */
  onPreview: (font: string | null) => void;
}

export function FontPicker({
  label,
  value,
  fonts,
  sameOption,
  onSelect,
  onPreview,
}: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const activeFonts = fonts ?? RESUME_FONTS;

  useClickOutside(
    containerRef,
    () => {
      onPreview(null);
      setOpen(false);
    },
    open,
  );

  useEffect(() => {
    if (open) ensureFontsLoaded(activeFonts);
  }, [open, activeFonts]);

  // Never leave a preview behind when the list goes away.
  useEffect(() => {
    if (!open) return;
    return () => onPreview(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const isSame = sameOption !== undefined && value === sameOption.value;
  const shownName = isSame ? sameOption.label : value;
  const shownFont = isSame ? sameOption.previewFont : value;

  const option = (optionValue: string, text: string, family: string) => {
    const selected = optionValue === value;
    return (
      <button
        key={optionValue}
        type="button"
        role="option"
        aria-selected={selected}
        onMouseEnter={() => onPreview(optionValue)}
        onFocus={() => onPreview(optionValue)}
        onClick={() => {
          onSelect(optionValue);
          onPreview(null);
          setOpen(false);
        }}
        style={{ fontFamily: fontStack(family) }}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-sm transition ${
          selected
            ? "bg-brand-selected-bg text-brand-primary"
            : "text-[#18152B] hover:bg-slate-50 focus:bg-slate-50"
        } focus:outline-hidden`}
      >
        <span className="truncate">{text}</span>
        {selected && <Check className="w-4 h-4 shrink-0" />}
      </button>
    );
  };

  return (
    <div ref={containerRef}>
      <span className="block text-xs font-bold text-[#18152B] mb-1">{label}</span>
      <button
        type="button"
        aria-label={`${label}: ${shownName}`}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className="w-full flex items-center justify-between gap-2 pl-3.5 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#18152B] text-left hover:border-slate-300 transition-colors focus:outline-hidden focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15"
      >
        <span className="truncate" style={{ fontFamily: fontStack(shownFont) }}>
          {shownName}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-600 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          onMouseLeave={() => onPreview(null)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) onPreview(null);
          }}
          className="mt-1.5 max-h-64 overflow-y-auto overscroll-contain thin-scroll rounded-xl border border-slate-200 bg-white shadow-lg p-1.5"
        >
          {sameOption && option(sameOption.value, sameOption.label, sameOption.previewFont)}
          {fonts ? (
            <div className="mt-0.5 space-y-0.5">
              {fonts.map((font) => option(font.name, font.name, font.name))}
            </div>
          ) : (
            FONT_CATEGORIES.map((category) => (
              <div key={category}>
                <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  {category}
                </div>
                {RESUME_FONTS.filter((font) => font.category === category).map((font) =>
                  option(font.name, font.name, font.name),
                )}
              </div>
            ))
          )}
          <p className="px-3 pt-2 pb-1 text-[11px] text-slate-600">
            Point at a font to try it on your resume.
          </p>
        </div>
      )}
    </div>
  );
}
