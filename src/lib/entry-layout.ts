import type { LayoutConfig } from "@/lib/resume-content";

export type EntryStructure = "full" | "columns";
export type FullDatePosition = "right" | "below";
export type ColumnsDatePosition = "right" | "left" | "split";
export type HeaderSplitMode = "auto" | "manual";
export type SubtitlePlacement = "same-line" | "below";
export type LocationPlacement = "same-line" | "below";
export type EntryTextStyle = "regular" | "bold" | "italic" | "bold-italic";
export type EntryListStyle = "bullet" | "hyphen";
export type DateLocationOrder = "date-location" | "location-date";

export interface SplitColumnWidths {
  left: number;
  middle: number;
  right: number;
}

export interface EntryLayoutConfig {
  structure: EntryStructure;
  /** Used when structure === 'full' */
  datePos: FullDatePosition;
  /** Used when structure === 'columns' */
  columnsDatePos: ColumnsDatePosition;
  /** Full Width + Right: Auto vs Manual header split */
  headerSplit: HeaderSplitMode;
  /** Percentage width of Title & Subtitle in Manual header split (Date & Location = 100 - headerSplitLeft) */
  headerSplitLeft: number;
  /** Subtitle placement: same line with comma, or stacked below title */
  subtitlePlacement: SubtitlePlacement;
  /** Full Width + Right + Manual: Location same line as Date, or stacked below Date */
  locationPlacement: LocationPlacement;
  /** Columns structure: Auto vs Manual column widths */
  columnWidthMode: HeaderSplitMode;
  /** Columns + Right: Left (content) column % (Right date/loc = 100 - columnsRightLeft) */
  columnsRightLeft: number;
  /** Columns + Left: Left (date/loc) column % (Right content = 100 - columnsLeftLeft) */
  columnsLeftLeft: number;
  /** Columns + Split: 3-column % widths summing to 100 */
  columnsSplitWidths: SplitColumnWidths;
  /** Typography styles */
  subtitleStyle: EntryTextStyle;
  dateStyle: EntryTextStyle;
  locationStyle: EntryTextStyle;
  /** Legacy alias kept in sync for backward compatibility */
  italicCompany: boolean;
  /** Indents entry description body (all entry sections except Summary) */
  indentBody: boolean;
  /** Bullet glyph style across the resume */
  listStyle: EntryListStyle;
  /** Order of Date & Location metadata */
  dateLocationOrder: DateLocationOrder;
  /** Inline separator between Date & Location when on the same line */
  separator: string;
}

export const NARROW_COLUMN_THRESHOLD = 60;

export const DEFAULT_HEADER_SPLIT_LEFT = 54;
export const MIN_HEADER_SPLIT_LEFT = 25;
export const MAX_HEADER_SPLIT_LEFT = 75;

export const DEFAULT_COLUMNS_RIGHT_LEFT = 78;
export const MIN_COLUMNS_RIGHT_LEFT = 50;
export const MAX_COLUMNS_RIGHT_LEFT = 88;

export const DEFAULT_COLUMNS_LEFT_LEFT = 22;
export const MIN_COLUMNS_LEFT_LEFT = 12;
export const MAX_COLUMNS_LEFT_LEFT = 50;

export const DEFAULT_COLUMNS_SPLIT_WIDTHS: SplitColumnWidths = {
  left: 18,
  middle: 64,
  right: 18,
};
export const MIN_SPLIT_SIDE = 10;
export const MAX_SPLIT_SIDE = 35;
export const MIN_SPLIT_MIDDLE = 40;
export const MAX_SPLIT_MIDDLE = 80;

export const DEFAULT_ENTRY_LAYOUT: EntryLayoutConfig = {
  structure: "full",
  datePos: "right",
  columnsDatePos: "right",
  headerSplit: "auto",
  headerSplitLeft: DEFAULT_HEADER_SPLIT_LEFT,
  subtitlePlacement: "same-line",
  locationPlacement: "same-line",
  columnWidthMode: "auto",
  columnsRightLeft: DEFAULT_COLUMNS_RIGHT_LEFT,
  columnsLeftLeft: DEFAULT_COLUMNS_LEFT_LEFT,
  columnsSplitWidths: { ...DEFAULT_COLUMNS_SPLIT_WIDTHS },
  subtitleStyle: "italic",
  dateStyle: "regular",
  locationStyle: "regular",
  italicCompany: true,
  indentBody: false,
  listStyle: "bullet",
  dateLocationOrder: "date-location",
  separator: " | ",
};

const VALID_TEXT_STYLES = new Set<EntryTextStyle>(["regular", "bold", "italic", "bold-italic"]);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function normalizeSplitWidths(raw?: Partial<SplitColumnWidths>): SplitColumnWidths {
  if (
    !raw ||
    typeof raw.left !== "number" ||
    typeof raw.middle !== "number" ||
    typeof raw.right !== "number"
  ) {
    return { ...DEFAULT_COLUMNS_SPLIT_WIDTHS };
  }
  const left = clamp(raw.left, MIN_SPLIT_SIDE, MAX_SPLIT_SIDE);
  const right = clamp(raw.right, MIN_SPLIT_SIDE, MAX_SPLIT_SIDE);
  const middle = 100 - left - right;
  if (middle < MIN_SPLIT_MIDDLE || middle > MAX_SPLIT_MIDDLE) {
    return { ...DEFAULT_COLUMNS_SPLIT_WIDTHS };
  }
  return { left, middle, right };
}

export function normalizeEntryLayoutConfig(
  raw?: Partial<EntryLayoutConfig> | null,
): EntryLayoutConfig {
  const r = raw || {};
  const subtitleStyle: EntryTextStyle =
    r.subtitleStyle && VALID_TEXT_STYLES.has(r.subtitleStyle)
      ? r.subtitleStyle
      : r.italicCompany === false
        ? "regular"
        : DEFAULT_ENTRY_LAYOUT.subtitleStyle;

  const dateStyle: EntryTextStyle =
    r.dateStyle && VALID_TEXT_STYLES.has(r.dateStyle)
      ? r.dateStyle
      : DEFAULT_ENTRY_LAYOUT.dateStyle;

  const locationStyle: EntryTextStyle =
    r.locationStyle && VALID_TEXT_STYLES.has(r.locationStyle)
      ? r.locationStyle
      : DEFAULT_ENTRY_LAYOUT.locationStyle;

  return {
    structure: r.structure === "columns" ? "columns" : "full",
    datePos: r.datePos === "below" ? "below" : "right",
    columnsDatePos:
      r.columnsDatePos === "left" || r.columnsDatePos === "split" ? r.columnsDatePos : "right",
    headerSplit: r.headerSplit === "manual" ? "manual" : "auto",
    headerSplitLeft:
      typeof r.headerSplitLeft === "number"
        ? clamp(r.headerSplitLeft, MIN_HEADER_SPLIT_LEFT, MAX_HEADER_SPLIT_LEFT)
        : DEFAULT_HEADER_SPLIT_LEFT,
    subtitlePlacement: r.subtitlePlacement === "below" ? "below" : "same-line",
    locationPlacement: r.locationPlacement === "below" ? "below" : "same-line",
    columnWidthMode: r.columnWidthMode === "manual" ? "manual" : "auto",
    columnsRightLeft:
      typeof r.columnsRightLeft === "number"
        ? clamp(r.columnsRightLeft, MIN_COLUMNS_RIGHT_LEFT, MAX_COLUMNS_RIGHT_LEFT)
        : DEFAULT_COLUMNS_RIGHT_LEFT,
    columnsLeftLeft:
      typeof r.columnsLeftLeft === "number"
        ? clamp(r.columnsLeftLeft, MIN_COLUMNS_LEFT_LEFT, MAX_COLUMNS_LEFT_LEFT)
        : DEFAULT_COLUMNS_LEFT_LEFT,
    columnsSplitWidths: normalizeSplitWidths(r.columnsSplitWidths),
    subtitleStyle,
    dateStyle,
    locationStyle,
    italicCompany: subtitleStyle === "italic" || subtitleStyle === "bold-italic",
    indentBody: Boolean(r.indentBody),
    listStyle: r.listStyle === "hyphen" ? "hyphen" : "bullet",
    dateLocationOrder: r.dateLocationOrder === "location-date" ? "location-date" : "date-location",
    separator: typeof r.separator === "string" && r.separator.length > 0 ? r.separator : " | ",
  };
}

export function adjustTwoWaySplit(
  currentLeft: number,
  delta: number,
  min: number,
  max: number,
): number {
  return clamp(currentLeft + delta, min, max);
}

/**
 * Adjusts 3-column split widths by +1% on the clicked column while keeping sum === 100
 * and respecting min/max bounds.
 * - Left +1% borrows 1% from Middle.
 * - Right +1% borrows 1% from Middle.
 * - Middle +1% borrows 1% from whichever side (Left or Right) is wider (alternating on ties).
 */
export function adjustThreeWaySplit(
  widths: SplitColumnWidths,
  target: "left" | "middle" | "right",
): SplitColumnWidths {
  const { left, middle, right } = widths;
  if (target === "left") {
    if (left >= MAX_SPLIT_SIDE || middle <= MIN_SPLIT_MIDDLE) return widths;
    return { left: left + 1, middle: middle - 1, right };
  }
  if (target === "right") {
    if (right >= MAX_SPLIT_SIDE || middle <= MIN_SPLIT_MIDDLE) return widths;
    return { left, middle: middle - 1, right: right + 1 };
  }
  // target === "middle"
  if (middle >= MAX_SPLIT_MIDDLE) return widths;
  const canTakeLeft = left > MIN_SPLIT_SIDE;
  const canTakeRight = right > MIN_SPLIT_SIDE;
  if (!canTakeLeft && !canTakeRight) return widths;
  if (canTakeLeft && (!canTakeRight || left > right || (left === right && middle % 2 === 1))) {
    return { left: left - 1, middle: middle + 1, right };
  }
  return { left, middle: middle + 1, right: right - 1 };
}

export function hasNarrowResumeColumn(layout: LayoutConfig): boolean {
  if (layout.columns === "one") return false;
  const rightWidth = 100 - layout.leftWidth;
  return layout.leftWidth < NARROW_COLUMN_THRESHOLD || rightWidth < NARROW_COLUMN_THRESHOLD;
}

export function isColumnNarrow(columnWidthPct: number): boolean {
  return columnWidthPct < NARROW_COLUMN_THRESHOLD;
}

export function entryTextStyleClasses(style: EntryTextStyle): string {
  switch (style) {
    case "bold":
      return "font-bold not-italic";
    case "italic":
      return "font-normal italic";
    case "bold-italic":
      return "font-bold italic";
    case "regular":
    default:
      return "font-normal not-italic";
  }
}

export function entryTextStyleInline(style: EntryTextStyle): {
  fontWeight: number;
  fontStyle: "normal" | "italic";
} {
  switch (style) {
    case "bold":
      return { fontWeight: 700, fontStyle: "normal" };
    case "italic":
      return { fontWeight: 400, fontStyle: "italic" };
    case "bold-italic":
      return { fontWeight: 700, fontStyle: "italic" };
    case "regular":
    default:
      return { fontWeight: 400, fontStyle: "normal" };
  }
}

export function entryListGlyph(listStyle: EntryListStyle, fallbackGlyph = "•"): string {
  if (listStyle === "hyphen") return "–";
  return fallbackGlyph || "•";
}
