import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ChevronDown, SlidersHorizontal } from "lucide-react";

import { HeaderCustomizer } from "@/components/HeaderCustomizer";
import {
  BulletStyleCard,
  CustomizationScopeBadge,
  DateFormatCard,
  EntryLayoutCard,
  HeadingsCustomizerCard,
  LinksCustomizerCard,
  NameCustomizerCard,
  PhotoCustomizerCard,
  ProfessionalTitleCustomizerCard,
  SectionOptionsCard,
} from "@/components/customizers/SectionCustomizerCards";
import {
  hasNarrowResumeColumn,
  normalizeEntryLayoutConfig,
  type EntryLayoutConfig,
} from "@/lib/entry-layout";
import type { NormalizedHeaderConfig } from "@/lib/header-style";
import { normalizeLayoutConfig } from "@/lib/resume-content";
import { resolveSectionOptions, type SectionOptions } from "@/lib/resume-section-options";
import {
  getCustomizeNavAnchor,
  getSectionCustomizationCards,
  type SectionCustomizationTarget,
} from "@/lib/section-customization-map";

interface InlineSectionCustomizationsProps {
  /** Currently open editor target: "personal" or the active ResumeSection. */
  target: SectionCustomizationTarget;
  /** Whether the user has uploaded a profile photo (used by Photo card). */
  hasPhoto: boolean;
  /** Active resume's customize object. */
  customize: {
    document: { dateFormat: string };
    layout: Parameters<typeof normalizeLayoutConfig>[0];
    entries: Partial<EntryLayoutConfig> | null | undefined;
    headings: { style: number; capitalization: string; icons: string };
    font: { body: string; name: string };
    header: Record<string, unknown>;
    photo: { size: number; shape: string; grayscale: boolean };
    links: { clickable: boolean; hideHttps: boolean; showIcons: boolean };
    sections: { skillsFormat?: string | undefined; bulletStyle: string };
  };
  defaultPhotoSize: number;
  onPatchHeader: (patch: Partial<NormalizedHeaderConfig>) => void;
  onPatchPhoto: (patch: Partial<{ size: number; shape: string; grayscale: boolean }>) => void;
  onPatchLinks: (
    patch: Partial<{ clickable: boolean; hideHttps: boolean; showIcons: boolean }>,
  ) => void;
  onPatchEntries: (patch: Partial<EntryLayoutConfig>) => void;
  onPatchHeadings: (
    patch: Partial<{ style: number; capitalization: string; icons: string }>,
  ) => void;
  onPatchDateFormat: (dateFormat: string) => void;
  onPatchBulletStyle: (bulletStyle: string) => void;
  onSelectNameFont: (font: string) => void;
  onPreviewNameFont?: (font: string | null) => void;
  onPatchSectionOptions: (sectionId: string, patch: Partial<SectionOptions>) => void;
  onOpenCustomizeAnchor: (anchorId: string) => void;
}

export function InlineSectionCustomizations({
  target,
  hasPhoto,
  customize,
  defaultPhotoSize,
  onPatchHeader,
  onPatchPhoto,
  onPatchLinks,
  onPatchEntries,
  onPatchHeadings,
  onPatchDateFormat,
  onPatchBulletStyle,
  onSelectNameFont,
  onPreviewNameFont,
  onPatchSectionOptions,
  onOpenCustomizeAnchor,
}: InlineSectionCustomizationsProps) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const targetKey = target === "personal" ? "personal" : target.id;

  // Always reset to collapsed when switching to a different section.
  useEffect(() => {
    setOpen(false);
  }, [targetKey]);

  const resolvedFormat =
    target === "personal"
      ? undefined
      : resolveSectionOptions(
          { type: target.type, ...(target.options ? { options: target.options } : {}) },
          customize.sections.skillsFormat,
        ).format;

  const cards = getSectionCustomizationCards(target, resolvedFormat);
  if (cards.length === 0) return null;

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && typeof requestAnimationFrame !== "undefined") {
        requestAnimationFrame(() => {
          toggleRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
        });
      }
      return next;
    });
  };

  const customizeAnchor = getCustomizeNavAnchor(target);

  return (
    <div className="mt-3 space-y-3" data-testid="inline-section-customizations">
      <button
        ref={toggleRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="inline-customizations-toggle"
        className="w-full min-h-[44px] px-4 py-3 rounded-2xl border border-[#ECE7E4] bg-white/80 hover:bg-white text-[#18152B] flex items-center justify-between gap-3 text-left transition cursor-pointer shadow-2xs"
      >
        <span className="flex items-center gap-2.5 text-xs sm:text-[13px] font-bold">
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#BE185D]" />
          <span>
            {open ? "Hide customizations for this section" : "Show customizations for this section"}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-600 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div id={panelId} className="space-y-3" data-testid="inline-customizations-panel">
          {cards.map((card) => {
            switch (card.id) {
              case "header":
                return (
                  <HeaderCustomizer
                    key={card.id}
                    id={null}
                    header={customize.header}
                    linksShowIcons={customize.links.showIcons}
                    advancedOpen={false}
                    hideAdvancedSettings
                    scopeBadge={<CustomizationScopeBadge scope={card.scope} />}
                    onToggleAdvanced={() => {}}
                    onPatchHeader={onPatchHeader}
                  />
                );
              case "name":
                return (
                  <NameCustomizerCard
                    key={card.id}
                    scope={card.scope}
                    header={customize.header}
                    bodyFont={customize.font.body}
                    nameFont={customize.font.name}
                    onPatchHeader={onPatchHeader}
                    onSelectNameFont={onSelectNameFont}
                    onPreviewNameFont={onPreviewNameFont}
                  />
                );
              case "professional-title":
                return (
                  <ProfessionalTitleCustomizerCard
                    key={card.id}
                    scope={card.scope}
                    header={customize.header}
                    onPatchHeader={onPatchHeader}
                  />
                );
              case "photo":
                return (
                  <PhotoCustomizerCard
                    key={card.id}
                    scope={card.scope}
                    hasPhoto={hasPhoto}
                    photo={customize.photo}
                    defaultSize={defaultPhotoSize}
                    onPatchPhoto={onPatchPhoto}
                  />
                );
              case "links":
                return (
                  <LinksCustomizerCard
                    key={card.id}
                    scope={card.scope}
                    links={customize.links}
                    onPatchLinks={onPatchLinks}
                  />
                );
              case "section-options":
                if (target === "personal") return null;
                return (
                  <SectionOptionsCard
                    key={card.id}
                    section={{
                      id: target.id,
                      type: target.type,
                      title: target.title || "Section",
                      options: target.options,
                    }}
                    legacySkillsFormat={customize.sections.skillsFormat}
                    scope={card.scope}
                    onPatchSectionOptions={onPatchSectionOptions}
                  />
                );
              case "entry-layout":
                return (
                  <EntryLayoutCard
                    key={card.id}
                    scope={card.scope}
                    entries={normalizeEntryLayoutConfig(customize.entries)}
                    hasNarrowColumn={hasNarrowResumeColumn(
                      normalizeLayoutConfig(customize.layout),
                    )}
                    onPatchEntries={onPatchEntries}
                    onSyncBulletStyle={onPatchBulletStyle}
                    onJumpToColumnWidth={() => onOpenCustomizeAnchor("layout")}
                  />
                );
              case "bullet-style":
                return (
                  <BulletStyleCard
                    key={card.id}
                    scope={card.scope}
                    bulletStyle={customize.sections.bulletStyle}
                    onChangeBulletStyle={onPatchBulletStyle}
                  />
                );
              case "date-format":
                return (
                  <DateFormatCard
                    key={card.id}
                    scope={card.scope}
                    selectId={`inline-date-format-${targetKey}`}
                    dateFormat={customize.document.dateFormat}
                    onChangeDateFormat={onPatchDateFormat}
                  />
                );
              case "headings":
                return (
                  <HeadingsCustomizerCard
                    key={card.id}
                    scope={card.scope}
                    headings={customize.headings}
                    onPatchHeadings={onPatchHeadings}
                  />
                );
              default:
                return null;
            }
          })}

          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => onOpenCustomizeAnchor(customizeAnchor)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#BE185D] transition cursor-pointer py-1.5 px-3 rounded-xl hover:bg-white/70"
            >
              <span>Need fonts, colors, or margins? Open Customize</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
