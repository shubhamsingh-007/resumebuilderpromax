import { sanitizeResumePhotoUrl } from "@/lib/resume-photo";
import {
  DEFAULT_COLORS_CONFIG,
  normalizeColorsConfig,
  type ResumeColorsConfig,
} from "@/lib/resume-colors";
import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_LINKS_CONFIG,
  normalizeFooterConfig,
  normalizeLinksConfig,
  type ResumeFooterConfig,
  type ResumeLinksConfig,
} from "@/lib/link-footer-style";
import { normalizeCustomLinks, type CustomContactLink } from "@/lib/contact-links";
import { blankPersonal, johnDoeContent } from "@/lib/resume-starters";
import { createRandomSampleContent } from "@/lib/sample-resumes";
import {
  createUniqueId,
  normalizeLayoutConfig,
  normalizeSectionVisibility,
  type LayoutConfig,
  type ResumeContentSection,
} from "@/lib/resume-content";
import type { SectionOptions } from "@/lib/resume-section-options";
import type { StoredResume } from "@/lib/resume-cloud";
import {
  DEFAULT_COLUMNS_LEFT_LEFT,
  DEFAULT_COLUMNS_RIGHT_LEFT,
  DEFAULT_COLUMNS_SPLIT_WIDTHS,
  DEFAULT_ENTRY_LAYOUT,
  normalizeEntryLayoutConfig,
  type EntryLayoutConfig,
} from "@/lib/entry-layout";

export const PAGE_GAP_PX = 32;
export const MM_TO_PX = 96 / 25.4;

// ============================================================================
// CONSTANTS & DEFAULT DATA
// ============================================================================

export const STORAGE_KEY = "resumeflow_studio_v1";

export const PRESET_COLORS = [
  { name: "Executive Navy", hex: "#1B365D" },
  { name: "Royal Blue", hex: "#1D4ED8" },
  { name: "Indigo", hex: "#4338CA" },
  { name: "Slate", hex: "#1E293B" },
  { name: "Teal", hex: "#0F766E" },
  { name: "Hunter Green", hex: "#2D4A3E" },
  { name: "Burgundy", hex: "#9F1239" },
  { name: "Charcoal", hex: "#27272A" },
];

export const CUSTOMIZE_NAV = [
  { id: "document", label: "Document" },
  { id: "templates", label: "Templates" },
  { id: "layout", label: "Layout" },
  { id: "font-size", label: "Font Size" },
  { id: "spacing", label: "Spacing" },
  { id: "entries", label: "Entries" },
  { id: "headings", label: "Headings" },
  { id: "font", label: "Font" },
  { id: "colors", label: "Colors" },
  { id: "header", label: "Header" },
  { id: "photo", label: "Photo" },
  { id: "links", label: "Links" },
  { id: "footer", label: "Footer" },
  { id: "sections", label: "Sections" },
];

export const DESIGN_TEMPLATES = [
  {
    id: "classic-clear",
    name: "CLASSIC CLEAR",
    categories: ["Popular", "Simple"],
    preview: { variant: "standard", accent: "#1e293b", align: "left", heading: "line", cols: 1 },
    patch: {
      template: "classic-clear",
      templateVariant: "standard",
      sidebarBg: "",
      bannerBg: "",
      sidebarText: "",
      layout: { columns: "one" },
      font: { body: "Merriweather", name: "Merriweather" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 10,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 13 },
      colors: { applyTo: "full", mode: "single", primary: "#1e293b", secondary: "#475569" },
      headings: { style: 0, capitalization: "uppercase", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "inline",
        separator: "bar",
        sameLineTitle: true,
        photoPos: "right",
      },
      photo: { size: 68, shape: "circle", grayscale: false },
    },
  },
  {
    id: "atlantic-blue",
    name: "ATLANTIC BLUE",
    categories: ["Popular", "Modern"],
    preview: {
      variant: "sidebar-dark",
      bg: "#1e3a5f",
      accent: "#1e3a5f",
      photo: "circle",
      heading: "icon-center",
    },
    patch: {
      template: "atlantic-blue",
      templateVariant: "sidebar-dark",
      sidebarBg: "#1e3a5f",
      bannerBg: "",
      sidebarText: "#ffffff",
      layout: { columns: "two", headerPosition: "left", leftWidth: 34 },
      font: { body: "Source Sans 3", name: "Merriweather" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 11,
        titleOffset: 2.5,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#1e3a5f", secondary: "#475569" },
      headings: { style: 0, capitalization: "uppercase", icons: "filled", centered: true },
      entries: {
        structure: "full",
        datePos: "below",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "stacked",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "sidebar",
      },
      photo: { size: 78, shape: "circle", grayscale: false },
    },
  },
  {
    id: "mercury-flow",
    name: "MERCURY FLOW",
    categories: ["Modern"],
    preview: {
      variant: "banner-soft",
      bg: "#f3f4f6",
      accent: "#334155",
      photo: "left-circle",
      heading: "band-center",
      entryCols: true,
    },
    patch: {
      template: "mercury-flow",
      templateVariant: "banner-soft",
      sidebarBg: "",
      bannerBg: "#f3f4f6",
      sidebarText: "#1e293b",
      layout: { columns: "one" },
      font: { body: "Inter", name: "Inter" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 10,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.28, elementGap: 11, marginX: 15, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#334155", secondary: "#64748b" },
      headings: { style: 5, capitalization: "capitalize", icons: "none", centered: true },
      entries: {
        structure: "columns",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: false,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "two-col",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "left",
      },
      photo: { size: 74, shape: "circle", grayscale: false },
    },
  },
  {
    id: "true-blue",
    name: "TRUE BLUE",
    categories: ["Popular", "Simple"],
    preview: { variant: "standard", accent: "#1d4ed8", align: "left", heading: "line", cols: 1 },
    patch: {
      template: "true-blue",
      templateVariant: "standard",
      sidebarBg: "",
      bannerBg: "",
      sidebarText: "",
      layout: { columns: "one" },
      font: { body: "Source Sans 3", name: "Source Sans 3" },
      fontSize: {
        base: 10,
        fullNameOffset: 12,
        titleOffset: 2.5,
        headingOffset: 1,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 14, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#1d4ed8", secondary: "#3b82f6" },
      headings: { style: 0, capitalization: "capitalize", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "inline",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "right",
      },
      photo: { size: 68, shape: "circle", grayscale: false },
    },
  },
  {
    id: "precision-line",
    name: "PRECISION LINE",
    categories: ["Simple"],
    preview: {
      variant: "standard",
      accent: "#0f4c5c",
      align: "center",
      heading: "line",
      cols: 1,
      dense: true,
    },
    patch: {
      template: "precision-line",
      templateVariant: "standard",
      sidebarBg: "",
      bannerBg: "",
      sidebarText: "",
      layout: { columns: "one" },
      font: { body: "Source Sans 3", name: "Source Sans 3" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 11,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.18, elementGap: 8, marginX: 10, marginY: 10 },
      colors: { applyTo: "full", mode: "single", primary: "#0f4c5c", secondary: "#334155" },
      headings: { style: 0, capitalization: "uppercase", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "center",
        arrangement: "inline",
        separator: "bar",
        sameLineTitle: false,
        photoPos: "right",
      },
      photo: { size: 64, shape: "circle", grayscale: false },
    },
  },
  {
    id: "hunter-green",
    name: "HUNTER GREEN",
    categories: ["Creative"],
    preview: {
      variant: "sidebar-dark",
      bg: "#2d4a3e",
      accent: "#2d4a3e",
      photo: "none",
      heading: "line",
    },
    patch: {
      template: "hunter-green",
      templateVariant: "sidebar-dark",
      sidebarBg: "#2d4a3e",
      bannerBg: "",
      sidebarText: "#ffffff",
      layout: { columns: "two", headerPosition: "left", leftWidth: 34 },
      font: { body: "Merriweather", name: "Merriweather" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 10,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#2d4a3e", secondary: "#4b5563" },
      headings: { style: 0, capitalization: "capitalize", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "below",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "stacked",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "sidebar",
      },
      photo: { size: 72, shape: "circle", grayscale: false },
    },
  },
  {
    id: "cobalt-edge",
    name: "COBALT EDGE",
    categories: ["Modern"],
    preview: {
      variant: "banner-dark",
      bg: "#0f3d6e",
      accent: "#0f3d6e",
      photo: "right-circle",
      heading: "line",
    },
    patch: {
      template: "cobalt-edge",
      templateVariant: "banner-dark",
      sidebarBg: "",
      bannerBg: "#0f3d6e",
      sidebarText: "#ffffff",
      layout: { columns: "one" },
      font: { body: "Source Sans 3", name: "Merriweather" },
      fontSize: {
        base: 10,
        fullNameOffset: 12,
        titleOffset: 3,
        headingOffset: 1,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 12 },
      colors: { applyTo: "header", mode: "single", primary: "#0f3d6e", secondary: "#475569" },
      headings: { style: 0, capitalization: "capitalize", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "inline",
        separator: "icon",
        sameLineTitle: true,
        photoPos: "right",
      },
      photo: { size: 74, shape: "circle", grayscale: false },
    },
  },
  {
    id: "slate-focus",
    name: "SLATE FOCUS",
    categories: ["Creative"],
    preview: {
      variant: "sidebar-dark",
      bg: "#27272a",
      accent: "#27272a",
      photo: "square",
      heading: "line",
    },
    patch: {
      template: "slate-focus",
      templateVariant: "sidebar-dark",
      sidebarBg: "#27272a",
      bannerBg: "",
      sidebarText: "#ffffff",
      layout: { columns: "two", headerPosition: "left", leftWidth: 34 },
      font: { body: "Inter", name: "Inter" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 10,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#27272a", secondary: "#52525b" },
      headings: { style: 0, capitalization: "capitalize", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "below",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "stacked",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "sidebar",
      },
      photo: { size: 84, shape: "rounded", grayscale: false },
    },
  },
  {
    id: "condensed-rule",
    name: "CONDENSED RULE",
    categories: ["Simple"],
    preview: {
      variant: "standard",
      accent: "#111827",
      align: "left",
      heading: "line",
      cols: 1,
      dense: true,
    },
    patch: {
      template: "condensed-rule",
      templateVariant: "standard",
      sidebarBg: "",
      bannerBg: "",
      sidebarText: "",
      layout: { columns: "one" },
      font: { body: "Source Sans 3", name: "Source Sans 3" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 10,
        titleOffset: 3,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.15, elementGap: 8, marginX: 10, marginY: 10 },
      colors: { applyTo: "full", mode: "single", primary: "#111827", secondary: "#374151" },
      headings: { style: 0, capitalization: "uppercase", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "inline",
        separator: "bar",
        sameLineTitle: true,
        photoPos: "right",
      },
      photo: { size: 64, shape: "circle", grayscale: false },
    },
  },
  {
    id: "classic-portrait",
    name: "CLASSIC PORTRAIT",
    categories: ["Popular"],
    preview: {
      variant: "standard",
      accent: "#111827",
      align: "center",
      photo: "top-center",
      heading: "line",
      cols: 1,
    },
    patch: {
      template: "classic-portrait",
      templateVariant: "standard",
      sidebarBg: "",
      bannerBg: "",
      sidebarText: "",
      layout: { columns: "one" },
      font: { body: "Merriweather", name: "Merriweather" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 11,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#111827", secondary: "#4b5563" },
      headings: { style: 0, capitalization: "uppercase", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "center",
        arrangement: "inline",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "top",
      },
      photo: { size: 74, shape: "circle", grayscale: false },
    },
  },
  {
    id: "sage-green",
    name: "SAGE GREEN",
    categories: ["Creative"],
    preview: {
      variant: "sidebar-light",
      bg: "#d1dfd4",
      accent: "#2f5241",
      photo: "none",
      heading: "line",
    },
    patch: {
      template: "sage-green",
      templateVariant: "sidebar-light",
      sidebarBg: "#d1dfd4",
      bannerBg: "",
      sidebarText: "#1f2937",
      layout: { columns: "two", headerPosition: "left", leftWidth: 34 },
      font: { body: "Merriweather", name: "Merriweather" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 10,
        titleOffset: 2,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: "full", mode: "single", primary: "#2f5241", secondary: "#4b5563" },
      headings: { style: 0, capitalization: "capitalize", icons: "none", centered: false },
      entries: {
        structure: "full",
        datePos: "below",
        headerSplit: "auto",
        italicCompany: true,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "stacked",
        separator: "icon",
        sameLineTitle: false,
        photoPos: "sidebar",
      },
      photo: { size: 72, shape: "circle", grayscale: false },
    },
  },
  {
    id: "atlantic-standard",
    name: "ATLANTIC STANDARD",
    categories: ["Modern"],
    preview: {
      variant: "banner-dark",
      bg: "#1e293b",
      accent: "#1e293b",
      photo: "none",
      heading: "band-center",
      entryCols: true,
    },
    patch: {
      template: "atlantic-standard",
      templateVariant: "banner-dark",
      sidebarBg: "",
      bannerBg: "#1e293b",
      sidebarText: "#ffffff",
      layout: { columns: "one" },
      font: { body: "Inter", name: "Inter" },
      fontSize: {
        base: 9.5,
        fullNameOffset: 11,
        titleOffset: 3,
        headingOffset: 0.5,
        entryHeaderOffset: 0,
      },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 12 },
      colors: { applyTo: "header", mode: "single", primary: "#1e293b", secondary: "#475569" },
      headings: { style: 5, capitalization: "uppercase", icons: "outline", centered: true },
      entries: {
        structure: "columns",
        datePos: "right",
        headerSplit: "auto",
        italicCompany: false,
        separator: " | ",
      },
      header: {
        alignment: "left",
        arrangement: "inline",
        separator: "icon",
        sameLineTitle: true,
        photoPos: "right",
      },
      photo: { size: 68, shape: "circle", grayscale: false },
    },
  },
];

export type ContactFieldKey = "email" | "phone" | "location" | "linkedin" | "website";

export interface ResumePersonal {
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  linkedinLabel?: string;
  website: string;
  websiteLabel?: string;
  customLinks?: CustomContactLink[];
  photo: string;
  contactOrder: ContactFieldKey[];
  [key: string]: unknown;
}

export interface ResumeSkillGroup {
  id: string;
  group: string;
  items: string;
  visible?: boolean;
}

export interface ResumeEntryItem {
  id: string;
  role: string;
  org: string;
  location: string;
  startDate: string;
  endDate: string;
  present: boolean;
  description: string;
  visible?: boolean;
  title?: string;
  name?: string;
  degree?: string;
  school?: string;
  issuer?: string;
}

export interface ResumeSection extends ResumeContentSection {
  id: string;
  type: string;
  kind?: string;
  title: string;
  visible: boolean;
  column?: string;
  summaryText?: string;
  summaryVisible?: boolean;
  skills?: ResumeSkillGroup[];
  items?: ResumeEntryItem[];
  options?: Partial<SectionOptions>;
}

export interface ResumeCustomize {
  document: {
    language: string;
    dateFormat: string;
    pageFormat: string;
  };
  template: string;
  templateVariant: string;
  sidebarBg: string;
  bannerBg: string;
  sidebarText: string;
  layout: LayoutConfig;
  fontSize: {
    base: number;
    fullNameOffset: number;
    titleOffset: number;
    headingOffset: number;
    entryHeaderOffset: number;
  };
  spacing: {
    lineHeight: number;
    elementGap: number;
    marginX: number;
    marginY: number;
  };
  entries: EntryLayoutConfig;
  headings: {
    style: number;
    capitalization: string;
    icons: string;
    centered: boolean;
  };
  font: {
    body: string;
    name: string;
  };
  colors: ResumeColorsConfig;
  header: {
    alignment: string;
    arrangement: string;
    separator: string;
    iconStyle: string;
    nameStyle: string;
    titleStyle: string;
    sameLineTitle: boolean;
    photoPos: string;
  };
  photo: {
    size: number;
    shape: string;
    grayscale: boolean;
  };
  links: ResumeLinksConfig;
  footer: ResumeFooterConfig;
  sections: {
    skillsFormat: string;
    bulletStyle: string;
  };
  [key: string]: unknown;
}

export interface ResumeData {
  id: string;
  name: string;
  started?: boolean;
  updatedAt: string;
  personal: ResumePersonal;
  sections: ResumeSection[];
  customize: ResumeCustomize;
  [key: string]: unknown;
}

export type DesignTemplate = (typeof DESIGN_TEMPLATES)[number];
export type TemplatePatch = DesignTemplate["patch"];
export type ByokTestStatus = { type: "success" | "error"; message: string };
export type LastImportedSource = {
  resumeId: string | null;
  fileName: string;
  text: string;
  usedAi: boolean;
};
export type JdMatchResult = {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  recommendations: string[];
};
export type SummaryVariation = { style: string; text: string };
export type AuditResult = { grade: string; verdict: string; strengths: string[]; fixes: string[] };
export type ConfirmState = {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
};
export type FontPreviewState = { body?: string; name?: string };
export type ExperienceEntryOption = {
  key: string;
  secId: string;
  itemId: string;
  label: string;
  description: string;
  role: string;
  org: string;
};

export const DEFAULT_CUSTOMIZE: ResumeCustomize = {
  document: {
    language: "English (UK)",
    dateFormat: "MMM YYYY",
    pageFormat: "A4",
  },
  template: "classic-clear",
  templateVariant: "standard",
  sidebarBg: "",
  bannerBg: "",
  sidebarText: "",
  layout: {
    columns: "one",
    headerPosition: "top",
    leftWidth: 50,
  },
  fontSize: {
    base: 10,
    fullNameOffset: 14,
    titleOffset: 6.5,
    headingOffset: 1,
    entryHeaderOffset: 0,
  },
  spacing: {
    lineHeight: 1.25,
    elementGap: 10,
    marginX: 14,
    marginY: 12,
  },
  entries: { ...DEFAULT_ENTRY_LAYOUT },
  headings: {
    style: 0,
    capitalization: "uppercase",
    icons: "none",
    centered: false,
  },
  font: {
    body: "Source Sans 3",
    name: "same",
  },
  colors: {
    ...DEFAULT_COLORS_CONFIG,
    bodyPalette: { ...DEFAULT_COLORS_CONFIG.bodyPalette },
    headerPalette: { ...DEFAULT_COLORS_CONFIG.headerPalette },
    borderSides: { ...DEFAULT_COLORS_CONFIG.borderSides },
    applyAccent: { ...DEFAULT_COLORS_CONFIG.applyAccent },
  },
  header: {
    alignment: "left",
    arrangement: "inline",
    separator: "bar",
    iconStyle: "plain",
    nameStyle: "bold",
    titleStyle: "italic",
    sameLineTitle: true,
    photoPos: "right",
  },
  photo: {
    size: 72,
    shape: "circle",
    grayscale: false,
  },
  links: {
    ...DEFAULT_LINKS_CONFIG,
    headerApply: { ...DEFAULT_LINKS_CONFIG.headerApply },
  },
  footer: { ...DEFAULT_FOOTER_CONFIG },
  sections: {
    skillsFormat: "inline",
    bulletStyle: "•",
  },
};

export function createSampleResume(
  id = "resume-sample",
  name = "Sample Resume",
  excludeFullName = "",
): ResumeData {
  const sample = createRandomSampleContent(excludeFullName);
  return {
    id,
    name,
    started: true,
    updatedAt: new Date().toISOString(),
    personal: sample.personal as unknown as ResumePersonal,
    sections: sample.sections as unknown as ResumeSection[],
    customize: JSON.parse(JSON.stringify(DEFAULT_CUSTOMIZE)) as ResumeCustomize,
  };
}

export function applyTemplatePatch(
  customize: ResumeCustomize,
  patch: Partial<TemplatePatch> & Record<string, unknown>,
): ResumeCustomize {
  const merged: ResumeCustomize = { ...customize, ...(patch as Partial<ResumeCustomize>) };
  for (const key of [
    "layout",
    "font",
    "fontSize",
    "spacing",
    "colors",
    "headings",
    "entries",
    "header",
    "photo",
  ] as const) {
    const patchSection = patch[key];
    merged[key] = {
      ...(customize[key] as Record<string, unknown>),
      ...(patchSection && typeof patchSection === "object"
        ? (patchSection as Record<string, unknown>)
        : {}),
    } as never;
  }
  return merged;
}

// A resume with only the title block. `started` is false for the placeholder a
// first-time visitor holds until they choose a template or import a file.
export function createBlankResume(
  id = "resume-new",
  name = "Resume 1",
  started = false,
  template: DesignTemplate | null = null,
): ResumeData {
  const customize = JSON.parse(JSON.stringify(DEFAULT_CUSTOMIZE)) as ResumeCustomize;
  return {
    id,
    name,
    updatedAt: new Date().toISOString(),
    ...(started ? { started: true } : {}),
    personal: blankPersonal() as unknown as ResumePersonal,
    sections: [],
    customize: template ? applyTemplatePatch(customize, template.patch) : customize,
  };
}

// Each template drawn with the made-up sample person, for the start screen.
export const templateSampleCache = new Map<string, ResumeData>();
export function templateSample(template: DesignTemplate): ResumeData {
  const cached = templateSampleCache.get(template.id);
  if (cached) return cached;
  const created: ResumeData = {
    ...createBlankResume(`sample-${template.id}`, template.name, true, template),
    ...(johnDoeContent() as unknown as Pick<ResumeData, "personal" | "sections">),
  };
  templateSampleCache.set(template.id, created);
  return created;
}

// ============================================================================
// SAFE STORAGE MIGRATION & HELPER FUNCTIONS
// ============================================================================

export function deepMergeResume(
  raw: Partial<ResumeData> | StoredResume | null | undefined,
): ResumeData {
  const rawObj = (raw ?? {}) as Partial<ResumeData>;
  const base = createSampleResume(
    rawObj.id || createUniqueId("resume"),
    rawObj.name || "Untitled Resume",
  );
  const rc = (rawObj.customize || {}) as Partial<ResumeCustomize>;
  return {
    ...base,
    ...rawObj,
    personal: {
      ...base.personal,
      ...(rawObj.personal || {}),
      linkedinLabel:
        typeof rawObj.personal?.linkedinLabel === "string" ? rawObj.personal.linkedinLabel : "",
      websiteLabel:
        typeof rawObj.personal?.websiteLabel === "string" ? rawObj.personal.websiteLabel : "",
      customLinks: normalizeCustomLinks(rawObj.personal?.customLinks),
      photo: sanitizeResumePhotoUrl(rawObj.personal?.photo),
      contactOrder: Array.isArray(rawObj.personal?.contactOrder)
        ? rawObj.personal.contactOrder
        : base.personal.contactOrder,
    },
    sections: (Array.isArray(rawObj.sections) ? rawObj.sections : base.sections).map(
      normalizeSectionVisibility,
    ),
    customize: {
      ...DEFAULT_CUSTOMIZE,
      ...rc,
      document: { ...DEFAULT_CUSTOMIZE.document, ...(rc.document || {}) },
      layout: normalizeLayoutConfig({ ...DEFAULT_CUSTOMIZE.layout, ...(rc.layout || {}) }),
      fontSize: { ...DEFAULT_CUSTOMIZE.fontSize, ...(rc.fontSize || {}) },
      spacing: { ...DEFAULT_CUSTOMIZE.spacing, ...(rc.spacing || {}) },
      entries: normalizeEntryLayoutConfig(rc.entries),
      headings: { ...DEFAULT_CUSTOMIZE.headings, ...(rc.headings || {}) },
      font: { ...DEFAULT_CUSTOMIZE.font, ...(rc.font || {}) },
      colors: normalizeColorsConfig(rc.colors),
      header: { ...DEFAULT_CUSTOMIZE.header, ...(rc.header || {}) },
      photo: { ...DEFAULT_CUSTOMIZE.photo, ...(rc.photo || {}) },
      links: normalizeLinksConfig(rc.links),
      footer: normalizeFooterConfig(rc.footer),
      sections: { ...DEFAULT_CUSTOMIZE.sections, ...(rc.sections || {}) },
    },
  };
}
