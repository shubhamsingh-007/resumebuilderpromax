export const SUMMARY_SUBHEADING_ID = "summary";

export interface ResumeSubheading {
  id: string;
  visible?: boolean;
}

export interface ResumeContentSection {
  id: string;
  type: string;
  visible: boolean;
  summaryVisible?: boolean;
  items?: ResumeSubheading[];
  skills?: ResumeSubheading[];
}

export function isSubheadingVisible(subheading: ResumeSubheading): boolean {
  return subheading.visible !== false;
}

export function hasVisibleSubheading(section: ResumeContentSection): boolean {
  if (section.type === "summary") return section.summaryVisible !== false;
  const children = section.type === "skills" ? (section.skills ?? []) : (section.items ?? []);
  return children.some(isSubheadingVisible);
}

/** A main heading is visible only while at least one of its subheadings is visible. */
export function isSectionVisible(section: ResumeContentSection): boolean {
  return section.visible && hasVisibleSubheading(section);
}

/** Adds the new visibility fields without changing existing saved or imported content. */
export function normalizeSectionVisibility<T extends ResumeContentSection>(section: T): T {
  return {
    ...section,
    ...(section.type === "summary" ? { summaryVisible: section.summaryVisible ?? true } : {}),
    ...(section.items
      ? { items: section.items.map((item) => ({ ...item, visible: item.visible ?? true })) }
      : {}),
    ...(section.skills
      ? { skills: section.skills.map((group) => ({ ...group, visible: group.visible ?? true })) }
      : {}),
  };
}

export function updateSubheadingVisibility<T extends ResumeContentSection>(
  section: T,
  subheadingId: string,
  visible: boolean,
): T {
  let next = section;
  if (section.type === "summary") {
    if (subheadingId !== SUMMARY_SUBHEADING_ID) return section;
    next = { ...section, summaryVisible: visible };
  } else if (section.type === "skills") {
    next = {
      ...section,
      skills: (section.skills ?? []).map((group) =>
        group.id === subheadingId ? { ...group, visible } : group,
      ),
    };
  } else {
    next = {
      ...section,
      items: (section.items ?? []).map((item) =>
        item.id === subheadingId ? { ...item, visible } : item,
      ),
    };
  }

  // Showing any child restores the parent; hiding the last visible child hides it.
  return { ...next, visible: visible || hasVisibleSubheading(next) };
}

export function reorderSectionSubheadings<T extends ResumeContentSection>(
  section: T,
  activeId: string,
  overId: string,
): T {
  if (section.type === "summary" || activeId === overId) return section;
  const key = section.type === "skills" ? "skills" : "items";
  const children = section[key] ?? [];
  const from = children.findIndex((child) => child.id === activeId);
  const to = children.findIndex((child) => child.id === overId);
  if (from < 0 || to < 0) return section;

  const reordered = [...children];
  const [moved] = reordered.splice(from, 1);
  if (!moved) return section;
  reordered.splice(to, 0, moved);
  return { ...section, [key]: reordered };
}

// ---------------------------------------------------------------------------
// Section order and page breaks (Customize → Layout)
// ---------------------------------------------------------------------------

export interface LayoutSection {
  id: string;
  column?: string;
  /** The section after this one starts on a new page. */
  pageBreakAfter?: boolean;
}

export interface LayoutRow {
  id: string;
  kind: "section" | "break";
  sectionId: string;
}

const PAGE_BREAK_PREFIX = "page-break:";

/** The rows of the order list: every section, with a page-break row under each section that has one. */
export function sectionLayoutRows(sections: LayoutSection[]): LayoutRow[] {
  return sections.flatMap((section) => {
    const row: LayoutRow = { id: section.id, kind: "section", sectionId: section.id };
    return section.pageBreakAfter
      ? [row, { id: `${PAGE_BREAK_PREFIX}${section.id}`, kind: "break" as const, sectionId: section.id }]
      : [row];
  });
}

/**
 * Applies a dragged row order. A page break belongs to the section it now sits under;
 * one dropped above every section goes under the first one.
 */
export function applyLayoutRowOrder<T extends LayoutSection>(sections: T[], orderedIds: string[]): T[] {
  const byId = new Map(sections.map((section) => [section.id, section]));
  const ordered: T[] = [];
  const breakAfter = new Set<string>();
  let leadingBreak = false;
  for (const id of orderedIds) {
    if (id.startsWith(PAGE_BREAK_PREFIX)) {
      const above = ordered[ordered.length - 1];
      if (above) breakAfter.add(above.id);
      else leadingBreak = true;
      continue;
    }
    const section = byId.get(id);
    if (!section) continue;
    byId.delete(id);
    ordered.push(section);
  }
  ordered.push(...byId.values());
  const first = ordered[0];
  if (leadingBreak && first) breakAfter.add(first.id);
  return ordered.map((section) => ({ ...section, pageBreakAfter: breakAfter.has(section.id) }));
}

/** Adds a page break under the lowest section that has none yet. */
export function addPageBreak<T extends LayoutSection>(sections: T[]): T[] {
  let target = -1;
  sections.forEach((section, index) => {
    if (!section.pageBreakAfter) target = index;
  });
  if (target < 0) return sections;
  return sections.map((section, index) =>
    index === target ? { ...section, pageBreakAfter: true } : section,
  );
}

export function removePageBreak<T extends LayoutSection>(sections: T[], sectionId: string): T[] {
  return sections.map((section) =>
    section.id === sectionId ? { ...section, pageBreakAfter: false } : section,
  );
}

/**
 * Ids of the sections that start a new page: the next shown section after a page break.
 * With `splitColumns`, a break only affects sections in the same column as the one it sits under;
 * with `firstSpansColumns`, the first shown section sits above both columns.
 */
export function sectionsStartingNewPage<T extends LayoutSection>(
  sections: T[],
  isShown: (section: T) => boolean,
  splitColumns: boolean,
  firstSpansColumns = false,
): string[] {
  const columnOf = (section: T) =>
    splitColumns && section.column === "sidebar" ? "sidebar" : "main";
  const pending = new Set<string>();
  const started = new Set<string>();
  const result: string[] = [];
  let firstShown = true;
  for (const section of sections) {
    const column = columnOf(section);
    const spansBoth = splitColumns && firstSpansColumns && firstShown && isShown(section);
    if (isShown(section)) {
      if (pending.has(column) && started.has(column)) result.push(section.id);
      pending.delete(column);
      started.add(column);
    }
    if (section.pageBreakAfter) {
      pending.add(column);
      // The mix layout's first section sits above both columns, so its break moves both.
      if (spansBoth) {
        pending.add("main");
        pending.add("sidebar");
        started.add("main");
        started.add("sidebar");
      }
    }
    if (isShown(section)) firstShown = false;
  }
  return result;
}
