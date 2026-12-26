import type { ComponentType, ReactNode } from "react";
import { ChevronDown, Link2, Smile } from "lucide-react";

import {
  HEADER_ICON_STYLES,
  normalizeHeaderConfig,
  type HeaderAlignment,
  type HeaderArrangement,
  type HeaderIconStyle,
  type HeaderNameStyle,
  type HeaderSeparator,
  type HeaderTitleStyle,
  type NormalizedHeaderConfig,
} from "@/lib/header-style";

interface ContactIconBadgeProps {
  icon: ComponentType<{ className?: string; style?: React.CSSProperties }>;
  iconStyle: HeaderIconStyle;
  accentColor: string;
  inverted?: boolean;
}

/**
 * Renders a contact detail icon in any of the 7 FlowCV-inspired icon styles
 * with legible contrast across both light and dark/inverted resume headers.
 */
export function ContactIconBadge({
  icon: IconComp,
  iconStyle,
  accentColor,
  inverted = false,
}: ContactIconBadgeProps) {
  if (iconStyle === "plain") {
    return (
      <IconComp
        className="w-3.5 h-3.5 shrink-0 opacity-85"
        style={{ color: inverted ? "#ffffff" : accentColor }}
      />
    );
  }

  const isFilled = iconStyle.startsWith("filled-");
  const radius = iconStyle.endsWith("-circle")
    ? "9999px"
    : iconStyle.endsWith("-rounded")
      ? "4px"
      : "0px";

  const bgColor = isFilled ? (inverted ? "rgba(255,255,255,0.92)" : accentColor) : "transparent";

  const fgColor = isFilled
    ? inverted
      ? accentColor
      : "#ffffff"
    : inverted
      ? "#ffffff"
      : accentColor;

  const borderColor = isFilled ? "transparent" : inverted ? "rgba(255,255,255,0.75)" : accentColor;

  return (
    <span
      data-icon-style={iconStyle}
      className="inline-flex items-center justify-center shrink-0"
      style={{
        width: "16px",
        height: "16px",
        borderRadius: radius,
        backgroundColor: bgColor,
        color: fgColor,
        border: isFilled ? undefined : `1px solid ${borderColor}`,
      }}
    >
      <IconComp className="w-2.5 h-2.5 shrink-0" />
    </span>
  );
}

interface HeaderCustomizerProps {
  id?: string | null | undefined;
  header: Record<string, unknown>;
  linksShowIcons?: boolean;
  advancedOpen: boolean;
  hideAdvancedSettings?: boolean;
  scopeBadge?: ReactNode | undefined;
  onToggleAdvanced: () => void;
  onPatchHeader: (patch: Partial<NormalizedHeaderConfig>) => void;
}

export function HeaderCustomizer({
  id = "cust-header",
  header,
  linksShowIcons = false,
  advancedOpen,
  hideAdvancedSettings = false,
  scopeBadge,
  onToggleAdvanced,
  onPatchHeader,
}: HeaderCustomizerProps) {
  const cfg = normalizeHeaderConfig(header);
  const isInline = cfg.arrangement === "inline";
  const showIconsActive = cfg.separator === "icon" || linksShowIcons;

  const alignmentOptions: { id: HeaderAlignment; label: string }[] = [
    { id: "left", label: "Left" },
    { id: "center", label: "Center" },
  ];

  const arrangementOptions: { id: HeaderArrangement; label: string }[] = [
    { id: "stacked", label: "Stacked" },
    { id: "inline", label: "Inline" },
    { id: "two-col", label: "2-Column" },
  ];

  const separatorOptions: { id: HeaderSeparator; label: string }[] = isInline
    ? [
        { id: "icon", label: "Icon" },
        { id: "bullet", label: "• Bullet" },
        { id: "bar", label: "| Bar" },
        { id: "none", label: "None" },
      ]
    : [
        { id: "icon", label: "Icon" },
        { id: "none", label: "None" },
      ];

  const effectiveSep: HeaderSeparator =
    !isInline && (cfg.separator === "bullet" || cfg.separator === "bar") ? "none" : cfg.separator;

  return (
    <div
      id={id ?? undefined}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-[#18152B]">Header</h2>
        {scopeBadge}
      </div>

      {/* Text Alignment */}
      <div>
        <span className="block text-xs font-bold text-[#18152B] mb-2">Text Alignment</span>
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Header text alignment"
        >
          {alignmentOptions.map((opt) => {
            const active = cfg.alignment === opt.id;
            const barPrimary = active ? "var(--brand-primary)" : "#94A3B8";
            const barMuted = active ? "#A59BFF" : "#CBD5E1";
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={opt.label}
                onClick={() => onPatchHeader({ alignment: opt.id })}
                className="flex flex-col items-center gap-1.5 cursor-pointer group focus:outline-hidden"
              >
                <span
                  className={`w-full h-12 rounded-xl border-2 flex flex-col justify-center gap-1.5 px-4 transition ${
                    active
                      ? "border-brand-primary bg-brand-selected-bg"
                      : "border-slate-200 bg-white group-hover:border-slate-300 group-hover:bg-slate-50/70"
                  }`}
                >
                  {opt.id === "left" ? (
                    <>
                      <span
                        className="h-[4px] w-10 rounded-full block"
                        style={{ backgroundColor: barPrimary }}
                      />
                      <span
                        className="h-[3.5px] w-6 rounded-full block"
                        style={{ backgroundColor: barMuted }}
                      />
                    </>
                  ) : (
                    <>
                      <span
                        className="h-[4px] w-10 rounded-full block mx-auto"
                        style={{ backgroundColor: barPrimary }}
                      />
                      <span className="flex items-center justify-center gap-1.5">
                        <span
                          className="h-[3.5px] w-4 rounded-full block"
                          style={{ backgroundColor: barMuted }}
                        />
                        <span
                          className="h-[3.5px] w-4 rounded-full block"
                          style={{ backgroundColor: barMuted }}
                        />
                      </span>
                    </>
                  )}
                </span>
                <span
                  className={`text-xs font-semibold ${active ? "text-brand-primary" : "text-slate-600"}`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Details Arrangement */}
      <div className="space-y-2.5">
        <span className="block text-xs font-bold text-[#18152B]">Details Arrangement</span>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Details arrangement">
          {arrangementOptions.map((opt) => {
            const active = cfg.arrangement === opt.id;
            const barColor = active ? "var(--brand-primary)" : "#94A3B8";
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={opt.label}
                title={opt.label}
                onClick={() => onPatchHeader({ arrangement: opt.id })}
                className={`h-10 px-3 rounded-xl border-2 flex items-center justify-center transition cursor-pointer ${
                  active
                    ? "border-brand-primary bg-brand-selected-bg"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                }`}
              >
                {opt.id === "stacked" && (
                  <span className="flex flex-col gap-[3px] w-7">
                    <span
                      className="h-[2.5px] w-full rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span
                      className="h-[2.5px] w-5 rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span
                      className="h-[2.5px] w-6 rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                  </span>
                )}
                {opt.id === "inline" && (
                  <span className="flex flex-col gap-[3px] items-center w-9">
                    <span className="flex gap-1 w-full justify-center">
                      <span
                        className="h-[2.5px] w-2.5 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                      <span
                        className="h-[2.5px] w-3 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                      <span
                        className="h-[2.5px] w-2 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                    </span>
                    <span className="flex gap-1 w-full justify-center">
                      <span
                        className="h-[2.5px] w-3.5 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                      <span
                        className="h-[2.5px] w-3.5 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                    </span>
                  </span>
                )}
                {opt.id === "two-col" && (
                  <span className="grid grid-cols-2 gap-x-1.5 gap-y-[3px] w-8">
                    <span
                      className="h-[2.5px] rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span
                      className="h-[2.5px] rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span
                      className="h-[2.5px] rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span
                      className="h-[2.5px] rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Icon / Separator row */}
        <div
          className={`grid gap-2 ${isInline ? "grid-cols-4" : "grid-cols-2"}`}
          role="radiogroup"
          aria-label="Contact details indicator"
        >
          {separatorOptions.map((opt) => {
            const active = effectiveSep === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onPatchHeader({ separator: opt.id })}
                className={`py-2 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {opt.id === "icon" && <Smile className="w-3.5 h-3.5 shrink-0" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Icon Style (shown when icons are active) */}
      {showIconsActive && (
        <div>
          <span className="block text-xs font-bold text-[#18152B] mb-2">Icon Style</span>
          <div
            className="grid grid-cols-7 gap-1.5"
            role="radiogroup"
            aria-label="Header icon style"
          >
            {HEADER_ICON_STYLES.map((style) => {
              const active = cfg.iconStyle === style.id;
              const isFilled = style.variant === "filled";
              const isOutline = style.variant === "outline";
              const radius =
                style.shape === "circle"
                  ? "9999px"
                  : style.shape === "rounded"
                    ? "6px"
                    : style.shape === "square"
                      ? "1px"
                      : "0px";

              return (
                <button
                  key={style.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={style.label}
                  title={style.label}
                  onClick={() => onPatchHeader({ iconStyle: style.id })}
                  className={`h-9 rounded-lg flex items-center justify-center transition cursor-pointer ${
                    active
                      ? "bg-brand-selected-bg ring-2 ring-brand-primary/30"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="inline-flex items-center justify-center"
                    style={{
                      width: style.variant === "plain" ? "20px" : "24px",
                      height: style.variant === "plain" ? "20px" : "24px",
                      borderRadius: radius,
                      backgroundColor: isFilled
                        ? active
                          ? "var(--brand-primary)"
                          : "#94A3B8"
                        : "transparent",
                      color: isFilled ? "#ffffff" : active ? "var(--brand-primary)" : "#64748B",
                      border: isOutline
                        ? `1.5px solid ${active ? "var(--brand-primary)" : "#CBD5E1"}`
                        : undefined,
                    }}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Advanced Settings */}
      {!hideAdvancedSettings && (
        <div className="rounded-xl bg-[#F8F7FA] border border-[#ECE7E4]/80 overflow-hidden">
          <button
            type="button"
            onClick={onToggleAdvanced}
            aria-expanded={advancedOpen}
            className="w-full px-3.5 py-2.5 text-xs font-bold text-[#18152B] flex items-center justify-between cursor-pointer hover:bg-[#F3F2F7] transition"
          >
            <span>Advanced Settings</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
            />
          </button>

          {advancedOpen && (
            <div className="px-3.5 pb-3.5 pt-1 space-y-3.5">
              {/* Name Style */}
              <div>
                <span className="block text-xs font-bold text-[#18152B] mb-1.5">Name Style</span>
                <div className="flex items-center gap-2" role="radiogroup" aria-label="Name style">
                  {[
                    { id: "normal" as HeaderNameStyle, label: "Normal", cls: "font-normal" },
                    { id: "bold" as HeaderNameStyle, label: "Bold", cls: "font-bold" },
                  ].map((opt) => {
                    const active = cfg.nameStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={opt.label}
                        title={opt.label}
                        onClick={() => onPatchHeader({ nameStyle: opt.id })}
                        className={`w-10 h-9 rounded-lg border text-sm transition cursor-pointer ${opt.cls} ${
                          active
                            ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        Aa
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Professional Title Style */}
              <div>
                <span className="block text-xs font-bold text-[#18152B] mb-1.5">
                  Professional Title Style
                </span>
                <div
                  className="flex items-center gap-2"
                  role="radiogroup"
                  aria-label="Professional title style"
                >
                  {[
                    { id: "normal" as HeaderTitleStyle, label: "Normal", cls: "not-italic" },
                    { id: "italic" as HeaderTitleStyle, label: "Italic", cls: "italic" },
                  ].map((opt) => {
                    const active = cfg.titleStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={opt.label}
                        title={opt.label}
                        onClick={() => onPatchHeader({ titleStyle: opt.id })}
                        className={`w-10 h-9 rounded-lg border text-sm transition cursor-pointer ${opt.cls} ${
                          active
                            ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        Aa
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Professional Title Position */}
              <div>
                <span className="block text-xs font-bold text-[#18152B] mb-1.5">
                  Professional Title Position
                </span>
                <div
                  className="grid grid-cols-2 gap-2"
                  role="radiogroup"
                  aria-label="Professional title position"
                >
                  {[
                    { sameLine: true, label: "Try Same Line" },
                    { sameLine: false, label: "Below" },
                  ].map((opt) => {
                    const active = cfg.sameLineTitle === opt.sameLine;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onPatchHeader({ sameLineTitle: opt.sameLine })}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          active
                            ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
