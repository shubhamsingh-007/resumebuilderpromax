export interface SectionHeadingStyleDef {
  id: number;
  name: string;
  description: string;
}

/**
 * Indices 0–7 preserve the original 8 styles for 100% backwards compatibility
 * with saved resumes, templates, and Job Tracker snapshots.
 * Indices 8–11 append 4 new styles.
 */
export const SECTION_HEADING_STYLES: SectionHeadingStyleDef[] = [
  { id: 0, name: "Line", description: "Full-width bottom underline" },
  { id: 1, name: "Short", description: "Short accent bar beneath title" },
  { id: 2, name: "Accent", description: "Accent-colored title with subtle divider" },
  { id: 3, name: "Top & Bottom", description: "Top and bottom accent borders" },
  { id: 4, name: "Left Bar", description: "Bold left accent bar" },
  { id: 5, name: "Band", description: "Full-width soft neutral band" },
  { id: 6, name: "Plain", description: "Clean accent-colored title" },
  { id: 7, name: "Dotted", description: "Dotted bottom rule" },
  { id: 8, name: "Side Lines", description: "Centered title flanked by horizontal rules" },
  { id: 9, name: "Tinted Band", description: "Soft primary-tinted full-width band" },
  { id: 10, name: "Solid Banner", description: "Solid accent bar with inverted white text" },
  { id: 11, name: "Wavy", description: "Wavy decorative underline" },
];

export function normalizeHeadingStyle(raw: unknown): number {
  const n = typeof raw === "number" ? Math.trunc(raw) : Number(raw);
  if (!Number.isFinite(n) || n < 0 || n >= SECTION_HEADING_STYLES.length) {
    return 0;
  }
  return n;
}
