import { SECTION_HEADING_STYLES, normalizeHeadingStyle } from "@/lib/section-heading-styles";

interface SectionHeadingStylePickerProps {
  value: number;
  onChange: (styleId: number) => void;
}

function HeadingThumbnail({ id, active }: { id: number; active: boolean }) {
  const accent = active ? "var(--brand-primary)" : "#475569";
  const textBar = active ? "#4C35F0" : "#64748B";
  const softLine = active ? "#C7BFFF" : "#CBD5E1";

  switch (id) {
    case 0: // Line: full bottom border
      return (
        <div className="w-full space-y-1">
          <div className="h-[5px] w-7 rounded-[1px]" style={{ backgroundColor: textBar }} />
          <div className="h-[1.5px] w-full" style={{ backgroundColor: accent }} />
          <div
            className="h-[2.5px] w-11 rounded-[1px] pt-0.5"
            style={{ backgroundColor: softLine }}
          />
        </div>
      );
    case 1: // Short: short accent underline
      return (
        <div className="w-full space-y-1">
          <div className="h-[5px] w-7 rounded-[1px]" style={{ backgroundColor: textBar }} />
          <div className="h-[2px] w-4 rounded-full" style={{ backgroundColor: accent }} />
          <div className="h-[2.5px] w-11 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 2: // Accent: colored text + subtle divider
      return (
        <div className="w-full space-y-1">
          <div className="h-[5px] w-8 rounded-[1px]" style={{ backgroundColor: accent }} />
          <div className="h-[1px] w-full" style={{ backgroundColor: softLine }} />
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 3: // Top & Bottom borders
      return (
        <div className="w-full space-y-1">
          <div
            className="w-full py-[3px] border-t border-b flex items-center"
            style={{ borderColor: accent }}
          >
            <div className="h-[4px] w-7 rounded-[1px]" style={{ backgroundColor: textBar }} />
          </div>
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 4: // Left bar
      return (
        <div className="w-full space-y-1">
          <div
            className="flex items-center gap-1.5 pl-1.5 border-l-[3px]"
            style={{ borderColor: accent }}
          >
            <div className="h-[5px] w-7 rounded-[1px]" style={{ backgroundColor: accent }} />
          </div>
          <div className="h-[2.5px] w-11 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 5: // Band (neutral soft gray bar)
      return (
        <div className="w-full space-y-1">
          <div
            className="w-full px-1.5 py-[3.5px] rounded-[2px] flex items-center"
            style={{ backgroundColor: active ? "#E9E5FF" : "#E2E8F0" }}
          >
            <div className="h-[4px] w-7 rounded-[1px]" style={{ backgroundColor: textBar }} />
          </div>
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 6: // Plain (clean text, no rule)
      return (
        <div className="w-full space-y-1.5">
          <div className="h-[5px] w-8 rounded-[1px]" style={{ backgroundColor: accent }} />
          <div className="h-[2.5px] w-11 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 7: // Dotted underline
      return (
        <div className="w-full space-y-1">
          <div className="h-[5px] w-7 rounded-[1px]" style={{ backgroundColor: textBar }} />
          <div className="w-full border-b-[1.5px] border-dotted" style={{ borderColor: accent }} />
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 8: // Side Lines (centered flanked by rules)
      return (
        <div className="w-full space-y-1">
          <div className="w-full flex items-center gap-1">
            <div className="h-[1px] flex-1" style={{ backgroundColor: accent }} />
            <div
              className="h-[4.5px] w-6 rounded-[1px] shrink-0"
              style={{ backgroundColor: accent }}
            />
            <div className="h-[1px] flex-1" style={{ backgroundColor: accent }} />
          </div>
          <div
            className="h-[2.5px] w-10 rounded-[1px] mx-auto"
            style={{ backgroundColor: softLine }}
          />
        </div>
      );
    case 9: // Tinted Band (centered or full primary tint)
      return (
        <div className="w-full space-y-1">
          <div
            className="w-full px-1.5 py-[3.5px] rounded-[3px] flex items-center justify-center border"
            style={{
              backgroundColor: active ? "#EDE9FE" : "#EFF6FF",
              borderColor: active ? "#C4B5FD" : "#BFDBFE",
            }}
          >
            <div className="h-[4px] w-7 rounded-[1px]" style={{ backgroundColor: accent }} />
          </div>
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 10: // Solid Banner (filled accent bar, white text)
      return (
        <div className="w-full space-y-1">
          <div
            className="w-full px-1.5 py-[3.5px] rounded-[2px] flex items-center"
            style={{ backgroundColor: accent }}
          >
            <div className="h-[4px] w-7 rounded-[1px] bg-white" />
          </div>
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
    case 11: // Wavy underline
    default:
      return (
        <div className="w-full space-y-0.5">
          <div className="h-[5px] w-7 rounded-[1px]" style={{ backgroundColor: textBar }} />
          <svg viewBox="0 0 48 6" className="w-full h-[5px] block" fill="none" aria-hidden="true">
            <path
              d="M0 3 Q3 0.5 6 3 T12 3 T18 3 T24 3 T30 3 T36 3 T42 3 T48 3"
              stroke={accent}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <div className="h-[2.5px] w-10 rounded-[1px]" style={{ backgroundColor: softLine }} />
        </div>
      );
  }
}

export function SectionHeadingStylePicker({ value, onChange }: SectionHeadingStylePickerProps) {
  const activeStyle = normalizeHeadingStyle(value);

  return (
    <div>
      <span className="block text-xs font-bold text-[#18152B] mb-2">Style</span>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Section heading style">
        {SECTION_HEADING_STYLES.map((style) => {
          const isSelected = activeStyle === style.id;
          return (
            <button
              key={style.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={style.name}
              title={`${style.name} — ${style.description}`}
              onClick={() => onChange(style.id)}
              className={`h-12 px-2.5 py-2 rounded-xl border-2 flex items-center justify-center transition cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary ${
                isSelected
                  ? "border-brand-primary bg-brand-selected-bg shadow-2xs"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
              }`}
            >
              <HeadingThumbnail id={style.id} active={isSelected} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
