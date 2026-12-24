import {
  hasSectionControls,
  type SectionOptions,
} from "@/lib/resume-section-options";

export type SectionFormat = NonNullable<SectionOptions["format"]>;

export type CustomizationCardId =
  | "header"
  | "name"
  | "professional-title"
  | "photo"
  | "links"
  | "section-options"
  | "entry-layout"
  | "bullet-style"
  | "date-format"
  | "headings";

export type CustomizationScope = "section" | "entries" | "all-sections" | "all-links";

export interface CustomizationCardSpec {
  id: CustomizationCardId;
  scope: CustomizationScope;
}

export interface SectionCustomizationTargetSection {
  id: string;
  type: string;
  kind?: string | undefined;
  title?: string | undefined;
  options?: SectionOptions | undefined;
}

export type SectionCustomizationTarget = "personal" | SectionCustomizationTargetSection;

export const SCOPE_META: Record<
  CustomizationScope,
  { label: string; title: string; tone: "section" | "global" }
> = {
  section: {
    label: "This section",
    title: "Applies only to this section.",
    tone: "section",
  },
  entries: {
    label: "All entries",
    title: "Shared layout setting across entry-based sections in your resume.",
    tone: "global",
  },
  "all-sections": {
    label: "All sections",
    title: "Shared styling setting across all sections in your resume.",
    tone: "global",
  },
  "all-links": {
    label: "All links",
    title: "Applies to contact and hyperlink formatting across your resume.",
    tone: "global",
  },
};

function isDeclarationSection(sec: SectionCustomizationTargetSection): boolean {
  const key = (sec.kind || sec.type || "").toLowerCase();
  if (key === "declaration") return true;
  return (sec.title || "").toLowerCase().includes("declaration");
}

/**
 * Declarative registry mapping any open Content editor section (Personal Details or any
 * ResumeSection) to the ordered list of applicable inline customization cards and their scope.
 */
export function getSectionCustomizationCards(
  target: SectionCustomizationTarget,
  resolvedFormat?: SectionFormat,
): CustomizationCardSpec[] {
  if (target === "personal") {
    return [
      { id: "header", scope: "section" },
      { id: "name", scope: "section" },
      { id: "professional-title", scope: "section" },
      { id: "photo", scope: "section" },
      { id: "links", scope: "all-links" },
    ];
  }

  const type = (target.type || "").toLowerCase();

  if (type === "summary") {
    return [
      { id: "section-options", scope: "section" },
      { id: "headings", scope: "all-sections" },
    ];
  }

  if (type === "experience" || type === "internship") {
    return [
      { id: "section-options", scope: "section" },
      { id: "entry-layout", scope: "entries" },
      { id: "bullet-style", scope: "all-sections" },
      { id: "date-format", scope: "all-sections" },
      { id: "headings", scope: "all-sections" },
    ];
  }

  if (type === "education") {
    return [
      { id: "section-options", scope: "section" },
      { id: "entry-layout", scope: "entries" },
      { id: "date-format", scope: "all-sections" },
      { id: "headings", scope: "all-sections" },
    ];
  }

  if (type === "skills") {
    return [
      { id: "section-options", scope: "section" },
      { id: "headings", scope: "all-sections" },
    ];
  }

  if (type === "certifications" || type === "courses" || type === "awards") {
    const cards: CustomizationCardSpec[] = [{ id: "section-options", scope: "section" }];
    if (!resolvedFormat || resolvedFormat === "rows") {
      cards.push({ id: "entry-layout", scope: "entries" });
    }
    cards.push(
      { id: "date-format", scope: "all-sections" },
      { id: "headings", scope: "all-sections" },
    );
    return cards;
  }

  if (isDeclarationSection(target)) {
    return [
      { id: "date-format", scope: "all-sections" },
      { id: "headings", scope: "all-sections" },
    ];
  }

  // Projects, Organisations, Publications, References, Custom, or any future entry section
  const cards: CustomizationCardSpec[] = [];
  if (hasSectionControls(type)) {
    cards.push({ id: "section-options", scope: "section" });
  }
  cards.push(
    { id: "entry-layout", scope: "entries" },
    { id: "bullet-style", scope: "all-sections" },
    { id: "date-format", scope: "all-sections" },
    { id: "headings", scope: "all-sections" },
  );
  return cards;
}

/**
 * Returns the best matching Customize tab anchor ID for the "Open full Customize tab" footer link.
 */
export function getCustomizeNavAnchor(target: SectionCustomizationTarget): string {
  if (target === "personal") return "header";
  if (hasSectionControls(target.type)) return "sections";
  if (isDeclarationSection(target)) return "headings";
  return "entries";
}
