import React, { useEffect, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

import { EntryLayoutEditor } from "@/components/EntryLayoutEditor";
import {
  normalizeFooterConfig,
  normalizeLinksConfig,
  type HeaderLinkStyling,
  type ResumeFooterConfig,
  type ResumeLinksConfig,
} from "@/lib/link-footer-style";
import { SectionHeadingStylePicker } from "@/components/SectionHeadingStylePicker";
import { PillSlider } from "@/components/ui/pill-slider";
import { AppSelect } from "@/components/ui/select";
import type { EntryLayoutConfig } from "@/lib/entry-layout";
import {
  normalizeHeaderConfig,
  type HeaderNameStyle,
  type HeaderTitleStyle,
  type NormalizedHeaderConfig,
} from "@/lib/header-style";
import { DATE_FORMAT_OPTIONS } from "@/lib/resume-dates";
import { NAME_FONTS, ensureFontsLoaded, fontStack } from "@/lib/resume-fonts";
import {
  FORMAT_LABELS,
  resolveSectionOptions,
  sectionControls,
  type SectionOptions,
} from "@/lib/resume-section-options";
import { SCOPE_META, type CustomizationScope } from "@/lib/section-customization-map";

export function CustomizationScopeBadge({ scope }: { scope?: CustomizationScope | undefined }) {
  if (!scope) return null;
  const meta = SCOPE_META[scope];
  const toneClass =
    meta.tone === "section"
      ? "bg-brand-selected-bg text-brand-primary border-[#FBCFE8]"
      : "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span
      title={meta.title}
      className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold tracking-wide ${toneClass}`}
    >
      {meta.label}
    </span>
  );
}

function CardHeader({
  title,
  scope,
  as = "h3",
}: {
  title: string;
  scope?: CustomizationScope | undefined;
  as?: "h2" | "h3";
}) {
  const Heading = as;
  return (
    <div className="flex items-center justify-between gap-2">
      <Heading className="text-lg font-extrabold text-[#18152B] wrap-break-word">{title}</Heading>
      <CustomizationScopeBadge scope={scope} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Name Card (Style + Body Font / Creative Font Family Grid)               */
/* -------------------------------------------------------------------------- */

interface NameCustomizerCardProps {
  id?: string | undefined;
  scope?: CustomizationScope | undefined;
  headingTag?: "h2" | "h3";
  header: Record<string, unknown>;
  bodyFont: string;
  nameFont: string;
  onPatchHeader: (patch: Partial<NormalizedHeaderConfig>) => void;
  onSelectNameFont: (font: string) => void;
  onPreviewNameFont?: ((font: string | null) => void) | undefined;
}

export function NameCustomizerCard({
  id,
  scope,
  headingTag = "h3",
  header,
  bodyFont,
  nameFont,
  onPatchHeader,
  onSelectNameFont,
  onPreviewNameFont,
}: NameCustomizerCardProps) {
  const cfg = normalizeHeaderConfig(header);
  const isCreative = Boolean(nameFont && nameFont !== "same");

  useEffect(() => {
    if (isCreative) {
      ensureFontsLoaded(NAME_FONTS);
    }
  }, [isCreative]);

  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <CardHeader title="Name" scope={scope} as={headingTag} />

      {/* Name Style */}
      <div>
        <span className="block text-xs font-bold text-[#18152B] mb-2">Style</span>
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

      {/* Name Font Family */}
      <div className="space-y-2.5">
        <span className="block text-xs font-bold text-[#18152B]">Font Family</span>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Name font family mode">
          <button
            type="button"
            role="radio"
            aria-checked={!isCreative}
            onClick={() => {
              onPreviewNameFont?.(null);
              onSelectNameFont("same");
            }}
            className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              !isCreative
                ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Body Font
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={isCreative}
            onClick={() => {
              ensureFontsLoaded(NAME_FONTS);
              if (!isCreative) {
                onSelectNameFont(NAME_FONTS[0]?.name ?? "Comfortaa");
              }
            }}
            className={`py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              isCreative
                ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Creative
          </button>
        </div>

        {!isCreative && (
          <p className="text-[11px] text-slate-500">
            Using your resume body font (<span className="font-semibold text-slate-700">{bodyFont}</span>).
          </p>
        )}

        {isCreative && (
          <div
            className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1"
            role="radiogroup"
            aria-label="Creative name font"
            onMouseLeave={() => onPreviewNameFont?.(null)}
          >
            {NAME_FONTS.map((font) => {
              const active = nameFont === font.name;
              return (
                <button
                  key={font.name}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onMouseEnter={() => onPreviewNameFont?.(font.name)}
                  onFocus={() => onPreviewNameFont?.(font.name)}
                  onBlur={() => onPreviewNameFont?.(null)}
                  onClick={() => {
                    onPreviewNameFont?.(null);
                    onSelectNameFont(font.name);
                  }}
                  style={{ fontFamily: fontStack(font.name) }}
                  className={`py-2 px-2.5 rounded-xl border text-xs truncate transition cursor-pointer ${
                    active
                      ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                      : "border-slate-200 bg-white text-[#18152B] hover:border-slate-300 hover:bg-slate-50"
                  }`}
                  title={font.name}
                >
                  {font.name}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Professional Title Card (Style + Position)                              */
/* -------------------------------------------------------------------------- */

interface ProfessionalTitleCustomizerCardProps {
  id?: string;
  scope?: CustomizationScope;
  headingTag?: "h2" | "h3";
  header: Record<string, unknown>;
  onPatchHeader: (patch: Partial<NormalizedHeaderConfig>) => void;
}

export function ProfessionalTitleCustomizerCard({
  id,
  scope,
  headingTag = "h3",
  header,
  onPatchHeader,
}: ProfessionalTitleCustomizerCardProps) {
  const cfg = normalizeHeaderConfig(header);

  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <CardHeader title="Professional Title" scope={scope} as={headingTag} />

      {/* Title Style */}
      <div>
        <span className="block text-xs font-bold text-[#18152B] mb-2">Style</span>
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

      {/* Position */}
      <div>
        <span className="block text-xs font-bold text-[#18152B] mb-2">Position</span>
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
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Photo Card                                                              */
/* -------------------------------------------------------------------------- */

interface PhotoCustomizerCardProps {
  id?: string;
  scope?: CustomizationScope;
  headingTag?: "h2" | "h3";
  hasPhoto: boolean;
  photo: { size: number; shape: string; grayscale: boolean };
  defaultSize: number;
  onPatchPhoto: (patch: Partial<{ size: number; shape: string; grayscale: boolean }>) => void;
  /** Provided in Customize tab so empty state links back to Content → Personal Details. */
  onGoToPersonalDetails?: () => void;
}

export function PhotoCustomizerCard({
  id,
  scope,
  headingTag = "h3",
  hasPhoto,
  photo,
  defaultSize,
  onPatchPhoto,
  onGoToPersonalDetails,
}: PhotoCustomizerCardProps) {
  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3"
    >
      <CardHeader title="Photo" scope={scope} as={headingTag} />
      {!hasPhoto ? (
        <p className="text-xs text-slate-600 leading-relaxed">
          {onGoToPersonalDetails ? (
            <>
              Photo design options appear once you add a photo in{" "}
              <button
                type="button"
                onClick={onGoToPersonalDetails}
                className="font-bold text-brand-primary underline cursor-pointer"
              >
                Content → Personal Details
              </button>
              .
            </>
          ) : (
            "Photo design options will appear here once you add a photo above."
          )}
        </p>
      ) : (
        <div className="space-y-4">
          <PillSlider
            label="Photo Size"
            value={photo.size}
            defaultValue={defaultSize}
            unit="px"
            min={48}
            max={112}
            step={8}
            onChange={(v) => onPatchPhoto({ size: v })}
          />
          <div className="grid grid-cols-3 gap-2">
            {["circle", "rounded", "square"].map((sh) => (
              <button
                key={sh}
                type="button"
                onClick={() => onPatchPhoto({ shape: sh })}
                className={`py-2 rounded-xl border text-xs font-semibold capitalize transition cursor-pointer ${
                  photo.shape === sh
                    ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {sh}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-semibold text-slate-700">Grayscale</span>
            <input
              type="checkbox"
              checked={photo.grayscale}
              onChange={(e) => onPatchPhoto({ grayscale: e.target.checked })}
              className="accent-brand-primary"
            />
          </label>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Link Styling Card                                                       */
/* -------------------------------------------------------------------------- */

function StyledCheckboxRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs font-medium text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
          checked
            ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
            : "border-slate-300 bg-white text-transparent"
        }`}
      >
        <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
      </span>
      <span>{label}</span>
    </label>
  );
}

interface LinksCustomizerCardProps {
  id?: string | undefined;
  scope?: CustomizationScope | undefined;
  headingTag?: "h2" | "h3";
  links: Partial<ResumeLinksConfig>;
  hasWebsite?: boolean | undefined;
  onPatchLinks: (patch: Partial<ResumeLinksConfig>) => void;
}

export function LinksCustomizerCard({
  id,
  scope,
  headingTag = "h3",
  links,
  hasWebsite = false,
  onPatchLinks,
}: LinksCustomizerCardProps) {
  const cfg = normalizeLinksConfig(links);
  const [advancedOpen, setAdvancedOpen] = useState(true);

  const toggleHeaderApply = (key: keyof HeaderLinkStyling) => {
    onPatchLinks({
      headerApply: {
        ...cfg.headerApply,
        [key]: !cfg.headerApply[key],
      },
    });
  };

  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <CardHeader title="Link Styling" scope={scope} as={headingTag} />

      <div className="space-y-2.5">
        <StyledCheckboxRow
          label="Underline"
          checked={cfg.underline}
          onChange={(underline) => onPatchLinks({ underline })}
        />
        <StyledCheckboxRow
          label="Blue color"
          checked={cfg.blueColor}
          onChange={(blueColor) => onPatchLinks({ blueColor })}
        />
        <StyledCheckboxRow
          label="Link icon"
          checked={cfg.linkIcon}
          onChange={(linkIcon) => onPatchLinks({ linkIcon })}
        />
      </div>

      <div className="rounded-xl bg-[#F8F7FA] border border-[#ECE7E4]/80 overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((o) => !o)}
          aria-expanded={advancedOpen}
          className="w-full px-3.5 py-2.5 text-xs font-bold text-[#18152B] flex items-center justify-between cursor-pointer hover:bg-[#F3F2F7] transition"
        >
          <span>Advanced Settings</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
          />
        </button>

        {advancedOpen && (
          <div className="px-3.5 pb-3.5 pt-1 space-y-3">
            <span className="block text-xs font-bold text-[#18152B]">
              Apply underline and blue color to header
            </span>
            <div className="space-y-2">
              <StyledCheckboxRow
                label="Email"
                checked={cfg.headerApply.email}
                onChange={() => toggleHeaderApply("email")}
              />
              <StyledCheckboxRow
                label="Phone"
                checked={cfg.headerApply.phone}
                onChange={() => toggleHeaderApply("phone")}
              />
              <StyledCheckboxRow
                label="LinkedIn"
                checked={cfg.headerApply.linkedin}
                onChange={() => toggleHeaderApply("linkedin")}
              />
              {hasWebsite && (
                <StyledCheckboxRow
                  label="Website"
                  checked={cfg.headerApply.website}
                  onChange={() => toggleHeaderApply("website")}
                />
              )}
            </div>

            <div className="pt-2 border-t border-[#ECE7E4] space-y-2">
              <StyledCheckboxRow
                label="Clickable PDF hyperlinks"
                checked={cfg.clickable}
                onChange={(clickable) => onPatchLinks({ clickable })}
              />
              <StyledCheckboxRow
                label="Hide https:// prefix"
                checked={cfg.hideHttps}
                onChange={(hideHttps) => onPatchLinks({ hideHttps })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4b. Footer Card                                                            */
/* -------------------------------------------------------------------------- */

interface FooterCustomizerCardProps {
  id?: string | undefined;
  scope?: CustomizationScope | undefined;
  headingTag?: "h2" | "h3";
  footer: Partial<ResumeFooterConfig>;
  onPatchFooter: (patch: Partial<ResumeFooterConfig>) => void;
}

export function FooterCustomizerCard({
  id = "cust-footer",
  scope,
  headingTag = "h2",
  footer,
  onPatchFooter,
}: FooterCustomizerCardProps) {
  const cfg = normalizeFooterConfig(footer);
  const [advancedOpen, setAdvancedOpen] = useState(true);

  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <CardHeader title="Footer" scope={scope} as={headingTag} />

      <div className="space-y-2.5">
        <StyledCheckboxRow
          label="Page numbers"
          checked={cfg.showPageNumbers}
          onChange={(showPageNumbers) => onPatchFooter({ showPageNumbers })}
        />
        <StyledCheckboxRow
          label="Email"
          checked={cfg.showEmail}
          onChange={(showEmail) => onPatchFooter({ showEmail })}
        />
        <StyledCheckboxRow
          label="Name"
          checked={cfg.showName}
          onChange={(showName) => onPatchFooter({ showName })}
        />
      </div>

      <div className="rounded-xl bg-[#F8F7FA] border border-[#ECE7E4]/80 overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((o) => !o)}
          aria-expanded={advancedOpen}
          className="w-full px-3.5 py-2.5 text-xs font-bold text-[#18152B] flex items-center justify-between cursor-pointer hover:bg-[#F3F2F7] transition"
        >
          <span>Advanced Settings</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
          />
        </button>

        {advancedOpen && (
          <div className="px-3.5 pb-3.5 pt-1 space-y-2.5">
            <StyledCheckboxRow
              label="Custom footer"
              checked={cfg.showCustomFooter}
              onChange={(showCustomFooter) => onPatchFooter({ showCustomFooter })}
            />
            {cfg.showCustomFooter && (
              <input
                type="text"
                aria-label="Custom footer text"
                placeholder="Optional footer text..."
                value={cfg.customText}
                onChange={(e) => onPatchFooter({ customText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-brand-primary"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Section Options Card (Per-Section Controls)                             */
/* -------------------------------------------------------------------------- */

interface SectionOptionsCardProps {
  section: { id: string; type: string; title: string; options?: SectionOptions | undefined };
  legacySkillsFormat?: string | undefined;
  scope?: CustomizationScope | undefined;
  onPatchSectionOptions: (sectionId: string, patch: Partial<SectionOptions>) => void;
}

export function SectionOptionsCard({
  section,
  legacySkillsFormat,
  scope,
  onPatchSectionOptions,
}: SectionOptionsCardProps) {
  const controls = sectionControls(section.type);
  const opts = resolveSectionOptions(
    { type: section.type, ...(section.options ? { options: section.options } : {}) },
    legacySkillsFormat,
  );

  const choice = (on: boolean) =>
    `rounded-xl border text-xs font-semibold transition cursor-pointer ${
      on
        ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
        : "border-slate-200 text-slate-600 hover:bg-slate-50"
    }`;

  const check = (
    label: string,
    checked: boolean,
    key: "inHeader" | "showHeading" | "groupPromotions",
  ) => (
    <label className="flex items-center gap-2.5 text-xs cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onPatchSectionOptions(section.id, { [key]: e.target.checked })}
        className="w-4 h-4 rounded accent-brand-primary"
      />
      <span className="font-medium text-slate-700">{label}</span>
    </label>
  );

  return (
    <div
      role="group"
      aria-label={`${section.title} customisations`}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3"
    >
      <CardHeader title={section.title} scope={scope} as="h3" />

      {controls.summary && (
        <div className="space-y-2.5">
          {check("Display summary as part of header", opts.inHeader, "inHeader")}
          {check("Show summary heading", opts.showHeading, "showHeading")}
        </div>
      )}

      {controls.order && (
        <div>
          <span className="block text-xs font-bold text-[#18152B] mb-2">
            {controls.order.label}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "title-first" as const, label: controls.order.titleFirst },
              { id: "org-first" as const, label: controls.order.orgFirst },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={opts.order === opt.id}
                onClick={() => onPatchSectionOptions(section.id, { order: opt.id })}
                className={`py-2 px-1 ${choice(opts.order === opt.id)}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {controls.promotions && (
        <div>
          <span className="block text-xs font-bold text-[#18152B] mb-2">Employment History</span>
          {check("Group promotions", opts.groupPromotions, "groupPromotions")}
          <p className="mt-1.5 text-[11px] text-slate-600 leading-snug">
            Roles that follow each other at the same employer are shown under one employer name.
          </p>
        </div>
      )}

      {controls.formats.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {controls.formats.map((format) => (
            <button
              key={format}
              type="button"
              aria-pressed={opts.format === format}
              onClick={() => onPatchSectionOptions(section.id, { format })}
              className={`py-2 px-3 ${choice(opts.format === format)}`}
            >
              {FORMAT_LABELS[format]}
            </button>
          ))}
        </div>
      )}

      {(opts.format === "grid" || opts.format === "level") && (
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={opts.columns === n}
              aria-label={`${n} ${n === 1 ? "column" : "columns"}`}
              title={`${n} ${n === 1 ? "column" : "columns"}`}
              onClick={() => onPatchSectionOptions(section.id, { columns: n })}
              className={`py-2.5 flex items-center justify-center gap-[2px] ${choice(opts.columns === n)}`}
            >
              {Array.from({ length: n }, (_, i) => (
                <span
                  key={i}
                  className="h-3 rounded-[1px] bg-current"
                  style={{ width: `${Math.max(4, 18 / n - 1)}px` }}
                />
              ))}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Entry Layout Card                                                       */
/* -------------------------------------------------------------------------- */

interface EntryLayoutCardProps {
  id?: string | undefined;
  scope?: CustomizationScope | undefined;
  headingTag?: "h2" | "h3";
  entries: EntryLayoutConfig;
  hasNarrowColumn: boolean;
  onPatchEntries: (patch: Partial<EntryLayoutConfig>) => void;
  onSyncBulletStyle?: ((glyph: string) => void) | undefined;
  onJumpToColumnWidth: () => void;
}

export function EntryLayoutCard({
  id,
  scope,
  headingTag = "h3",
  entries,
  hasNarrowColumn,
  onPatchEntries,
  onSyncBulletStyle,
  onJumpToColumnWidth,
}: EntryLayoutCardProps) {
  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <CardHeader title="Entry Layout" scope={scope} as={headingTag} />
      <EntryLayoutEditor
        entries={entries}
        hasNarrowColumn={hasNarrowColumn}
        onPatchEntries={onPatchEntries}
        {...(onSyncBulletStyle ? { onSyncBulletStyle } : {})}
        onJumpToColumnWidth={onJumpToColumnWidth}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Section Headings Card                                                   */
/* -------------------------------------------------------------------------- */

interface HeadingsCustomizerCardProps {
  id?: string;
  scope?: CustomizationScope;
  headingTag?: "h2" | "h3";
  headings: { style: number; capitalization: string; icons: string };
  onPatchHeadings: (
    patch: Partial<{ style: number; capitalization: string; icons: string }>,
  ) => void;
}

export function HeadingsCustomizerCard({
  id,
  scope,
  headingTag = "h3",
  headings,
  onPatchHeadings,
}: HeadingsCustomizerCardProps) {
  return (
    <div
      id={id}
      className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
    >
      <CardHeader title="Section Headings" scope={scope} as={headingTag} />
      <SectionHeadingStylePicker
        value={headings.style}
        onChange={(style) => onPatchHeadings({ style })}
      />
      <div>
        <span className="block text-xs font-bold text-[#18152B] mb-2">Capitalization</span>
        <div className="grid grid-cols-2 gap-2">
          {["capitalize", "uppercase"].map((cap) => (
            <button
              key={cap}
              type="button"
              onClick={() => onPatchHeadings({ capitalization: cap })}
              className={`py-2 rounded-xl border text-xs font-semibold capitalize transition cursor-pointer ${
                headings.capitalization === cap
                  ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {cap}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block text-xs font-bold text-[#18152B] mb-2">Icons</span>
        <div className="grid grid-cols-3 gap-2">
          {["none", "outline", "filled"].map((ic) => (
            <button
              key={ic}
              type="button"
              onClick={() => onPatchHeadings({ icons: ic })}
              className={`py-2 rounded-xl border text-xs font-semibold capitalize transition cursor-pointer ${
                headings.icons === ic
                  ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {ic}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Date Format Card                                                        */
/* -------------------------------------------------------------------------- */

interface DateFormatCardProps {
  scope?: CustomizationScope;
  selectId?: string;
  dateFormat: string;
  onChangeDateFormat: (next: string) => void;
}

export function DateFormatCard({
  scope,
  selectId = "inline-doc-date-format",
  dateFormat,
  onChangeDateFormat,
}: DateFormatCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
      <CardHeader title="Date Format" scope={scope} as="h3" />
      <AppSelect
        id={selectId}
        ariaLabel="Date Format"
        value={dateFormat}
        onValueChange={onChangeDateFormat}
        options={DATE_FORMAT_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 9. Bullet Style Card                                                       */
/* -------------------------------------------------------------------------- */

interface BulletStyleCardProps {
  scope?: CustomizationScope;
  bulletStyle: string;
  onChangeBulletStyle: (glyph: string) => void;
}

export function BulletStyleCard({
  scope,
  bulletStyle,
  onChangeBulletStyle,
}: BulletStyleCardProps) {
  return (
    <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
      <CardHeader title="Bullet Style" scope={scope} as="h3" />
      <div className="grid grid-cols-4 gap-2">
        {["•", "▪", "–", "▸"].map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={bulletStyle === b}
            onClick={() => onChangeBulletStyle(b)}
            className={`py-2 rounded-xl border text-sm font-bold transition cursor-pointer ${
              bulletStyle === b
                ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {b}
          </button>
        ))}
      </div>
    </div>
  );
}
