export type ListFormat = "grid" | "rows" | "compact" | "bubble" | "level";
export type TitleOrder = "title-first" | "org-first";

export interface SectionOptions {
  format?: ListFormat;
  columns?: number;
  order?: TitleOrder;
  groupPromotions?: boolean;
  inHeader?: boolean;
  showHeading?: boolean;
}

export interface OptionSection {
  type: string;
  options?: SectionOptions;
}

export interface SectionControls {
  summary: boolean;
  formats: ListFormat[];
  order: { label: string; titleFirst: string; orgFirst: string } | null;
  promotions: boolean;
}

export const FORMAT_LABELS: Record<ListFormat, string> = {
  grid: "Grid",
  rows: "Rows",
  compact: "Compact",
  bubble: "Bubble",
  level: "Level",
};

const ENTRY_LIST_TYPES = ["certifications", "courses", "awards"];

/** Which customisations a section of this type offers. */
export function sectionControls(type: string): SectionControls {
  const none: SectionControls = { summary: false, formats: [], order: null, promotions: false };
  if (type === "summary") return { ...none, summary: true };
  if (type === "skills")
    return { ...none, formats: ["grid", "rows", "compact", "bubble", "level"] };
  if (type === "experience" || type === "internship") {
    return {
      ...none,
      order: {
        label: "Title/Subtitle Order",
        titleFirst: "Job Title – Employer",
        orgFirst: "Employer – Job Title",
      },
      promotions: true,
    };
  }
  if (type === "education") {
    return {
      ...none,
      order: {
        label: "Title & Subtitle Order",
        titleFirst: "Degree, School",
        orgFirst: "School, Degree",
      },
    };
  }
  if (ENTRY_LIST_TYPES.includes(type))
    return { ...none, formats: ["grid", "rows", "compact", "bubble"] };
  return none;
}

export function hasSectionControls(type: string): boolean {
  const controls = sectionControls(type);
  return controls.summary || controls.formats.length > 0 || controls.order !== null;
}

const LEGACY_SKILL_FORMATS: Record<string, ListFormat> = {
  inline: "rows",
  pills: "bubble",
  grid: "grid",
};

/** A section's settings with defaults filled in; older resumes keep their resume-wide skills display. */
export function resolveSectionOptions(
  section: OptionSection,
  legacySkillsFormat = "inline",
): Required<SectionOptions> {
  const own = section.options ?? {};
  const allowed = sectionControls(section.type).formats;
  const fallback: ListFormat =
    section.type === "skills" ? (LEGACY_SKILL_FORMATS[legacySkillsFormat] ?? "rows") : "rows";
  const format = own.format && allowed.includes(own.format) ? own.format : fallback;
  const columns = Math.min(4, Math.max(1, Math.round(own.columns ?? 2)));
  return {
    format,
    columns,
    order: own.order === "org-first" ? "org-first" : "title-first",
    groupPromotions: own.groupPromotions === true,
    inHeader: own.inHeader === true,
    showHeading: own.showHeading !== false,
  };
}

export interface EmployerGroup<T> {
  org: string;
  items: T[];
}

/** Puts roles that follow each other at the same employer into one group. */
export function groupByEmployer<T extends { org?: string }>(items: T[]): EmployerGroup<T>[] {
  const groups: EmployerGroup<T>[] = [];
  for (const item of items) {
    const org = (item.org ?? "").trim();
    const last = groups[groups.length - 1];
    if (last && org !== "" && last.org.toLowerCase() === org.toLowerCase()) last.items.push(item);
    else groups.push({ org, items: [item] });
  }
  return groups;
}

/** Splits "English (Native)" or "Python - Advanced" into a name and a level. */
export function splitSkillLevel(text: string): { name: string; level: string } {
  const value = text.trim();
  const bracket = /^(.+?)\s*\(([^()]+)\)$/.exec(value);
  if (bracket?.[1] && bracket[2]) return { name: bracket[1].trim(), level: bracket[2].trim() };
  const dash = /^(.+?)\s+[-–—:]\s+(.+)$/.exec(value);
  if (dash?.[1] && dash[2]) return { name: dash[1].trim(), level: dash[2].trim() };
  return { name: value, level: "" };
}
