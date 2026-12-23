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
// Section order, columns, header position, and page breaks (Customize → Layout)
// ---------------------------------------------------------------------------

export type ColumnMode = "one" | "two" | "mix";
export type HeaderPosition = "top" | "left" | "right";
export type SectionColumn = "left" | "right" | "full";

export interface LayoutConfig {
  columns: ColumnMode;
  headerPosition: HeaderPosition;
  leftWidth: number;
}

export const DEFAULT_LEFT_WIDTH = 50;
export const MIN_LEFT_WIDTH = 25;
export const MAX_LEFT_WIDTH = 75;

export function clampLeftWidth(value: unknown, fallback = DEFAULT_LEFT_WIDTH): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(MAX_LEFT_WIDTH, Math.max(MIN_LEFT_WIDTH, Math.round(num)));
}

export function normalizeLayoutConfig(raw?: Partial<LayoutConfig> | null): LayoutConfig {
  const columns: ColumnMode =
    raw?.columns === "two" || raw?.columns === "mix" || raw?.columns === "one"
      ? raw.columns
      : "one";
  const headerPosition: HeaderPosition =
    raw?.headerPosition === "left" ||
    raw?.headerPosition === "right" ||
    raw?.headerPosition === "top"
      ? raw.headerPosition
      : "top";
  const leftWidth = clampLeftWidth(raw?.leftWidth, DEFAULT_LEFT_WIDTH);
  return { columns, headerPosition, leftWidth };
}

/**
 * Resolves a section's stored `column` (including legacy `'main' | 'sidebar'` values)
 * into a canonical `'left' | 'right' | 'full'` slot for the active column mode.
 */
export function resolveSectionColumn(column: string | undefined, mode: ColumnMode): SectionColumn {
  if (mode === "one") return "full";
  if (mode === "two") {
    if (column === "left" || column === "sidebar") return "left";
    return "right";
  }
  // mode === "mix"
  if (column === "left" || column === "sidebar") return "left";
  if (column === "right") return "right";
  return "full";
}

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

export const PAGE_BREAK_PREFIX = "page-break:";

export function isPageBreakRowId(id: string): boolean {
  return id.startsWith(PAGE_BREAK_PREFIX);
}

/** The rows of the order list: every section, with a page-break row under each section that has one. */
export function sectionLayoutRows(sections: LayoutSection[]): LayoutRow[] {
  return sections.flatMap((section) => {
    const row: LayoutRow = { id: section.id, kind: "section", sectionId: section.id };
    return section.pageBreakAfter
      ? [
          row,
          {
            id: `${PAGE_BREAK_PREFIX}${section.id}`,
            kind: "break" as const,
            sectionId: section.id,
          },
        ]
      : [row];
  });
}

/**
 * Applies a dragged row order. A page break belongs to the section it now sits under;
 * one dropped above every section goes under the first one.
 */
export function applyLayoutRowOrder<T extends LayoutSection>(
  sections: T[],
  orderedIds: string[],
): T[] {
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

/**
 * Applies a two-column dragged order where leftIds and rightIds contain section IDs
 * and optional `page-break:<sectionId>` rows for each column.
 */
export function applyTwoColumnOrder<T extends LayoutSection>(
  sections: T[],
  leftIds: string[],
  rightIds: string[],
): T[] {
  const byId = new Map(sections.map((section) => [section.id, section]));
  const buildColumn = (ids: string[], column: "left" | "right"): T[] => {
    const colOrdered: T[] = [];
    const breakAfter = new Set<string>();
    let leadingBreak = false;
    for (const id of ids) {
      if (id.startsWith(PAGE_BREAK_PREFIX)) {
        const above = colOrdered[colOrdered.length - 1];
        if (above) breakAfter.add(above.id);
        else leadingBreak = true;
        continue;
      }
      const sec = byId.get(id);
      if (!sec) continue;
      byId.delete(id);
      colOrdered.push({ ...sec, column });
    }
    const first = colOrdered[0];
    if (leadingBreak && first) breakAfter.add(first.id);
    return colOrdered.map((sec) => ({ ...sec, pageBreakAfter: breakAfter.has(sec.id) }));
  };

  const leftSections = buildColumn(leftIds, "left");
  const rightSections = buildColumn(rightIds, "right");
  const remaining = [...byId.values()];
  return [...leftSections, ...rightSections, ...remaining];
}

/**
 * Moves a section (or page break) to a target slot in Mix mode, setting its column
 * to `'full' | 'left' | 'right'` and placing it at `insertIndex` within the section list.
 */
export function moveItemToMixSlot<T extends LayoutSection>(
  sections: T[],
  activeId: string,
  targetColumn: SectionColumn,
  insertIndex: number,
): T[] {
  if (activeId.startsWith(PAGE_BREAK_PREFIX)) {
    const sourceSectionId = activeId.slice(PAGE_BREAK_PREFIX.length);
    const cleared = sections.map((s) =>
      s.id === sourceSectionId ? { ...s, pageBreakAfter: false } : s,
    );
    const targetIdx = Math.max(0, Math.min(cleared.length - 1, insertIndex - 1));
    return cleared.map((s, idx) => (idx === targetIdx ? { ...s, pageBreakAfter: true } : s));
  }

  const fromIdx = sections.findIndex((s) => s.id === activeId);
  const existing = fromIdx >= 0 ? sections[fromIdx] : undefined;
  if (!existing) return sections;
  const item: T = { ...existing, column: targetColumn };
  const without = [...sections.slice(0, fromIdx), ...sections.slice(fromIdx + 1)];
  const adjustedIndex = fromIdx < insertIndex ? insertIndex - 1 : insertIndex;
  const clamped = Math.max(0, Math.min(without.length, adjustedIndex));
  without.splice(clamped, 0, item);
  return without;
}

export type MixBand<T extends LayoutSection> =
  { kind: "full"; section: T } | { kind: "pair"; left: T[]; right: T[] };

/**
 * Groups sections in order into full-width and two-column bands for Mix layout rendering.
 */
export function buildMixBands<T extends LayoutSection>(sections: T[]): MixBand<T>[] {
  const bands: MixBand<T>[] = [];
  for (const section of sections) {
    const col = resolveSectionColumn(section.column, "mix");
    if (col === "full") {
      bands.push({ kind: "full", section });
    } else {
      const last = bands[bands.length - 1];
      if (last && last.kind === "pair") {
        if (col === "left") last.left.push(section);
        else last.right.push(section);
      } else {
        bands.push({
          kind: "pair",
          left: col === "left" ? [section] : [],
          right: col === "right" ? [section] : [],
        });
      }
    }
  }
  return bands;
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
 * with `firstSpansColumns`, the first shown section (or any section with `column: "full"` in mix mode)
 * sits above both columns and breaks both.
 */
export function sectionsStartingNewPage<T extends LayoutSection>(
  sections: T[],
  isShown: (section: T) => boolean,
  splitColumns: boolean,
  firstSpansColumns = false,
): string[] {
  const columnOf = (section: T): "left" | "right" | "full" => {
    if (!splitColumns) return "right";
    if (section.column === "full") return "full";
    if (section.column === "sidebar" || section.column === "left") return "left";
    return "right";
  };
  const pending = new Set<string>();
  const started = new Set<string>();
  const result: string[] = [];
  let firstShown = true;
  for (const section of sections) {
    const column = columnOf(section);
    const spansBoth =
      splitColumns && (column === "full" || (firstSpansColumns && firstShown && isShown(section)));
    if (isShown(section)) {
      if (spansBoth) {
        if (
          (pending.has("left") && started.has("left")) ||
          (pending.has("right") && started.has("right"))
        ) {
          result.push(section.id);
        }
        pending.delete("left");
        pending.delete("right");
        started.add("left");
        started.add("right");
      } else {
        if (pending.has(column) && started.has(column)) result.push(section.id);
        pending.delete(column);
        started.add(column);
      }
    }
    if (section.pageBreakAfter) {
      if (spansBoth) {
        pending.add("left");
        pending.add("right");
        started.add("left");
        started.add("right");
      } else {
        pending.add(column);
      }
    }
    if (isShown(section)) firstShown = false;
  }
  return result;
}

let uniqueIdSeq = 0;

/**
 * Generates a collision-free identifier for resumes, sections, entries, and skill groups.
 * Uses `crypto.randomUUID()` when available and falls back to a monotonic counter + timestamp.
 */
export function createUniqueId(prefix = "id"): string {
  uniqueIdSeq += 1;
  const cleanPrefix = prefix ? `${prefix}-` : "";
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${cleanPrefix}${crypto.randomUUID()}`;
  }
  return `${cleanPrefix}${Date.now().toString(36)}-${uniqueIdSeq.toString(36)}`;
}

/**
 * Validates that a parsed JSON backup looks like a ResumeFlow resume object
 * (plain object containing at least one of `personal`, `sections`, or `customize`).
 */
export function isValidResumeJson(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  const hasPersonal =
    typeof obj["personal"] === "object" &&
    obj["personal"] !== null &&
    !Array.isArray(obj["personal"]);
  const hasSections = Array.isArray(obj["sections"]);
  const hasCustomize =
    typeof obj["customize"] === "object" &&
    obj["customize"] !== null &&
    !Array.isArray(obj["customize"]);
  return hasPersonal || hasSections || hasCustomize;
}
