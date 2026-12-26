import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { MobileEditorBars } from "@/components/MobileEditorBars";
import { MobilePreviewModal } from "@/components/MobilePreviewModal";
import { DownloadMenu } from "@/components/DownloadMenu";
import {
  buildResumeFileName,
  generateResumeDocxBytes,
  triggerBlobDownload,
} from "@/lib/resume-docx";
import {
  persistResumesToStorage,
  processResumePhoto,
  ResumePhotoError,
  STORAGE_QUOTA_WARNING_MESSAGE,
  sanitizeResumePhotoUrl,
} from "@/lib/resume-photo";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { useIsDesktopLayout, useVirtualKeyboardOpen } from "@/hooks/use-media-query";
import { RichTextField } from "@/components/RichTextField";
import { PillSlider } from "@/components/ui/pill-slider";
import { ColorsCustomizer } from "@/components/ColorsCustomizer";
import {
  DEFAULT_COLORS_CONFIG,
  normalizeColorsConfig,
  resolveResumeColors,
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
import {
  parseInlineMarks,
  textParagraphs,
  runsToMarkdown,
  toSafeContactHref,
  type TextRun,
} from "@/lib/rich-text";
import {
  looksLikeUrl,
  normalizeCustomLinks,
  resolveContactLink,
  type CustomContactLink,
} from "@/lib/contact-links";
import {
  LayoutGrid,
  FileText,
  Sliders,
  Download,
  MoreVertical,
  Plus,
  Trash2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  ChevronDown,
  Check,
  Undo2,
  Redo2,
  Upload,
  RotateCcw,
  Bold,
  Italic,
  List,
  Mail,
  Phone,
  MapPin,
  Linkedin,
  Globe,
  Camera,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Briefcase,
  GraduationCap,
  Award,
  Sparkles,
  FolderKanban,
  User,
  ChevronRight,
  FileDown,
  Wand2,
  Target,
  ClipboardCheck,
  MailPlus,
  KeyRound,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Star,
  Layers,
  Palette,
  Columns,
  ChevronLeft,
  GripVertical,
  ArrowDown,
  ExternalLink,
  Link2,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useModalHistory } from "@/hooks/use-modal-history";
import { useResumeAccount } from "@/hooks/use-resume-account";
import {
  AccountButton,
  AccountDialog,
  AccountSettingsDialog,
  ACCOUNT_STATUS_TEXT,
} from "@/components/ResumeAccount";
import { ConflictDialog, ResumeSyncBadge, SyncStatus } from "@/components/ResumeSync";
import { RESUME_AI_MAX_PROMPT_CHARS } from "@/lib/resume-ai";
import {
  BYOK_FALLBACK_EVENT,
  BYOK_STORAGE_KEY,
  IMPORT_RESUME_AI_SYSTEM_PROMPT,
  callByokAI,
  defaultByokConfig,
  isByokConfigured,
  loadByokConfig,
  saveByokConfig,
  testByokConnection,
  type ByokConfig,
  type ByokFallbackEventDetail,
} from "@/lib/byok-ai";
import { ByokSettingsCard } from "@/components/ByokSettingsCard";
import {
  AiToolsHub,
  AiToolHeaderBar,
  type AiToolId,
  type AiToolBadgeInfo,
} from "@/components/AiToolsHub";
import { usePagedLayout } from "@/lib/resume-pagination";
import { trackEvent, trackEventOncePerSession } from "@/lib/telemetry";
import { AppSidebar } from "@/components/AppSidebar";
import { LandingHero } from "@/components/LandingHero";
import { AddContentDialog, ScaledPage, SectionIcon, StartScreen } from "@/components/ResumeStart";
import {
  blankPersonal,
  buildSection,
  deleteResumeFromList,
  isEmptyResume,
  isUntouchedBlank,
  johnDoeContent,
} from "@/lib/resume-starters";
import { createRandomSampleContent } from "@/lib/sample-resumes";
import {
  IMPORT_ACCEPT,
  ResumeImportError,
  extractResumeText,
  importedToContent,
  type ImportedResume,
} from "@/lib/resume-import";
import { isLocalParseWeak, parseResumeTextLocally } from "@/lib/resume-local-parser";
import {
  isSectionVisible,
  isSubheadingVisible,
  normalizeSectionVisibility,
  reorderSectionSubheadings,
  SUMMARY_SUBHEADING_ID,
  updateSubheadingVisibility,
  addPageBreak,
  buildMixBands,
  clampLeftWidth,
  normalizeLayoutConfig,
  removePageBreak,
  createUniqueId,
  isValidResumeJson,
  resolveSectionColumn,
  sectionsStartingNewPage,
  type LayoutConfig,
  type ResumeContentSection,
} from "@/lib/resume-content";
import {
  FORMAT_LABELS,
  groupByEmployer,
  hasSectionControls,
  resolveSectionOptions,
  sectionControls,
  splitSkillLevel,
  type SectionOptions,
} from "@/lib/resume-section-options";
import type { StoredResume } from "@/lib/resume-cloud";
import { getSectionFieldConfig } from "@/lib/section-field-config";
import { MonthPicker } from "@/components/ui/date-pickers";
import { NAME_FONTS, ensureFontLoaded, fontStack } from "@/lib/resume-fonts";
import { normalizeHeadingStyle } from "@/lib/section-heading-styles";
import { normalizeHeaderConfig } from "@/lib/header-style";
import {
  clearEnteredStudio,
  hasEnteredStudio,
  markEnteredStudio,
  readStudioNavState,
  readStudioNavStateFromUrl,
  writeStudioNavState,
  type StudioView,
} from "@/lib/studio-nav-state";
import { DATE_FORMAT_OPTIONS, formatDateRange } from "@/lib/resume-dates";
import { useClickOutside } from "@/hooks/use-click-outside";
import { AppSelect } from "@/components/ui/select";
import { FontPicker } from "@/components/FontPicker";
import { ContactIconBadge, HeaderCustomizer } from "@/components/HeaderCustomizer";
import { InlineSectionCustomizations } from "@/components/InlineSectionCustomizations";
import {
  BulletStyleCard,
  EntryLayoutCard,
  FooterCustomizerCard,
  HeadingsCustomizerCard,
  LinksCustomizerCard,
  PhotoCustomizerCard,
  SectionOptionsCard,
} from "@/components/customizers/SectionCustomizerCards";
import { DarkSectionIcon } from "@/components/DarkSectionIcon";
import { LayoutEditor } from "@/components/LayoutEditor";
import {
  DEFAULT_COLUMNS_LEFT_LEFT,
  DEFAULT_COLUMNS_RIGHT_LEFT,
  DEFAULT_COLUMNS_SPLIT_WIDTHS,
  DEFAULT_ENTRY_LAYOUT,
  entryListGlyph,
  entryTextStyleClasses,
  entryTextStyleInline,
  hasNarrowResumeColumn,
  isColumnNarrow,
  normalizeEntryLayoutConfig,
  type EntryLayoutConfig,
} from "@/lib/entry-layout";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const PAGE_GAP_PX = 32;
const MM_TO_PX = 96 / 25.4;

// ============================================================================
// CONSTANTS & DEFAULT DATA
// ============================================================================

const STORAGE_KEY = "resumeflow_studio_v1";

const PRESET_COLORS = [
  { name: "Executive Navy", hex: "#1B365D" },
  { name: "Royal Blue", hex: "#1D4ED8" },
  { name: "Indigo", hex: "#4338CA" },
  { name: "Slate", hex: "#1E293B" },
  { name: "Teal", hex: "#0F766E" },
  { name: "Hunter Green", hex: "#2D4A3E" },
  { name: "Burgundy", hex: "#9F1239" },
  { name: "Charcoal", hex: "#27272A" },
];

const CUSTOMIZE_NAV = [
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

const DESIGN_TEMPLATES = [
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

type ContactFieldKey = "email" | "phone" | "location" | "linkedin" | "website";

interface ResumePersonal {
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

interface ResumeSkillGroup {
  id: string;
  group: string;
  items: string;
  visible?: boolean;
}

interface ResumeEntryItem {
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

interface ResumeSection extends ResumeContentSection {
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

interface ResumeCustomize {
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

type DesignTemplate = (typeof DESIGN_TEMPLATES)[number];
type TemplatePatch = DesignTemplate["patch"];
type ByokTestStatus = { type: "success" | "error"; message: string };
type LastImportedSource = {
  resumeId: string | null;
  fileName: string;
  text: string;
  usedAi: boolean;
};
type JdMatchResult = {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  recommendations: string[];
};
type SummaryVariation = { style: string; text: string };
type AuditResult = { grade: string; verdict: string; strengths: string[]; fixes: string[] };
type ConfirmState = {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
};
type FontPreviewState = { body?: string; name?: string };
type ExperienceEntryOption = {
  key: string;
  secId: string;
  itemId: string;
  label: string;
  description: string;
  role: string;
  org: string;
};

const DEFAULT_CUSTOMIZE: ResumeCustomize = {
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

function createSampleResume(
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

function applyTemplatePatch(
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
function createBlankResume(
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
const templateSampleCache = new Map<string, ResumeData>();
function templateSample(template: DesignTemplate): ResumeData {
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

function getSectionIcon(type: string, className = "w-4 h-4") {
  return <DarkSectionIcon type={type} className={className} />;
}

function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "just now";
  try {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return "just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
  } catch {
    return "recently";
  }
}

interface InlineLinkStyleOptions {
  underline?: boolean;
  blueColor?: boolean;
  linkIcon?: boolean;
  linkIconColor?: string;
}

function renderInlineRichText(
  text: string | null | undefined,
  linkOpts?: InlineLinkStyleOptions,
): React.ReactNode {
  if (!text) return null;
  const runs = parseInlineMarks(String(text));
  const useUnderline = linkOpts?.underline !== false;
  const useBlue = Boolean(linkOpts?.blueColor);
  const useIcon = Boolean(linkOpts?.linkIcon);
  const iconColor = useBlue ? "#2563EB" : linkOpts?.linkIconColor;
  const renderRuns = (items: TextRun[]) =>
    items.map((run, idx) => {
      let node: React.ReactNode = run.text.split("\n").map((line, i) => (
        <React.Fragment key={i}>
          {i > 0 && <br />}
          {line}
        </React.Fragment>
      ));
      if (run.italic) node = <em className="italic">{node}</em>;
      if (run.bold) node = <strong className="font-bold">{node}</strong>;
      if (run.underline) node = <u>{node}</u>;
      if (run.href)
        node = (
          <a
            href={run.href}
            target="_blank"
            rel="noopener noreferrer"
            className={useUnderline ? "underline" : "hover:underline"}
            style={useBlue ? { color: "#2563EB" } : undefined}
          >
            {node}
            {useIcon && (
              <ExternalLink
                className="inline-block w-[0.8em] h-[0.8em] ml-0.5 align-baseline"
                style={iconColor ? { color: iconColor } : undefined}
                aria-hidden="true"
              />
            )}
          </a>
        );
      return <React.Fragment key={idx}>{node}</React.Fragment>;
    });
  if (runs.some((run) => run.align && run.align !== "left")) {
    return textParagraphs(runs).map((paragraph, idx) => (
      <span key={idx} style={{ display: "block", textAlign: paragraph.align }}>
        {renderRuns(paragraph.runs)}
      </span>
    ));
  }
  return renderRuns(runs);
}

interface SortableSubheadingRowProps {
  id: string;
  label: string;
  description?: string;
  visible: boolean;
  sortable?: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onMove?: (direction: -1 | 1) => void;
}

function SortableSubheadingRow({
  id,
  label,
  description = "",
  visible,
  sortable = true,
  onToggle,
  onOpen,
  onMove,
}: SortableSubheadingRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !sortable,
  });
  const visibilityLabel = `${visible ? "Hide" : "Show"} ${label}`;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 rounded-xl border bg-white ${
        isDragging
          ? "z-10 relative border-brand-primary shadow-lg"
          : visible
            ? "border-slate-200/80"
            : "border-slate-200/80 opacity-60"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={!sortable}
        aria-label={`Reorder ${label}`}
        aria-keyshortcuts="ArrowUp ArrowDown"
        title={
          sortable ? "Hold and drag, or use arrow keys to reorder" : "Summary has one subheading"
        }
        onKeyDown={(event) => {
          if (!sortable || !onMove) return;
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            onMove(event.key === "ArrowUp" ? -1 : 1);
          }
        }}
        className="p-1.5 -ml-1 text-slate-600 cursor-grab active:cursor-grabbing touch-none hover:text-brand-primary disabled:cursor-default disabled:opacity-40"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Edit ${label}`}
        className="min-w-0 text-left py-1 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
      >
        <span className="block text-sm font-semibold text-[#18152B] wrap-break-word">{label}</span>
        {description && (
          <span className="text-xs text-slate-600 mt-1 line-clamp-2 wrap-break-word">
            {description}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={onToggle}
        aria-label={visibilityLabel}
        title={visibilityLabel}
        className="p-2 rounded-lg text-slate-600 hover:bg-brand-selected-bg hover:text-brand-primary"
      >
        {visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
      </button>
    </div>
  );
}

interface SortableContactFieldRowProps {
  id: ContactFieldKey;
  label: string;
  value: string;
  isLinkField?: boolean;
  displayLabel?: string;
  onDisplayLabelChange?: (label: string) => void;
  error?: string | undefined;
  onChange: (value: string) => void;
  onMove: (direction: -1 | 1) => void;
}

function SortableContactFieldRow({
  id,
  label,
  value,
  isLinkField = false,
  displayLabel = "",
  onDisplayLabelChange,
  error,
  onChange,
  onMove,
}: SortableContactFieldRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  const [linkPanelOpen, setLinkPanelOpen] = useState(false);
  const urlInputRef = useRef<HTMLInputElement>(null);

  const hasShortLabel = isLinkField && displayLabel.trim().length > 0;
  const hasAttachedUrl = isLinkField && looksLikeUrl(value);
  const showUrlRow = isLinkField && (linkPanelOpen || hasShortLabel);

  const handleToggleLinkPanel = () => {
    if (!isLinkField) return;
    if (!showUrlRow) {
      // If the user typed a short form like "LinkedIn" into the main box before clicking Link,
      // promote it to the display label and clear the URL field so they can paste the link.
      if (!hasShortLabel && value.trim() && !looksLikeUrl(value) && onDisplayLabelChange) {
        onDisplayLabelChange(value.trim());
        onChange("");
      }
      setLinkPanelOpen(true);
      window.setTimeout(() => urlInputRef.current?.focus(), 0);
    } else {
      setLinkPanelOpen(false);
    }
  };

  const mainInputValue = showUrlRow ? displayLabel : value;
  const mainPlaceholder = showUrlRow
    ? id === "linkedin"
      ? "Short form (e.g. LinkedIn)"
      : "Short form (e.g. Portfolio)"
    : isLinkField
      ? id === "linkedin"
        ? "Type LinkedIn or paste URL..."
        : "Type Portfolio or paste URL..."
      : `Enter ${label.toLowerCase()}...`;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-xl ${
        isDragging ? "z-10 relative bg-white ring-2 ring-brand-primary shadow-lg p-2 -m-2" : ""
      }`}
    >
      <label className="block text-xs font-bold text-[#18152B] mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${label}`}
          aria-keyshortcuts="ArrowUp ArrowDown"
          title="Hold and drag, or use arrow keys to reorder"
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              onMove(event.key === "ArrowUp" ? -1 : 1);
            }
          }}
          className="p-1.5 -ml-1 text-slate-600 cursor-grab active:cursor-grabbing touch-none hover:text-brand-primary rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <input
          type="text"
          aria-label={showUrlRow ? `${label} short form` : label}
          value={mainInputValue}
          aria-invalid={error ? true : undefined}
          placeholder={mainPlaceholder}
          onChange={(e) => {
            if (showUrlRow && onDisplayLabelChange) {
              onDisplayLabelChange(e.target.value);
            } else {
              onChange(e.target.value);
            }
          }}
          className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm focus:outline-none focus:ring-2 ${
            error ? "ring-1 ring-rose-300 focus:ring-rose-500" : "focus:ring-brand-primary"
          }`}
        />
        {isLinkField && (
          <button
            type="button"
            aria-label={`Add or edit ${label} link URL`}
            aria-expanded={showUrlRow}
            title="Attach a clickable URL for this short form"
            onClick={handleToggleLinkPanel}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              showUrlRow || hasAttachedUrl
                ? "bg-brand-primary/12 text-brand-primary ring-1 ring-brand-primary/30 hover:bg-brand-primary/20"
                : "bg-[#F3F2F7] text-slate-600 hover:text-[#18152B] hover:bg-slate-200/70"
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Link</span>
          </button>
        )}
      </div>
      {showUrlRow && (
        <div className="mt-1.5 ml-7 flex items-center gap-2">
          <input
            ref={urlInputRef}
            type="url"
            aria-label={`${label} link URL`}
            value={value}
            placeholder={
              id === "linkedin" ? "https://linkedin.com/in/your-name" : "https://yourwebsite.com"
            }
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-[#18152B] focus:outline-none focus:ring-2 focus:ring-brand-primary"
          />
          {hasShortLabel && (
            <button
              type="button"
              onClick={() => {
                onDisplayLabelChange?.("");
                setLinkPanelOpen(false);
              }}
              title="Clear short form and show URL directly"
              className="shrink-0 px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-[#18152B] hover:bg-slate-100 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 ml-7 text-[11px] font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

function serializeResumeForAI(resume: ResumeData): string {
  const lines: string[] = [];
  lines.push(`Name: ${resume.personal.fullName}`);
  lines.push(`Title: ${resume.personal.title}`);
  lines.push(`Location: ${resume.personal.location}`);
  resume.sections.forEach((sec) => {
    if (!isSectionVisible(sec)) return;
    lines.push(`\n## ${sec.title}`);
    if (sec.type === "summary")
      lines.push(
        parseInlineMarks(sec.summaryText || "")
          .map((run) => run.text)
          .join(""),
      );
    if (sec.type === "skills") {
      (sec.skills || [])
        .filter(isSubheadingVisible)
        .forEach((g) => lines.push(`${g.group}: ${g.items}`));
    }
    if (sec.items) {
      sec.items.filter(isSubheadingVisible).forEach((it) => {
        lines.push(
          `- ${it.role} at ${it.org} (${it.startDate} to ${it.present ? "Present" : it.endDate})`,
        );
        if (it.description)
          lines.push(
            parseInlineMarks(it.description)
              .map((run) => run.text)
              .join(""),
          );
      });
    }
  });
  return lines.join("\n");
}

async function callGeminiAPI({
  systemPrompt,
  prompt,
  jsonSchema,
  byokConfig,
  tool = "other",
}: {
  systemPrompt: string;
  prompt: string;
  jsonSchema?: Record<string, unknown>;
  byokConfig: ByokConfig;
  tool?: string;
}) {
  try {
    const result = await callByokAI({
      config: byokConfig,
      systemPrompt,
      prompt,
      ...(jsonSchema !== undefined ? { jsonSchema } : {}),
      expectJson: Boolean(jsonSchema),
    });
    trackEvent("ai_tool_run", {
      tool,
      provider: byokConfig.provider,
      model: byokConfig.model,
      status: "success",
    });
    return result;
  } catch (err) {
    trackEvent("ai_tool_run", {
      tool,
      provider: byokConfig.provider,
      model: byokConfig.model,
      status: "error",
    });
    throw err;
  }
}

// ============================================================================
// REACT ERROR BOUNDARY (Prevents Blank Screen & Offers 1-Click Recovery)
// ============================================================================

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error("ResumeFlow ErrorBoundary caught:", error, info);
  }

  handleReset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      const errMessage =
        this.state.error instanceof Error
          ? this.state.error.message
          : String(this.state.error || "Unknown runtime error");
      return (
        <div className="min-h-screen bg-[#FBF8F6] flex items-center justify-center p-6 font-sans">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[#18152B]">Something went wrong</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Resume Typeset encountered an unexpected error. You can reset your saved local data to
              recover immediately.
            </p>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-left text-[11px] font-mono text-rose-700 break-words">
              {errMessage}
            </div>
            <button
              onClick={this.handleReset}
              className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-sm font-bold shadow-sm transition"
            >
              Reset Saved Data & Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// TEMPLATE MINIATURE PREVIEW CARD
// ============================================================================

function TemplateMiniPreview({ template }: { template: DesignTemplate }) {
  const previewResume = useMemo(() => templateSample(template), [template]);

  return (
    <ScaledPage>
      <ResumePreview resume={previewResume} zoom={1} printable={false} />
    </ScaledPage>
  );
}

// ============================================================================
// RESUME CANVAS PREVIEW COMPONENT (A4 / US Letter, Exact mm Margins)
// ============================================================================

export interface ResumePreviewProps {
  resume: ResumeData;
  zoom?: number;
  printable?: boolean;
  onPageCountChange?: ((count: number) => void) | undefined;
}

export function ResumePreview({
  resume,
  zoom = 1,
  printable = true,
  onPageCountChange = undefined,
}: ResumePreviewProps) {
  const { personal, sections, customize: c } = resume;
  const pageW = c.document.pageFormat === "Letter" ? "215.9mm" : "210mm";
  const pageMinH = c.document.pageFormat === "Letter" ? "279.4mm" : "297mm";

  const bodyFont = fontStack(c.font.body);
  const nameFont = c.font.name === "same" ? bodyFont : fontStack(c.font.name);
  const basePt = c.fontSize.base;
  const namePt = basePt + c.fontSize.fullNameOffset;
  const titlePt = basePt + c.fontSize.titleOffset;
  const headingPt = basePt + c.fontSize.headingOffset;
  const entryHeaderPt = basePt + c.fontSize.entryHeaderOffset;

  const variant = c.templateVariant || "standard";
  const resolvedColors = resolveResumeColors(c.colors, {
    templateVariant: variant,
    bannerBg: c.bannerBg,
  });
  const primaryColor = resolvedColors.accentColor;
  const secondaryColor = resolvedColors.dotsBarsBubblesColor;
  const isSidebarLayout = variant === "sidebar-dark" || variant === "sidebar-light";
  const isDarkSidebar = variant === "sidebar-dark";
  const isDarkBanner = resolvedColors.hasHeaderBanner && resolvedColors.headerIsDark;
  const isSoftBanner = resolvedColors.hasHeaderBanner && !resolvedColors.headerIsDark;

  // PAGES: content that passes the end of a page moves to the next sheet
  const isLetter = c.document.pageFormat === "Letter";
  const linksCfg = normalizeLinksConfig(c.links);
  const footerCfg = normalizeFooterConfig(c.footer);
  const inlineLinkOpts: InlineLinkStyleOptions = {
    underline: linksCfg.underline,
    blueColor: linksCfg.blueColor,
    linkIcon: linksCfg.linkIcon,
    linkIconColor: resolvedColors.linkIconColor,
  };
  const footerLeftParts = [
    footerCfg.showName && personal.fullName?.trim() ? personal.fullName.trim() : null,
    footerCfg.showEmail && personal.email?.trim() ? personal.email.trim() : null,
    footerCfg.showCustomFooter && footerCfg.customText.trim() ? footerCfg.customText.trim() : null,
  ].filter((p): p is string => Boolean(p));
  const hasFooter =
    !isSidebarLayout && Boolean(footerCfg.showPageNumbers || footerLeftParts.length > 0);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const pageCount = usePagedLayout(
    sheetRef,
    {
      pageHeight: (isLetter ? 279.4 : 297) * MM_TO_PX,
      gap: PAGE_GAP_PX,
      marginTop: Math.max(6, c.spacing.marginY) * MM_TO_PX,
      marginBottom: Math.max(hasFooter ? 14 : 6, c.spacing.marginY) * MM_TO_PX,
    },
    resume,
    zoom,
  );
  useEffect(() => {
    onPageCountChange?.(pageCount);
  }, [pageCount, onPageCountChange]);
  const sheetMinH = `calc(${pageCount} * ${pageMinH} + ${pageCount - 1} * var(--pb-gap))`;
  const sheetStyle = {
    "--pb-gap": `${PAGE_GAP_PX}px`,
    "--pb-pages": pageCount,
    "--pb-page-h": pageMinH,
    minHeight: sheetMinH,
    marginBottom: `calc((${sheetMinH}) * ${zoom - 1})`,
    marginLeft: `calc(${pageW} * ${(zoom - 1) / 2})`,
    marginRight: `calc(${pageW} * ${(zoom - 1) / 2})`,
    flexShrink: 0,
    isolation: "isolate",
  } as React.CSSProperties;
  const renderPageChrome = (
    borderTopPx = 0,
    renderFooter: ((pageIndex: number) => React.ReactNode) | null = null,
  ) =>
    Array.from({ length: pageCount }, (_, k) => {
      const top = `calc(${k} * (${pageMinH} + var(--pb-gap)) - ${borderTopPx}px)`;
      return (
        <React.Fragment key={k}>
          <div
            className="pb-sheet"
            data-page-index={k + 1}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: k === 0 ? 0 : top,
              height: k === 0 ? `calc(${pageMinH} - ${borderTopPx}px)` : pageMinH,
              backgroundColor: resolvedColors.hasBorder
                ? resolvedColors.borderColor
                : resolvedColors.pageBgColor,
              backgroundImage: resolvedColors.hasBorder
                ? resolvedColors.borderImage
                  ? `url("${resolvedColors.borderImage}")`
                  : undefined
                : resolvedColors.pageBgImage
                  ? `url("${resolvedColors.pageBgImage}")`
                  : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
              zIndex: -1,
            }}
          >
            {resolvedColors.hasBorder && (
              <div
                data-testid="resume-border-inner"
                style={{
                  position: "absolute",
                  top: resolvedColors.config.borderSides.top ? `${resolvedColors.borderPx}px` : 0,
                  right: resolvedColors.config.borderSides.right
                    ? `${resolvedColors.borderPx}px`
                    : 0,
                  bottom: resolvedColors.config.borderSides.bottom
                    ? `${resolvedColors.borderPx}px`
                    : 0,
                  left: resolvedColors.config.borderSides.left ? `${resolvedColors.borderPx}px` : 0,
                  backgroundColor: resolvedColors.pageBgColor,
                }}
              />
            )}
            {!resolvedColors.hasBorder && resolvedColors.pageBgImage && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: "rgba(255,255,255,0.84)",
                }}
              />
            )}
          </div>
          {k > 0 && (
            <div
              className="no-print"
              data-testid="page-gap"
              style={{
                position: "absolute",
                left: "-28px",
                right: "-28px",
                top: `calc(${k} * ${pageMinH} + ${k - 1} * var(--pb-gap) - ${borderTopPx}px)`,
                height: "var(--pb-gap)",
                backgroundColor: "#F3EFEA",
                zIndex: 10,
              }}
            />
          )}
          {renderFooter && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top,
                height: pageMinH,
                pointerEvents: "none",
              }}
            >
              {renderFooter(k)}
            </div>
          )}
        </React.Fragment>
      );
    });

  const safePhoto = sanitizeResumePhotoUrl(personal.photo);

  const linkedinResolved = resolveContactLink(
    personal.linkedin,
    personal.linkedinLabel,
    c.links.hideHttps,
  );
  const websiteResolved = resolveContactLink(
    personal.website,
    personal.websiteLabel,
    c.links.hideHttps,
  );

  const contactMeta = {
    email: {
      value: personal.email,
      href: toSafeContactHref(personal.email, "email"),
      icon: Mail,
      isCustomLink: false,
    },
    phone: {
      value: personal.phone,
      href: toSafeContactHref(personal.phone, "phone"),
      icon: Phone,
      isCustomLink: false,
    },
    location: { value: personal.location, href: "", icon: MapPin, isCustomLink: false },
    linkedin: {
      value: linkedinResolved.displayText,
      href: linkedinResolved.href,
      icon: Linkedin,
      isCustomLink: false,
    },
    website: {
      value: websiteResolved.displayText,
      href: websiteResolved.href,
      icon: Globe,
      isCustomLink: false,
    },
  };

  const customContactItems = normalizeCustomLinks(personal.customLinks)
    .map((item) => {
      const resolved = resolveContactLink(item.url, item.label, c.links.hideHttps);
      return {
        key: `custom-${item.id}`,
        value: resolved.displayText,
        href: resolved.href,
        icon: Link2,
        isCustomLink: true,
      };
    })
    .filter((item) => item.value && item.value.trim() !== "");

  const activeContacts = [
    ...(
      personal.contactOrder ||
      (["email", "phone", "location", "linkedin", "website"] as ContactFieldKey[])
    )
      .map((key) => ({ key: key as string, ...contactMeta[key] }))
      .filter((item) => item.value && item.value.trim() !== ""),
    ...customContactItems,
  ];

  const renderHeading = (sec: ResumeSection, inverted = false) => {
    const styleIdx = normalizeHeadingStyle(c.headings.style);
    const isUpper = c.headings.capitalization === "uppercase";
    const textTransform = isUpper ? "uppercase" : "capitalize";
    const isCentered = Boolean(c.headings.centered && !inverted);
    const activePrimary = inverted ? "#ffffff" : resolvedColors.headingTextColor;
    const activeLineColor = inverted ? "rgba(255,255,255,0.4)" : resolvedColors.headingLineColor;
    const baseTextColor = inverted ? "#ffffff" : resolvedColors.headingTextColor;
    const isSolidBanner = styleIdx === 10;

    const iconColor = isSolidBanner
      ? inverted
        ? c.headings.icons === "filled"
          ? "#ffffff"
          : primaryColor
        : c.headings.icons === "filled"
          ? primaryColor
          : "#ffffff"
      : inverted
        ? "#1b365d"
        : c.headings.icons === "filled"
          ? "#ffffff"
          : primaryColor;

    const iconBg = isSolidBanner
      ? inverted
        ? c.headings.icons === "filled"
          ? primaryColor
          : "transparent"
        : c.headings.icons === "filled"
          ? "#ffffff"
          : "transparent"
      : inverted
        ? "#ffffff"
        : c.headings.icons === "filled"
          ? primaryColor
          : "transparent";

    const iconEl =
      c.headings.icons !== "none" ? (
        <span
          className="inline-flex items-center justify-center mr-1.5"
          style={{
            color: iconColor,
            backgroundColor: iconBg,
            borderRadius: "4px",
            padding: c.headings.icons === "filled" || (inverted && !isSolidBanner) ? "2px" : "0px",
          }}
        >
          {getSectionIcon(sec.kind || sec.type, "w-3.5 h-3.5")}
        </span>
      ) : null;

    const baseStyle = {
      fontSize: `${headingPt}pt`,
      fontWeight: 700,
      letterSpacing: isUpper ? "0.06em" : "0.01em",
      textTransform,
      color: baseTextColor,
      display: "flex",
      alignItems: "center",
      justifyContent: isCentered ? "center" : "flex-start",
      marginBottom: `${Math.max(4, c.spacing.elementGap * 0.6)}px`,
    };

    if (styleIdx === 0) {
      return (
        <h2
          style={{
            ...baseStyle,
            borderBottom: `1.5px solid ${inverted ? "rgba(255,255,255,0.35)" : activeLineColor}`,
            paddingBottom: "2px",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 1) {
      return (
        <div style={{ marginBottom: `${Math.max(4, c.spacing.elementGap * 0.6)}px` }}>
          <h2 style={{ ...baseStyle, marginBottom: "3px" }}>
            {iconEl}
            {sec.title}
          </h2>
          <div
            style={{
              width: "32px",
              height: "2px",
              backgroundColor: activeLineColor,
              margin: isCentered ? "0 auto" : "0",
            }}
          />
        </div>
      );
    }
    if (styleIdx === 2) {
      return (
        <h2
          style={{
            ...baseStyle,
            color: activePrimary,
            borderBottom: `1px solid ${inverted ? "rgba(255,255,255,0.3)" : activeLineColor}`,
            paddingBottom: "2px",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 3) {
      return (
        <h2
          style={{
            ...baseStyle,
            borderTop: `1px solid ${activeLineColor}`,
            borderBottom: `1px solid ${activeLineColor}`,
            padding: "3px 0",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 4) {
      return (
        <h2
          style={{
            ...baseStyle,
            borderLeft: `3.5px solid ${activeLineColor}`,
            paddingLeft: "7px",
            color: activePrimary,
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 5) {
      return (
        <h2
          style={{
            ...baseStyle,
            backgroundColor: inverted ? "rgba(255,255,255,0.14)" : "#f1f5f9",
            color: inverted ? "#ffffff" : activePrimary,
            padding: "3.5px 8px",
            borderRadius: "3px",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 6) {
      return (
        <h2 style={{ ...baseStyle, color: activePrimary }}>
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 7) {
      return (
        <h2
          style={{
            ...baseStyle,
            borderBottom: `1.5px dotted ${activeLineColor}`,
            paddingBottom: "2px",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 8) {
      const ruleColor = inverted ? "rgba(255,255,255,0.45)" : activeLineColor;
      return (
        <h2 style={{ ...baseStyle, color: activePrimary, justifyContent: "center", gap: "8px" }}>
          <span style={{ flex: 1, height: "1px", backgroundColor: ruleColor }} />
          <span className="inline-flex items-center shrink-0">
            {iconEl}
            {sec.title}
          </span>
          <span style={{ flex: 1, height: "1px", backgroundColor: ruleColor }} />
        </h2>
      );
    }
    if (styleIdx === 9) {
      const isHex6 = /^#[0-9a-fA-F]{6}$/.test(primaryColor);
      return (
        <h2
          style={{
            ...baseStyle,
            backgroundColor: inverted
              ? "rgba(255,255,255,0.16)"
              : isHex6
                ? `${primaryColor}14`
                : "#eff6ff",
            border: `1px solid ${inverted ? "rgba(255,255,255,0.28)" : isHex6 ? `${primaryColor}33` : "#bfdbfe"}`,
            color: activePrimary,
            justifyContent: "center",
            padding: "3.5px 8px",
            borderRadius: "3px",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 10) {
      return (
        <h2
          style={{
            ...baseStyle,
            backgroundColor: inverted ? "#ffffff" : primaryColor,
            color: inverted ? primaryColor : "#ffffff",
            padding: "3.5px 8px",
            borderRadius: "3px",
          }}
        >
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    return (
      <div style={{ marginBottom: `${Math.max(4, c.spacing.elementGap * 0.6)}px` }}>
        <h2 style={{ ...baseStyle, marginBottom: "2px" }}>
          {iconEl}
          {sec.title}
        </h2>
        <svg
          width="100%"
          height="5"
          viewBox="0 0 240 5"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ display: "block", width: "100%", height: "5px" }}
        >
          <path
            d="M0 2.5 Q3 0.5 6 2.5 T12 2.5 T18 2.5 T24 2.5 T30 2.5 T36 2.5 T42 2.5 T48 2.5 T54 2.5 T60 2.5 T66 2.5 T72 2.5 T78 2.5 T84 2.5 T90 2.5 T96 2.5 T102 2.5 T108 2.5 T114 2.5 T120 2.5 T126 2.5 T132 2.5 T138 2.5 T144 2.5 T150 2.5 T156 2.5 T162 2.5 T168 2.5 T174 2.5 T180 2.5 T186 2.5 T192 2.5 T198 2.5 T204 2.5 T210 2.5 T216 2.5 T222 2.5 T228 2.5 T234 2.5 T240 2.5"
            fill="none"
            stroke={activeLineColor}
            strokeWidth="1.2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    );
  };

  const entryCfg = normalizeEntryLayoutConfig(c.entries);
  const activeBulletGlyph = entryListGlyph(entryCfg.listStyle, c.sections.bulletStyle);

  const renderDescription = (text: string | null | undefined, inverted = false, indent = false) => {
    if (!text) return null;
    const indentStyle = indent ? { paddingLeft: "14px" } : undefined;
    if (String(text).startsWith("@resume-rich:")) {
      return (
        <div className="mt-1 space-y-0.5" style={indentStyle}>
          {textParagraphs(parseInlineMarks(text)).map((paragraph, i) => {
            const runs = paragraph.runs.map((run) => ({ ...run }));
            const first = runs[0];
            const isBullet = first && /^[-•▪–▸*]\s+/.test(first.text);
            if (isBullet) first.text = first.text.replace(/^[-•▪–▸*]\s+/, "");
            return (
              <div
                key={i}
                data-pb=""
                style={{ textAlign: paragraph.align }}
                className={inverted ? "text-white/90" : ""}
              >
                {isBullet && (
                  <span style={{ color: inverted ? "#ffffff" : secondaryColor }}>
                    {activeBulletGlyph}{" "}
                  </span>
                )}
                {renderInlineRichText(
                  runsToMarkdown(runs.map((run) => ({ ...run, align: "left" }))),
                  inlineLinkOpts,
                )}
              </div>
            );
          })}
        </div>
      );
    }
    const lines = String(text)
      .split("\n")
      .filter((l) => l.trim() !== "");
    return (
      <div className="mt-1 space-y-0.5" style={indentStyle}>
        {lines.map((line, i) => {
          const trimmed = line.trim();
          const isBullet = /^[-•▪–▸*]\s+/.test(trimmed);
          const content = isBullet ? trimmed.replace(/^[-•▪–▸*]\s+/, "") : trimmed;
          if (isBullet) {
            return (
              <div
                key={i}
                data-pb=""
                className={`flex items-start gap-1.5 ${inverted ? "text-white/90" : ""}`}
              >
                <span
                  className="shrink-0 select-none"
                  style={{ color: inverted ? "#ffffff" : secondaryColor }}
                >
                  {activeBulletGlyph}
                </span>
                <span>{renderInlineRichText(content, inlineLinkOpts)}</span>
              </div>
            );
          }
          return (
            <p key={i} data-pb="" className={inverted ? "text-white/90" : ""}>
              {renderInlineRichText(content, inlineLinkOpts)}
            </p>
          );
        })}
      </div>
    );
  };

  const plainRichText = (text: string | null | undefined) =>
    parseInlineMarks(text || "")
      .map((run) => run.text)
      .join("")
      .trim();
  const sectionHasContent = (sec: ResumeSection) => {
    if (sec.type === "summary") return plainRichText(sec.summaryText) !== "";
    if (sec.type === "skills") {
      return (sec.skills || []).some(
        (g) =>
          isSubheadingVisible(g) && (Boolean(g.group?.trim()) || plainRichText(g.items) !== ""),
      );
    }
    return (sec.items || []).some(
      (it) =>
        isSubheadingVisible(it) &&
        (Boolean(it.role?.trim()) ||
          Boolean(it.org?.trim()) ||
          Boolean(it.location?.trim()) ||
          Boolean(it.startDate?.trim()) ||
          Boolean(it.endDate?.trim()) ||
          plainRichText(it.description) !== ""),
    );
  };
  const optionsOf = (sec: ResumeSection) => resolveSectionOptions(sec, c.sections.skillsFormat);
  const isHeaderSummary = (sec: ResumeSection) => sec.type === "summary" && optionsOf(sec).inHeader;
  const isShownInBody = (sec: ResumeSection) =>
    isSectionVisible(sec) && sectionHasContent(sec) && !isHeaderSummary(sec);
  const headerSummaries = sections.filter(
    (sec) => isSectionVisible(sec) && sectionHasContent(sec) && isHeaderSummary(sec),
  );
  const newPageIds = sectionsStartingNewPage(
    sections,
    isShownInBody,
    isSidebarLayout || c.layout.columns !== "one",
    !isSidebarLayout && c.layout.columns === "mix",
  );

  const renderEntryTitle = (
    item: ResumeEntryItem,
    order: SectionOptions["order"],
    inverted: boolean,
    hideOrg = false,
    subtitleBelow = false,
  ) => {
    const first = order === "org-first" && !hideOrg ? item.org : item.role;
    const second = hideOrg ? "" : order === "org-first" ? item.role : item.org;
    const subtle = inverted ? "text-white/85" : "";
    const subtitleCls = `${entryTextStyleClasses(entryCfg.subtitleStyle)} ${subtle}`;
    const subtitleInline: React.CSSProperties = {
      ...(entryTextStyleInline(entryCfg.subtitleStyle) || {}),
      ...(inverted ? {} : { color: resolvedColors.entrySubtitleColor }),
    };
    const titleStyle: React.CSSProperties | undefined = inverted
      ? undefined
      : { color: resolvedColors.entryTitleColor };
    if (subtitleBelow && first && second) {
      return (
        <div className="flex flex-col">
          <span className={`font-bold ${inverted ? "text-white" : ""}`} style={titleStyle}>
            {first}
          </span>
          <span className={subtitleCls} style={subtitleInline}>
            {second}
          </span>
        </div>
      );
    }
    return (
      <>
        <span className={`font-bold ${inverted ? "text-white" : ""}`} style={titleStyle}>
          {first}
        </span>
        {second && (
          <span className={subtitleCls} style={subtitleInline}>
            {first ? ", " : ""}
            {second}
          </span>
        )}
      </>
    );
  };

  const renderEntry = (
    item: ResumeEntryItem,
    inverted: boolean,
    order: SectionOptions["order"],
    hideOrg = false,
    columnWidthPct = 100,
  ) => {
    const dateText = formatDateRange(
      item.startDate,
      item.endDate,
      item.present,
      c.document.dateFormat,
    );
    const locText = item.location || "";
    const isNarrow = isColumnNarrow(columnWidthPct);
    const metaColor = inverted ? "text-white/75" : "text-slate-600";
    const dateCls = entryTextStyleClasses(entryCfg.dateStyle);
    const locCls = entryTextStyleClasses(entryCfg.locationStyle);
    const dateInline: React.CSSProperties = {
      ...(entryTextStyleInline(entryCfg.dateStyle) || {}),
      ...(inverted ? {} : { color: resolvedColors.datesColor }),
    };
    const locInline = entryTextStyleInline(entryCfg.locationStyle);
    const isLocFirst = entryCfg.dateLocationOrder === "location-date";
    type EntryMetaItem = { text: string; cls: string; style: React.CSSProperties | undefined };
    const firstMeta: EntryMetaItem | null = isLocFirst
      ? locText
        ? { text: locText, cls: locCls, style: locInline }
        : null
      : dateText
        ? { text: dateText, cls: dateCls, style: dateInline }
        : null;
    const secondMeta: EntryMetaItem | null = isLocFirst
      ? dateText
        ? { text: dateText, cls: dateCls, style: dateInline }
        : null
      : locText
        ? { text: locText, cls: locCls, style: locInline }
        : null;
    const metaItems: EntryMetaItem[] = [firstMeta, secondMeta].filter(
      (m): m is EntryMetaItem => m !== null,
    );
    const subtitleBelow = entryCfg.subtitlePlacement === "below";

    const renderMetaInline = (stacked = false, alignRight = false) => {
      if (metaItems.length === 0) return null;
      if (stacked) {
        return (
          <div
            className={`text-[0.92em] flex flex-col ${alignRight ? "items-end text-right" : "items-start text-left"} ${metaColor}`}
          >
            {metaItems.map((m, idx) => (
              <div key={idx} className={m.cls} style={m.style}>
                {m.text}
              </div>
            ))}
          </div>
        );
      }
      return (
        <div className={`text-[0.92em] ${alignRight ? "text-right" : ""} ${metaColor}`}>
          {metaItems.map((m, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <span
                  className="font-normal not-italic"
                  style={{ fontWeight: 400, fontStyle: "normal" }}
                >
                  {entryCfg.separator || " | "}
                </span>
              )}
              <span className={m.cls} style={m.style}>
                {m.text}
              </span>
            </React.Fragment>
          ))}
        </div>
      );
    };

    if (entryCfg.structure === "columns" && !isNarrow && !inverted) {
      const colPos = entryCfg.columnsDatePos;
      if (colPos === "split") {
        const w =
          entryCfg.columnWidthMode === "manual"
            ? entryCfg.columnsSplitWidths
            : DEFAULT_COLUMNS_SPLIT_WIDTHS;
        return (
          <div
            key={item.id}
            data-pb="keep"
            data-pb-scope=""
            className="grid items-start"
            style={{ gridTemplateColumns: `${w.left}% ${w.middle}% ${w.right}%`, gap: "10px" }}
          >
            <div className={`text-[0.9em] pt-0.5 min-w-0 ${metaColor}`}>
              {firstMeta && (
                <div className={firstMeta.cls} style={firstMeta.style}>
                  {firstMeta.text}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div style={{ fontSize: `${entryHeaderPt}pt` }}>
                {renderEntryTitle(item, order, false, hideOrg, subtitleBelow)}
              </div>
              {renderDescription(item.description, false, entryCfg.indentBody)}
            </div>
            <div className={`text-[0.9em] pt-0.5 min-w-0 text-right ${metaColor}`}>
              {secondMeta && (
                <div className={secondMeta.cls} style={secondMeta.style}>
                  {secondMeta.text}
                </div>
              )}
            </div>
          </div>
        );
      }

      if (colPos === "left") {
        const leftPct =
          entryCfg.columnWidthMode === "manual"
            ? entryCfg.columnsLeftLeft
            : DEFAULT_COLUMNS_LEFT_LEFT;
        return (
          <div
            key={item.id}
            data-pb="keep"
            data-pb-scope=""
            className="grid items-start"
            style={{ gridTemplateColumns: `${leftPct}% ${100 - leftPct}%`, gap: "12px" }}
          >
            <div className="pt-0.5 min-w-0">{renderMetaInline(true, false)}</div>
            <div className="min-w-0">
              <div style={{ fontSize: `${entryHeaderPt}pt` }}>
                {renderEntryTitle(item, order, false, hideOrg, subtitleBelow)}
              </div>
              {renderDescription(item.description, false, entryCfg.indentBody)}
            </div>
          </div>
        );
      }

      // colPos === 'right'
      const leftPct =
        entryCfg.columnWidthMode === "manual"
          ? entryCfg.columnsRightLeft
          : DEFAULT_COLUMNS_RIGHT_LEFT;
      return (
        <div
          key={item.id}
          data-pb="keep"
          data-pb-scope=""
          className="grid items-start"
          style={{ gridTemplateColumns: `${leftPct}% ${100 - leftPct}%`, gap: "12px" }}
        >
          <div className="min-w-0">
            <div style={{ fontSize: `${entryHeaderPt}pt` }}>
              {renderEntryTitle(item, order, false, hideOrg, subtitleBelow)}
            </div>
            {renderDescription(item.description, false, entryCfg.indentBody)}
          </div>
          <div className="pt-0.5 min-w-0">{renderMetaInline(true, true)}</div>
        </div>
      );
    }

    const effectiveDatePos = isNarrow || inverted ? "below" : entryCfg.datePos;
    const isManualRight = effectiveDatePos === "right" && entryCfg.headerSplit === "manual";

    return (
      <div key={item.id} data-pb-scope="">
        {isManualRight ? (
          <div
            data-pb="keep"
            className="grid items-baseline"
            style={{
              gridTemplateColumns: `${entryCfg.headerSplitLeft}% ${100 - entryCfg.headerSplitLeft}%`,
              gap: "12px",
            }}
          >
            <div className="min-w-0" style={{ fontSize: `${entryHeaderPt}pt` }}>
              {renderEntryTitle(item, order, inverted, hideOrg, subtitleBelow)}
            </div>
            <div className="min-w-0">
              {renderMetaInline(entryCfg.locationPlacement === "below", true)}
            </div>
          </div>
        ) : (
          <div
            data-pb="keep"
            className={
              effectiveDatePos === "below"
                ? "flex flex-col"
                : "flex items-baseline justify-between gap-3 flex-wrap"
            }
          >
            <div style={{ fontSize: `${entryHeaderPt}pt` }}>
              {renderEntryTitle(
                item,
                order,
                inverted,
                hideOrg,
                effectiveDatePos === "below" ? subtitleBelow : false,
              )}
            </div>
            {metaItems.length > 0 && (
              <div className="shrink-0">
                {renderMetaInline(false, effectiveDatePos === "right")}
              </div>
            )}
          </div>
        )}
        {renderDescription(item.description, inverted, entryCfg.indentBody)}
      </div>
    );
  };

  const renderBubble = (text: string, key: React.Key, inverted: boolean) => (
    <span
      key={key}
      className="px-2 py-0.5 rounded text-[0.9em] font-medium"
      style={{
        backgroundColor: inverted
          ? "rgba(255,255,255,0.16)"
          : `${resolvedColors.dotsBarsBubblesColor}16`,
        color: inverted ? "#ffffff" : resolvedColors.dotsBarsBubblesColor,
      }}
    >
      {text}
    </span>
  );

  const renderSkills = (sec: ResumeSection, opts: SectionOptions, inverted: boolean) => {
    const groups = (sec.skills || []).filter(isSubheadingVisible);
    const plainItemsOf = (g: ResumeSkillGroup) =>
      parseInlineMarks(g.items || "")
        .map((run) => run.text)
        .join("");
    const skillsOf = (g: ResumeSkillGroup) => {
      const raw = plainItemsOf(g);
      const parts = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return parts.length > 0 ? parts : g.group ? [g.group] : [];
    };
    const isRichBlock = (text: unknown): text is string =>
      typeof text === "string" &&
      (text.startsWith("@resume-rich:") || text.includes("\n") || /^[-•▪–▸*]\s+/m.test(text));
    const strong = inverted ? "text-white" : "text-slate-900";
    const soft = inverted ? "text-white/85" : "text-slate-800";
    const columns = {
      display: "grid",
      gridTemplateColumns: `repeat(${opts.columns}, minmax(0, 1fr))`,
      columnGap: "16px",
      rowGap: "6px",
    };

    if (opts.format === "bubble") {
      return (
        <div data-pb="" className="flex flex-wrap gap-1.5">
          {groups.flatMap(skillsOf).map((skill, i) => renderBubble(skill, i, inverted))}
        </div>
      );
    }
    if (opts.format === "grid") {
      return (
        <div style={columns}>
          {groups.map((g) => (
            <div key={g.id} data-pb="">
              {g.group && <div className={`font-bold ${strong}`}>{g.group}</div>}
              {g.items &&
                (isRichBlock(g.items) ? (
                  <div className={inverted ? "text-white/80" : "text-slate-700"}>
                    {renderDescription(g.items, inverted)}
                  </div>
                ) : (
                  <div className={inverted ? "text-white/80" : "text-slate-700"}>
                    {renderInlineRichText(g.items, inlineLinkOpts)}
                  </div>
                ))}
            </div>
          ))}
        </div>
      );
    }
    if (opts.format === "compact") {
      return (
        <p data-pb="" className={soft}>
          {groups.map((g, i) => (
            <React.Fragment key={g.id}>
              {i > 0 && <span className="opacity-50"> · </span>}
              {g.group && (
                <span className={`font-bold ${strong}`}>
                  {g.group}
                  {g.items ? ": " : ""}
                </span>
              )}
              {g.items && renderInlineRichText(g.items, inlineLinkOpts)}
            </React.Fragment>
          ))}
        </p>
      );
    }
    if (opts.format === "level") {
      return (
        <div className="space-y-1.5">
          {groups.map((g) => (
            <div key={g.id} data-pb="">
              {g.group && <div className={`font-bold ${strong}`}>{g.group}</div>}
              <div style={{ ...columns, rowGap: "2px" }}>
                {skillsOf(g).map((skill, i) => {
                  const { name, level } = splitSkillLevel(skill);
                  return (
                    <div
                      key={i}
                      className="flex items-baseline justify-between gap-2"
                      style={{
                        borderBottom: `1px dotted ${inverted ? "rgba(255,255,255,0.35)" : "#cbd5e1"}`,
                      }}
                    >
                      <span className={soft}>{name}</span>
                      {level && (
                        <span
                          className={`text-[0.88em] shrink-0 ${inverted ? "text-white/70" : "text-slate-600"}`}
                        >
                          {level}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-1">
        {groups.map((g) => (
          <div key={g.id} data-pb="">
            {g.group && (
              <span className={`font-bold ${strong}`}>
                {g.group}
                {g.items && !isRichBlock(g.items) ? ": " : ""}
              </span>
            )}
            {g.items &&
              (isRichBlock(g.items) ? (
                <div className={soft}>
                  {renderDescription(g.items, inverted, entryCfg.indentBody)}
                </div>
              ) : (
                <span className={soft}>{renderInlineRichText(g.items, inlineLinkOpts)}</span>
              ))}
          </div>
        ))}
      </div>
    );
  };

  const renderEntries = (
    sec: ResumeSection,
    opts: SectionOptions,
    inverted: boolean,
    columnWidthPct = 100,
  ) => {
    const items = (sec.items || []).filter(isSubheadingVisible);
    const dateOf = (item: ResumeEntryItem) =>
      formatDateRange(item.startDate, item.endDate, item.present, c.document.dateFormat);
    const meta = inverted ? "text-white/70" : "text-slate-600";

    if (opts.format === "bubble") {
      return (
        <div data-pb="" className="flex flex-wrap gap-1.5">
          {items.map((item) => renderBubble(item.role || item.org, item.id, inverted))}
        </div>
      );
    }
    if (opts.format === "compact") {
      return (
        <div className="space-y-0.5">
          {items.map((item) => (
            <div key={item.id} data-pb="" className="flex items-baseline justify-between gap-3">
              <div>{renderEntryTitle(item, opts.order, inverted)}</div>
              {dateOf(item) && (
                <div className={`text-[0.92em] shrink-0 ${meta}`}>{dateOf(item)}</div>
              )}
            </div>
          ))}
        </div>
      );
    }
    if (opts.format === "grid") {
      return (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${opts.columns}, minmax(0, 1fr))`,
            columnGap: "16px",
            rowGap: `${c.spacing.elementGap * 0.85}px`,
          }}
        >
          {items.map((item) => (
            <div key={item.id} data-pb-scope="">
              <div data-pb="keep">
                <div className={`font-bold ${inverted ? "text-white" : "text-slate-900"}`}>
                  {item.role || item.org}
                </div>
                {item.role && item.org && (
                  <div className={inverted ? "text-white/85" : "text-slate-700"}>{item.org}</div>
                )}
                {dateOf(item) && <div className={`text-[0.92em] ${meta}`}>{dateOf(item)}</div>}
              </div>
              {renderDescription(item.description, inverted, entryCfg.indentBody)}
            </div>
          ))}
        </div>
      );
    }

    const groups = opts.groupPromotions
      ? groupByEmployer(items)
      : items.map((item) => ({ org: "", items: [item] }));
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: `${c.spacing.elementGap * 0.85}px`,
        }}
      >
        {groups.map((group) => {
          const first = group.items[0];
          if (!first) return null;
          if (group.items.length === 1)
            return renderEntry(first, inverted, opts.order, false, columnWidthPct);
          return (
            <div key={`group-${first.id}`} data-pb-scope="" data-testid="employer-group">
              <div
                data-pb="keep"
                className={`font-bold ${inverted ? "text-white" : "text-slate-900"}`}
                style={{ fontSize: `${entryHeaderPt}pt` }}
              >
                {group.org}
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: `${c.spacing.elementGap * 0.6}px`,
                  marginTop: "2px",
                  paddingLeft: "10px",
                  borderLeft: `1.5px solid ${inverted ? "rgba(255,255,255,0.35)" : "#cbd5e1"}`,
                }}
              >
                {group.items.map((item) =>
                  renderEntry(item, inverted, opts.order, true, columnWidthPct),
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSection = (sec: ResumeSection, inverted = false, columnWidthPct = 100) => {
    if (!isShownInBody(sec)) return null;
    const opts = optionsOf(sec);

    return (
      <section
        key={sec.id}
        data-pb-scope=""
        data-pb-break={newPageIds.includes(sec.id) ? "" : undefined}
        style={{ marginBottom: `${c.spacing.elementGap * 1.3}px` }}
      >
        {(sec.type !== "summary" || opts.showHeading) &&
          React.cloneElement(
            renderHeading(sec, inverted) as React.ReactElement<Record<string, unknown>>,
            { "data-pb": "keep" },
          )}

        {sec.type === "summary" && (
          <p data-pb="" className={inverted ? "text-white/90" : "text-slate-800"}>
            {renderInlineRichText(sec.summaryText, inlineLinkOpts)}
          </p>
        )}

        {sec.type === "skills" && renderSkills(sec, opts, inverted)}

        {sec.items && renderEntries(sec, opts, inverted, columnWidthPct)}
      </section>
    );
  };

  const isBorderAccent = resolvedColors.hasBorder;
  const photoRadius =
    c.photo.shape === "circle" ? "9999px" : c.photo.shape === "rounded" ? "12px" : "2px";

  const layoutCfg = normalizeLayoutConfig(c.layout);
  const rightWidth = 100 - layoutCfg.leftWidth;
  const colGridTemplate = `${layoutCfg.leftWidth}fr ${rightWidth}fr`;

  const visibleSections = sections.filter(isShownInBody);
  const leftTwoSections = visibleSections.filter(
    (s) => resolveSectionColumn(s.column, "two") === "left",
  );
  const rightTwoSections = visibleSections.filter(
    (s) => resolveSectionColumn(s.column, "two") === "right",
  );

  const renderMixBandsList = (secs: ResumeSection[], inverted = false) => {
    const bands = buildMixBands(secs);
    return bands.map((band, idx) => {
      if (band.kind === "full") {
        return <div key={band.section.id}>{renderSection(band.section, inverted, 100)}</div>;
      }
      return (
        <div
          key={`mix-band-${idx}`}
          className="grid gap-6 items-start"
          style={{ gridTemplateColumns: colGridTemplate }}
        >
          <div>{band.left.map((sec) => renderSection(sec, inverted, layoutCfg.leftWidth))}</div>
          <div>{band.right.map((sec) => renderSection(sec, inverted, rightWidth))}</div>
        </div>
      );
    });
  };

  // FULL-BLEED SIDEBAR TEMPLATES (colored sidebar panel follows headerPosition)
  if (isSidebarLayout) {
    const sbBg = c.sidebarBg || primaryColor;
    const sbInverted = isDarkSidebar;
    const sbTextColor = c.sidebarText || (sbInverted ? "#ffffff" : "#1f2937");
    const sbPos = layoutCfg.headerPosition;

    const sbHeaderCfg = normalizeHeaderConfig(c.header);
    const sbShowIcon = sbHeaderCfg.separator === "icon" || c.links.showIcons;
    const sbNameWeight = sbHeaderCfg.nameStyle === "normal" ? 400 : 700;
    const sbTitleStyle = sbHeaderCfg.titleStyle;
    const sbIconAccent = sbInverted ? sbBg : primaryColor;

    const renderSidebarPersonal = (horizontal = false) => (
      <div
        className={horizontal ? "flex items-center justify-between gap-4" : "flex flex-col gap-4"}
        style={{ textAlign: sbHeaderCfg.alignment }}
      >
        <div className="min-w-0 flex-1">
          <div
            className={
              sbHeaderCfg.sameLineTitle
                ? `flex flex-wrap items-baseline gap-x-2.5 ${sbHeaderCfg.alignment === "center" ? "justify-center" : ""}`
                : ""
            }
          >
            <h1
              style={{
                fontFamily: nameFont,
                fontSize: `${namePt * (horizontal ? 1 : 0.85)}pt`,
                fontWeight: sbNameWeight,
                lineHeight: 1.15,
                color: sbTextColor,
              }}
            >
              {personal.fullName || "Your Name"}
            </h1>
            {personal.title && (
              <div
                style={{
                  fontSize: `${titlePt * (horizontal ? 1 : 0.9)}pt`,
                  fontStyle: sbTitleStyle,
                  opacity: 0.88,
                  marginTop: sbHeaderCfg.sameLineTitle ? "0px" : "3px",
                }}
              >
                {personal.title}
              </div>
            )}
          </div>
          {headerSummaries.map((sec) => (
            <p key={sec.id} data-testid="header-summary" className="mt-2 text-[0.92em]">
              {renderInlineRichText(sec.summaryText, inlineLinkOpts)}
            </p>
          ))}
          {horizontal && activeContacts.length > 0 && (
            <div
              className={`mt-2 text-[0.88em] ${
                sbHeaderCfg.arrangement === "stacked"
                  ? "flex flex-col gap-1"
                  : sbHeaderCfg.arrangement === "two-col"
                    ? "grid grid-cols-2 gap-x-4 gap-y-1"
                    : `flex flex-wrap items-center gap-y-1 ${sbHeaderCfg.alignment === "center" ? "justify-center" : ""}`
              }`}
            >
              {activeContacts.map((item, idx) => {
                const sepChar =
                  sbHeaderCfg.arrangement === "inline" && idx > 0
                    ? sbHeaderCfg.separator === "bar"
                      ? "|"
                      : sbHeaderCfg.separator === "bullet"
                        ? "•"
                        : ""
                    : "";
                return (
                  <React.Fragment key={item.key}>
                    {sepChar && <span className="mx-2 opacity-50 select-none">{sepChar}</span>}
                    {sbHeaderCfg.arrangement === "inline" && !sepChar && idx > 0 && (
                      <span className="mx-2" />
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      {sbShowIcon && (
                        <ContactIconBadge
                          icon={item.icon}
                          iconStyle={sbHeaderCfg.iconStyle}
                          accentColor={sbIconAccent}
                          inverted={sbInverted}
                        />
                      )}
                      {c.links.clickable && item.href ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline"
                          style={{ color: "inherit" }}
                        >
                          {item.value}
                        </a>
                      ) : (
                        <span>{item.value}</span>
                      )}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {safePhoto && (
          <div className={horizontal ? "shrink-0" : "flex justify-center my-1"}>
            <img
              src={safePhoto}
              alt={personal.fullName}
              style={{
                width: `${c.photo.size}px`,
                height: `${c.photo.size}px`,
                borderRadius: photoRadius,
                objectFit: "cover",
                filter: c.photo.grayscale ? "grayscale(100%)" : "none",
                border: sbInverted
                  ? "2px solid rgba(255,255,255,0.35)"
                  : "2px solid rgba(0,0,0,0.1)",
              }}
            />
          </div>
        )}

        {!horizontal && activeContacts.length > 0 && (
          <div className="space-y-1.5 text-[0.88em]">
            {activeContacts.map((item) => (
              <div key={item.key} data-pb="" className="flex items-center gap-2 break-all">
                {sbShowIcon && (
                  <ContactIconBadge
                    icon={item.icon}
                    iconStyle={sbHeaderCfg.iconStyle}
                    accentColor={sbIconAccent}
                    inverted={sbInverted}
                  />
                )}
                {c.links.clickable && item.href ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                    style={{ color: "inherit" }}
                  >
                    {item.value}
                  </a>
                ) : (
                  <span>{item.value}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );

    // Header Position = Top: colored panel becomes a top banner above the body columns
    if (sbPos === "top") {
      return (
        <div
          id={printable ? "resume-print-area" : undefined}
          ref={sheetRef}
          className="origin-top"
          style={{
            ...sheetStyle,
            width: pageW,
            transform: `scale(${zoom})`,
            fontFamily: bodyFont,
            fontSize: `${basePt}pt`,
            lineHeight: c.spacing.lineHeight,
            color: "#1e293b",
            position: "relative",
          }}
        >
          {renderPageChrome()}
          <header
            data-testid="sidebar-top-banner"
            style={{
              backgroundColor: sbBg,
              color: sbTextColor,
              padding: `${c.spacing.marginY}mm ${c.spacing.marginX}mm ${c.spacing.marginY * 0.85}mm`,
            }}
          >
            {renderSidebarPersonal(true)}
          </header>
          <div
            style={{
              padding: `${c.spacing.elementGap * 1.4}px ${c.spacing.marginX}mm ${c.spacing.marginY}mm`,
            }}
          >
            {layoutCfg.columns === "mix" ? (
              renderMixBandsList(visibleSections, false)
            ) : (
              <div
                className="grid gap-6 items-start"
                style={{ gridTemplateColumns: colGridTemplate }}
              >
                <div>
                  {leftTwoSections.map((sec) => renderSection(sec, false, layoutCfg.leftWidth))}
                </div>
                <div>{rightTwoSections.map((sec) => renderSection(sec, false, rightWidth))}</div>
              </div>
            )}
          </div>
        </div>
      );
    }

    // Header Position = Left or Right: colored sidebar panel sits in that column
    const isRightSidebar = sbPos === "right";
    const asideWidthPct = isRightSidebar ? rightWidth : layoutCfg.leftWidth;
    const asideSections = isRightSidebar ? rightTwoSections : leftTwoSections;
    const bodySections = isRightSidebar ? leftTwoSections : rightTwoSections;

    const asideEl = (
      <aside
        data-testid={isRightSidebar ? "sidebar-panel-right" : "sidebar-panel-left"}
        style={{
          width: `${asideWidthPct}%`,
          backgroundColor: sbBg,
          color: sbTextColor,
          padding: `${c.spacing.marginY}mm ${Math.max(8, c.spacing.marginX * 0.7)}mm`,
        }}
        className="shrink-0 flex flex-col gap-4"
      >
        {renderSidebarPersonal(false)}
        <div className="pt-1">
          {asideSections.map((sec) => renderSection(sec, sbInverted, asideWidthPct))}
        </div>
      </aside>
    );

    const mainEl = (
      <div
        className="flex-1 min-w-0"
        style={{ padding: `${c.spacing.marginY}mm ${c.spacing.marginX}mm` }}
      >
        {bodySections.map((sec) => renderSection(sec, false, 100 - asideWidthPct))}
      </div>
    );

    return (
      <div
        id={printable ? "resume-print-area" : undefined}
        ref={sheetRef}
        className="origin-top flex"
        style={{
          ...sheetStyle,
          width: pageW,
          transform: `scale(${zoom})`,
          fontFamily: bodyFont,
          fontSize: `${basePt}pt`,
          lineHeight: c.spacing.lineHeight,
          color: "#1e293b",
          position: "relative",
        }}
      >
        {renderPageChrome()}
        {isRightSidebar ? (
          <>
            {mainEl}
            {asideEl}
          </>
        ) : (
          <>
            {asideEl}
            {mainEl}
          </>
        )}
      </div>
    );
  }

  // STANDARD & TOP-BANNER TEMPLATES
  const headerCfg = normalizeHeaderConfig(c.header);
  const isSideHeader = layoutCfg.columns !== "one" && layoutCfg.headerPosition !== "top";
  const headerBg =
    !isSideHeader && resolvedColors.hasHeaderBanner ? resolvedColors.headerBgColor : "transparent";
  const headerBgImg =
    !isSideHeader && resolvedColors.hasHeaderBanner ? resolvedColors.headerBgImage : null;
  const headerLightText =
    !isSideHeader && resolvedColors.hasHeaderBanner && resolvedColors.headerIsDark;
  const photoPos = headerCfg.photoPos || "right";

  const photoEl = safePhoto ? (
    <img
      src={safePhoto}
      alt={personal.fullName}
      style={{
        width: `${c.photo.size}px`,
        height: `${c.photo.size}px`,
        borderRadius: photoRadius,
        objectFit: "cover",
        filter: c.photo.grayscale ? "grayscale(100%)" : "none",
        border: headerLightText ? "2px solid rgba(255,255,255,0.4)" : `2px solid ${primaryColor}22`,
      }}
      className="shrink-0"
    />
  ) : null;

  const renderStandardHeader = (inColumn = false) => (
    <header
      data-testid="resume-header"
      style={{
        padding: inColumn
          ? `0 0 ${c.spacing.elementGap * 1.1}px 0`
          : resolvedColors.hasHeaderBanner
            ? `${c.spacing.marginY}mm ${c.spacing.marginX}mm ${c.spacing.marginY * 0.8}mm`
            : `${c.spacing.marginY}mm ${c.spacing.marginX}mm ${c.spacing.elementGap * 0.8}px`,
        backgroundColor: inColumn ? "transparent" : headerBg,
        backgroundImage: !inColumn && headerBgImg ? `url("${headerBgImg}")` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        color:
          !inColumn && resolvedColors.hasHeaderBanner
            ? resolvedColors.headerTextColor
            : resolvedColors.bodyTextColor,
        textAlign: headerCfg.alignment,
      }}
    >
      <div
        className={`flex items-center gap-4 ${
          headerCfg.alignment === "center" || photoPos === "top" || inColumn
            ? "flex-col justify-center"
            : photoPos === "left"
              ? "flex-row-reverse justify-end"
              : "justify-between"
        }`}
      >
        {(photoPos === "top" || inColumn) && photoEl}

        <div className="flex-1 min-w-0 w-full">
          <div
            className={
              headerCfg.sameLineTitle
                ? `flex flex-wrap items-baseline gap-x-2.5 ${headerCfg.alignment === "center" ? "justify-center" : ""}`
                : ""
            }
          >
            <h1
              style={{
                fontFamily: nameFont,
                fontSize: `${inColumn ? namePt * 0.92 : namePt}pt`,
                fontWeight: headerCfg.nameStyle === "normal" ? 400 : 700,
                lineHeight: 1.15,
                color: resolvedColors.nameColor,
              }}
            >
              {personal.fullName || "Your Name"}
            </h1>
            {personal.title && (
              <div
                style={{
                  fontSize: `${titlePt}pt`,
                  fontWeight: 400,
                  fontStyle: headerCfg.titleStyle,
                  color: resolvedColors.jobTitleColor,
                }}
              >
                {personal.title}
              </div>
            )}
          </div>

          {activeContacts.length > 0 && (
            <div
              className={`mt-2 text-[0.92em] ${
                headerCfg.arrangement === "stacked"
                  ? `flex flex-col gap-1 ${headerCfg.alignment === "center" ? "items-center" : ""}`
                  : headerCfg.arrangement === "two-col"
                    ? "grid grid-cols-2 gap-x-4 gap-y-1"
                    : `flex flex-wrap items-center gap-y-1 ${headerCfg.alignment === "center" ? "justify-center" : ""}`
              }`}
              style={{
                color:
                  !inColumn && resolvedColors.hasHeaderBanner
                    ? resolvedColors.headerTextColor
                    : resolvedColors.bodyTextColor,
              }}
            >
              {activeContacts.map((item, idx) => {
                const showIcon = headerCfg.separator === "icon" || c.links.showIcons;
                const sepChar =
                  headerCfg.arrangement === "inline" && idx > 0
                    ? headerCfg.separator === "bar"
                      ? "|"
                      : headerCfg.separator === "bullet"
                        ? "•"
                        : ""
                    : "";
                const isLinkContact =
                  item.key === "linkedin" || item.key === "website" || item.isCustomLink;
                const headerLinkAllowed =
                  item.key === "email"
                    ? linksCfg.headerApply.email
                    : item.key === "phone"
                      ? linksCfg.headerApply.phone
                      : item.key === "linkedin"
                        ? linksCfg.headerApply.linkedin
                        : item.key === "website" || item.isCustomLink
                          ? linksCfg.headerApply.website
                          : false;
                const applyHeaderUnderline = headerLinkAllowed && linksCfg.underline;
                const applyHeaderBlue = headerLinkAllowed && linksCfg.blueColor;
                const applyHeaderLinkIcon = isLinkContact && linksCfg.linkIcon;
                const contactIconAccent = applyHeaderBlue
                  ? headerLightText
                    ? "#93C5FD"
                    : "#2563EB"
                  : isLinkContact
                    ? resolvedColors.linkIconColor
                    : resolvedColors.headerIconColor;
                const contactTextStyle: React.CSSProperties = {
                  ...(applyHeaderUnderline ? { textDecoration: "underline" } : {}),
                  ...(applyHeaderBlue ? { color: headerLightText ? "#93C5FD" : "#2563EB" } : {}),
                };

                const inner = (
                  <span className="inline-flex items-center gap-1.5">
                    {showIcon && (
                      <ContactIconBadge
                        icon={item.icon}
                        iconStyle={headerCfg.iconStyle}
                        accentColor={contactIconAccent}
                        inverted={
                          !inColumn &&
                          headerLightText &&
                          !resolvedColors.config.applyAccent.headerIcons &&
                          !applyHeaderBlue
                        }
                      />
                    )}
                    <span style={contactTextStyle}>{item.value}</span>
                    {applyHeaderLinkIcon && (
                      <ExternalLink
                        className="w-3 h-3 shrink-0"
                        style={{ color: contactIconAccent }}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                );

                return (
                  <React.Fragment key={item.key}>
                    {sepChar && <span className="mx-2 opacity-50 select-none">{sepChar}</span>}
                    {headerCfg.arrangement === "inline" && !sepChar && idx > 0 && (
                      <span className="mx-2" />
                    )}
                    {linksCfg.clickable && item.href ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className={applyHeaderUnderline ? "underline" : "hover:underline"}
                        style={{ color: "inherit" }}
                      >
                        {inner}
                      </a>
                    ) : (
                      <span>{inner}</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {headerSummaries.map((sec) => (
            <p
              key={sec.id}
              data-testid="header-summary"
              className="mt-2"
              style={{ color: !inColumn && headerLightText ? "rgba(255,255,255,0.92)" : "#1e293b" }}
            >
              {renderInlineRichText(sec.summaryText, inlineLinkOpts)}
            </p>
          ))}
        </div>

        {!inColumn && photoPos !== "top" && photoEl}
      </div>
    </header>
  );

  // Leading header-side sections in Mix mode when header is Left or Right
  let mixHeaderSideVisibleCount = 0;
  if (layoutCfg.columns === "mix" && isSideHeader) {
    const oppositeSide = layoutCfg.headerPosition === "left" ? "right" : "left";
    for (const sec of visibleSections) {
      if (resolveSectionColumn(sec.column, "mix") === oppositeSide) {
        mixHeaderSideVisibleCount += 1;
      } else {
        break;
      }
    }
  }
  const mixHeaderSideVisible = visibleSections.slice(0, mixHeaderSideVisibleCount);
  const mixBodyVisible = visibleSections.slice(mixHeaderSideVisibleCount);

  return (
    <div
      id={printable ? "resume-print-area" : undefined}
      ref={sheetRef}
      className="origin-top"
      style={{
        ...sheetStyle,
        width: pageW,
        transform: `scale(${zoom})`,
        fontFamily: bodyFont,
        fontSize: `${basePt}pt`,
        lineHeight: c.spacing.lineHeight,
        color: resolvedColors.bodyTextColor,
        paddingTop:
          isBorderAccent && resolvedColors.config.borderSides.top
            ? `${resolvedColors.borderPx}px`
            : 0,
        paddingRight:
          isBorderAccent && resolvedColors.config.borderSides.right
            ? `${resolvedColors.borderPx}px`
            : 0,
        paddingBottom:
          isBorderAccent && resolvedColors.config.borderSides.bottom
            ? `${resolvedColors.borderPx}px`
            : 0,
        paddingLeft:
          isBorderAccent && resolvedColors.config.borderSides.left
            ? `${resolvedColors.borderPx}px`
            : 0,
        position: "relative",
      }}
    >
      {!isSideHeader && renderStandardHeader(false)}

      <div
        style={{
          padding: isSideHeader
            ? `${c.spacing.marginY}mm ${c.spacing.marginX}mm`
            : `${resolvedColors.hasHeaderBanner ? c.spacing.elementGap * 1.4 : c.spacing.elementGap * 0.5}px ${c.spacing.marginX}mm ${c.spacing.marginY}mm`,
        }}
      >
        {layoutCfg.columns === "one" && (
          <div>{visibleSections.map((sec) => renderSection(sec, false, 100))}</div>
        )}

        {layoutCfg.columns === "two" && (
          <div className="grid gap-6 items-start" style={{ gridTemplateColumns: colGridTemplate }}>
            <div className="min-w-0">
              {layoutCfg.headerPosition === "left" && renderStandardHeader(true)}
              {leftTwoSections.map((sec) => renderSection(sec, false, layoutCfg.leftWidth))}
            </div>
            <div className="min-w-0">
              {layoutCfg.headerPosition === "right" && renderStandardHeader(true)}
              {rightTwoSections.map((sec) => renderSection(sec, false, rightWidth))}
            </div>
          </div>
        )}

        {layoutCfg.columns === "mix" && (
          <div>
            {isSideHeader && (
              <div
                className="grid gap-6 items-start"
                style={{ gridTemplateColumns: colGridTemplate }}
              >
                {layoutCfg.headerPosition === "left" ? (
                  <>
                    <div className="min-w-0">{renderStandardHeader(true)}</div>
                    <div className="min-w-0">
                      {mixHeaderSideVisible.map((sec) => renderSection(sec, false, rightWidth))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      {mixHeaderSideVisible.map((sec) =>
                        renderSection(sec, false, layoutCfg.leftWidth),
                      )}
                    </div>
                    <div className="min-w-0">{renderStandardHeader(true)}</div>
                  </>
                )}
              </div>
            )}
            {renderMixBandsList(mixBodyVisible, false)}
          </div>
        )}
      </div>

      {renderPageChrome(
        0,
        hasFooter
          ? (pageIndex) => (
              <footer
                data-testid="resume-footer"
                style={{
                  position: "absolute",
                  bottom: "6mm",
                  left: `${c.spacing.marginX}mm`,
                  right: `${c.spacing.marginX}mm`,
                  fontSize: `${Math.max(7.5, basePt - 1.5)}pt`,
                }}
                className="flex items-center justify-between text-slate-600 border-t border-slate-100 pt-1.5"
              >
                <span className="truncate">{footerLeftParts.join("  •  ")}</span>
                {footerCfg.showPageNumbers && (
                  <span className="shrink-0">
                    {pageCount > 1
                      ? `Page ${pageIndex + 1} / ${pageCount}`
                      : `Page ${pageIndex + 1}`}
                  </span>
                )}
              </footer>
            )
          : null,
      )}
    </div>
  );
}

// ============================================================================
// MAIN STUDIO COMPONENT
// ============================================================================

function ResumeFlowStudio() {
  const [resumes, setResumes] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item) => deepMergeResume(item));
        }
      }
    } catch (e) {
      console.warn("Failed to parse localStorage resumes, falling back to default:", e);
    }
    return [createBlankResume()];
  });

  const initialNav = useMemo(
    () => readStudioNavState(resumes.map((r) => r.id).filter(Boolean)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [activeId, setActiveId] = useState(
    () => initialNav.activeId || resumes[0]?.id || "resume-ba-default",
  );
  const [view, setView] = useState<StudioView>(() => initialNav.view);
  const [overviewMenuId, setOverviewMenuId] = useState<string | null>(null);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSubheadingId, setEditingSubheadingId] = useState<string | null>(null);
  const [headingEditorOpen, setHeadingEditorOpen] = useState(false);
  const [activeCustomizeNav, setActiveCustomizeNav] = useState(
    () => initialNav.customizeNav || "document",
  );

  const prevViewRef = useRef<StudioView>(view);
  const fromPopStateRef = useRef(false);

  useEffect(() => {
    const viewChanged = prevViewRef.current !== view;
    const crossedOverviewBoundary = (prevViewRef.current === "overview") !== (view === "overview");
    const shouldPush = crossedOverviewBoundary && !fromPopStateRef.current;
    const shouldStripModal = viewChanged && !fromPopStateRef.current;
    fromPopStateRef.current = false;
    prevViewRef.current = view;
    writeStudioNavState(
      {
        view,
        activeId: activeId || null,
        customizeNav: activeCustomizeNav || null,
      },
      { push: shouldPush, stripModal: shouldStripModal },
    );
  }, [view, activeId, activeCustomizeNav]);

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === "undefined" || window.location.pathname !== "/") return;
      const next = readStudioNavStateFromUrl(resumesRef.current.map((r) => r.id).filter(Boolean));
      if (next.view !== prevViewRef.current) {
        fromPopStateRef.current = true;
      }
      setView(next.view);
      if (next.view === "overview") {
        setEditingSectionId(null);
      }
      if (next.activeId) {
        setActiveId(next.activeId);
      }
      if (next.customizeNav) {
        setActiveCustomizeNav(next.customizeNav);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  const [fontPreview, setFontPreview] = useState<FontPreviewState | null>(null);
  const [sectionCustomOpen, setSectionCustomOpen] = useState(true);
  const subheadingSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const pendingSubheadingRef = useRef<string | null>(null);

  useEffect(() => {
    if (pendingSubheadingRef.current) {
      setEditingSubheadingId(pendingSubheadingRef.current);
      pendingSubheadingRef.current = null;
    } else {
      setEditingSubheadingId(null);
    }
    setHeadingEditorOpen(false);
  }, [editingSectionId]);
  const [zoom, setZoom] = useState(0.76);
  const [isAutoFit, setIsAutoFit] = useState(true);
  const [desktopLightboxOpen, setDesktopLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1.12);
  const previewPaneRef = useRef<HTMLElement | null>(null);
  const isDesktop = useIsDesktopLayout();
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [mobilePrintPending, setMobilePrintPending] = useState(false);
  const previewButtonRef = useRef<HTMLButtonElement | null>(null);
  const keyboardOpen = useVirtualKeyboardOpen(!isDesktop && view !== "overview");

  useEffect(() => {
    if (!mobilePrintPending) return;
    let cancelled = false;
    const cleanup = () => {
      if (!cancelled) setMobilePrintPending(false);
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", cleanup);
    };
  }, [mobilePrintPending]);

  // AI Tools & Multi-Provider Local BYOK State
  const [aiSubTab, setAiSubTab] = useState<AiToolId>("audit");
  const [aiHubScreen, setAiHubScreen] = useState<"home" | "tool">("home");
  const [byokConfig, setByokConfig] = useState(() => loadByokConfig());
  const [byokDraft, setByokDraft] = useState<ByokConfig>(() => byokConfig);
  const [byokOpen, setByokOpen] = useState(false);
  const [byokSaving, setByokSaving] = useState(false);
  const [byokTestStatus, setByokTestStatus] = useState<ByokTestStatus | null>(null);
  const [lastImportedSource, setLastImportedSource] = useState<LastImportedSource | null>(null);
  const [reparsingWithAi, setReparsingWithAi] = useState(false);
  const [inlineAiLoadingId, setInlineAiLoadingId] = useState<string | null>(null);

  const [jdText, setJdText] = useState("");
  const [jdLoading, setJdLoading] = useState(false);
  const [jdResult, setJdResult] = useState<JdMatchResult | null>(null);
  const [jdError, setJdError] = useState("");

  const [selectedEntryKey, setSelectedEntryKey] = useState("");
  const [bulletTone, setBulletTone] = useState("Impact & Metrics");
  const [bulletTargetRole, setBulletTargetRole] = useState("");
  const [bulletLoading, setBulletLoading] = useState(false);
  const [bulletResult, setBulletResult] = useState("");
  const [bulletError, setBulletError] = useState("");
  const [bulletDiffMode, setBulletDiffMode] = useState<"compare" | "after">("compare");
  const [bulletUndoSnapshot, setBulletUndoSnapshot] = useState<{
    key: string;
    prevDescription: string;
  } | null>(null);

  const [summaryFocus, setSummaryFocus] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryResults, setSummaryResults] = useState<SummaryVariation[]>([]);
  const [summaryError, setSummaryError] = useState("");

  const [auditLoading, setAuditLoading] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [auditError, setAuditError] = useState("");

  const [coverMode, setCoverMode] = useState("full");
  const [coverCompany, setCoverCompany] = useState("");
  const [coverJd, setCoverJd] = useState("");
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverResult, setCoverResult] = useState("");
  const [coverError, setCoverError] = useState("");
  const [copiedCover, setCopiedCover] = useState(false);

  // Dropdowns & Modals
  const [resumeMenuOpen, setResumeMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateFilter, setTemplateFilter] = useState("All Templates");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const [advancedHeaderOpen, setAdvancedHeaderOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const [history, setHistory] = useState<{ past: ResumeData[]; future: ResumeData[] }>({
    past: [],
    future: [],
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const resumeMenuRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const overviewMenuRef = useRef<HTMLDivElement | null>(null);

  useClickOutside(resumeMenuRef, () => setResumeMenuOpen(false), resumeMenuOpen);
  useClickOutside(moreMenuRef, () => setMoreMenuOpen(false), moreMenuOpen);
  useClickOutside(overviewMenuRef, () => setOverviewMenuId(null), overviewMenuId !== null);

  const activeResume = useMemo<ResumeData>(
    () => resumes.find((r) => r.id === activeId) ?? resumes[0] ?? createBlankResume(),
    [resumes, activeId],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(
      () => setToast((prev) => (prev === msg ? null : prev)),
      Math.max(2600, msg.length * 70),
    );
  }, []);

  const storageWarnedRef = useRef(false);
  const skipNextPersistRef = useRef(false);
  const persistDirtyRef = useRef(false);
  const flushLocalPersist = useCallback(
    (list: ResumeData[]) => {
      persistDirtyRef.current = false;
      const result = persistResumesToStorage(STORAGE_KEY, list);
      if (result.ok) {
        storageWarnedRef.current = false;
        return;
      }
      console.warn("localStorage save failed:", result.error);
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true;
        showToast(STORAGE_QUOTA_WARNING_MESSAGE);
      }
    },
    [showToast],
  );
  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    persistDirtyRef.current = true;
    const timer = setTimeout(() => flushLocalPersist(resumes), 400);
    return () => clearTimeout(timer);
  }, [resumes, flushLocalPersist]);
  useEffect(() => {
    const flushOnLeave = () => {
      if (persistDirtyRef.current) {
        flushLocalPersist(resumesRef.current);
      }
    };
    window.addEventListener("pagehide", flushOnLeave);
    window.addEventListener("beforeunload", flushOnLeave);
    return () => {
      window.removeEventListener("pagehide", flushOnLeave);
      window.removeEventListener("beforeunload", flushOnLeave);
      flushOnLeave();
    };
  }, [flushLocalPersist]);

  // Cross-tab real-time sync for localStorage resumes and BYOK settings
  const byokOpenRef = useRef(byokOpen);
  byokOpenRef.current = byokOpen;
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed: unknown = JSON.parse(event.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const normalized = parsed.map((item) => deepMergeResume(item));
            if (JSON.stringify(normalized) !== JSON.stringify(resumesRef.current)) {
              skipNextPersistRef.current = true;
              setResumes(normalized);
              setActiveId((prev) =>
                normalized.some((r) => r.id === prev) ? prev : (normalized[0]?.id ?? prev),
              );
            }
          }
        } catch {
          // Ignore malformed storage payload from another tab
        }
      } else if (event.key === BYOK_STORAGE_KEY) {
        const nextByok = loadByokConfig();
        setByokConfig(nextByok);
        if (!byokOpenRef.current) {
          setByokDraft(nextByok);
        }
      }
    };
    const handleByokFallback = (event: Event) => {
      const detail = (event as CustomEvent<ByokFallbackEventDetail>).detail;
      if (!detail) return;
      if (detail.kind === "model") {
        showToast(
          `${detail.primaryModel} was busy — completed automatically with ${detail.fallbackModel}`,
        );
      } else if (detail.kind === "deprecated") {
        const nextByok = loadByokConfig();
        setByokConfig(nextByok);
        if (!byokOpenRef.current) {
          setByokDraft(nextByok);
        }
        showToast(
          `${detail.primaryModel} was retired — switched automatically to ${detail.fallbackModel}`,
        );
      } else {
        showToast(
          `${detail.primaryLabel} hit high demand — completed automatically using fallback (${detail.fallbackLabel})`,
        );
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(BYOK_FALLBACK_EVENT, handleByokFallback);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(BYOK_FALLBACK_EVENT, handleByokFallback);
    };
  }, [showToast]);

  useEffect(() => {
    if (!editingSectionId) return;
    const sectionType =
      editingSectionId === "personal"
        ? "personal"
        : (activeResume?.sections?.find((s) => s.id === editingSectionId)?.kind ?? "custom");
    trackEventOncePerSession(`section:${sectionType}`, "section_edited", {
      section_type: sectionType,
    });
  }, [editingSectionId, activeResume?.sections]);

  // Account: while signed in, the resume list is saved to and loaded from the person's account.
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [accountMode, setAccountMode] = useState<"login" | "signup">("login");
  const [accountPrompt, setAccountPrompt] = useState<string | undefined>(undefined);
  const account = useResumeAccount({
    resumes,
    setResumes: setResumes as React.Dispatch<React.SetStateAction<StoredResume[]>>,
    normalize: (r) => deepMergeResume(r),
    isPristine: (r) => isUntouchedBlank(r as unknown as Parameters<typeof isUntouchedBlank>[0]),
    isPlaceholder: (r) => isUntouchedBlank(r as unknown as Parameters<typeof isUntouchedBlank>[0]),
    makeDefault: () => createBlankResume(),
    onReplaced: () => {
      setHistory({ past: [], future: [] });
      setEditingSectionId(null);
    },
    notify: showToast,
  });

  const requireLoginForDownload = useCallback(
    (format: "pdf" | "docx") => {
      if (account.user) return true;
      trackEvent("download_gate_shown", { format });
      setMobilePreviewOpen(false);
      setAccountMode("login");
      setAccountPrompt("Log in or create a free account to download your resume.");
      setAccountOpen(true);
      return false;
    },
    [account.user],
  );

  const handleDownloadPdf = useCallback(() => {
    if (!requireLoginForDownload("pdf")) return;
    trackEvent("export_completed", {
      format: "pdf",
      page_format: activeResume?.customize?.document?.pageFormat ?? "A4",
    });
    if (isDesktop || mobilePreviewOpen) {
      window.print();
      return;
    }
    setMobilePrintPending(true);
  }, [
    requireLoginForDownload,
    isDesktop,
    mobilePreviewOpen,
    activeResume?.customize?.document?.pageFormat,
  ]);

  const handleDownloadDocx = useCallback(() => {
    if (!requireLoginForDownload("docx")) return;
    try {
      const fileName = buildResumeFileName(
        activeResume?.personal?.fullName,
        activeResume?.name,
        "docx",
      );
      const bytes = generateResumeDocxBytes(activeResume);
      triggerBlobDownload(
        bytes,
        fileName,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      );
      trackEvent("export_completed", {
        format: "docx",
        page_format: activeResume?.customize?.document?.pageFormat ?? "A4",
      });
      showToast(`Downloaded ${fileName}`);
    } catch (err) {
      console.error("DOCX export failed:", err);
      showToast("Could not generate Word file. Please try again.");
    }
  }, [requireLoginForDownload, activeResume, showToast]);

  // Landing hero page: shown on a fresh visit to / until the visitor enters the studio.
  const [showLanding, setShowLanding] = useState<boolean>(() => !hasEnteredStudio());
  const handleOpenLanding = useCallback(() => {
    clearEnteredStudio();
    setStartOpen(false);
    setEditingSectionId(null);
    setShowLanding(true);
  }, []);

  // Start screen: shown until a first-time visitor has a resume of their own, and when making a new one.
  const [startOpen, setStartOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const importIntoActiveRef = useRef(false);
  const resumesRef = useRef(resumes);
  resumesRef.current = resumes;
  const onlyPlaceholder =
    resumes.length === 1 && Boolean(resumes[0] && isUntouchedBlank(resumes[0]));
  const wasStartShownRef = useRef(false);
  const startShown =
    startOpen || (onlyPlaceholder && (account.status !== "loading" || wasStartShownRef.current));
  wasStartShownRef.current = startShown;

  // Warn before closing or reloading while cloud resume sync is in flight or failing
  useEffect(() => {
    const hasUnsavedCloudWork =
      account.status === "saving" ||
      account.status === "pending" ||
      account.status === "error" ||
      account.status === "offline";
    if (!hasUnsavedCloudWork) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [account.status]);

  // Puts a resume the person just made at the front, replacing the first-visit placeholder.
  // Works from the list as it is now, so resumes loaded or edited meanwhile are kept.
  const addOwnResume = (make: (id: string, name: string) => ResumeData) => {
    const id = createUniqueId("resume");
    setResumes((prev) => {
      const kept = prev.filter((r) => !(r.id === "resume-new" && isUntouchedBlank(r)));
      return [make(id, `Resume ${kept.length + 1}`), ...kept];
    });
    setActiveId(id);
    setHistory({ past: [], future: [] });
    setView("content");
    setEditingSectionId(null);
    setStartOpen(false);
  };

  const startFromTemplate = (template: DesignTemplate) => {
    addOwnResume((id, name) => createBlankResume(id, name, true, template));
    trackEvent("resume_started", { method: "template", template_id: template.id });
    showToast(`Started a blank resume with ${template.name}`);
  };

  const pickImportFile = (intoActive: boolean) => {
    importIntoActiveRef.current = intoActive;
    importInputRef.current?.click();
  };

  const handleImportResume = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || importing) return;
    const fillId = importIntoActiveRef.current ? activeResume.id : null;
    setImporting(true);
    try {
      const text = await extractResumeText(file);
      let parsed = parseResumeTextLocally(text);
      let usedAiFallback = false;
      if (isLocalParseWeak(parsed) && isByokConfigured(byokConfig)) {
        try {
          const aiParsed = await callByokAI({
            config: byokConfig,
            systemPrompt: IMPORT_RESUME_AI_SYSTEM_PROMPT,
            prompt: text.slice(0, RESUME_AI_MAX_PROMPT_CHARS),
            expectJson: true,
          });
          if (aiParsed && typeof aiParsed === "object") {
            parsed = aiParsed as ImportedResume;
            usedAiFallback = true;
          }
        } catch (aiErr) {
          console.warn("BYOK AI import fallback failed, using local parse:", aiErr);
        }
      }
      const content = importedToContent(parsed, createUniqueId("imp"));
      const importedPersonal = content.personal as unknown as ResumePersonal;
      const importedSections = content.sections as unknown as ResumeSection[];
      if (!importedPersonal.fullName && importedSections.length === 0) {
        throw new ResumeImportError("No resume content was found in this file.");
      }
      const target = fillId ? resumesRef.current.find((r) => r.id === fillId) : null;
      const fileName = file.name
        .replace(/\.[^.]+$/, "")
        .trim()
        .slice(0, 60);
      const asNew = (id: string, name: string): ResumeData => ({
        ...createBlankResume(id, fileName || name, true),
        personal: importedPersonal,
        sections: importedSections,
      });
      let importedResumeId = fillId;
      if (target && target.started === true && isEmptyResume(target)) {
        const newId = createUniqueId("resume");
        setResumes((prev) => {
          const current = prev.find((r) => r.id === fillId);
          if (!current || !isEmptyResume(current)) {
            importedResumeId = newId;
            return [asNew(newId, `Resume ${prev.length + 1}`), ...prev];
          }
          return prev.map((r) =>
            r.id === fillId
              ? {
                  ...r,
                  personal: { ...importedPersonal, photo: r.personal.photo },
                  sections: importedSections,
                  updatedAt: new Date().toISOString(),
                }
              : r,
          );
        });
        setEditingSectionId(null);
      } else {
        addOwnResume(asNew);
      }
      setLastImportedSource({
        resumeId: importedResumeId,
        fileName: file.name,
        text,
        usedAi: usedAiFallback,
      });
      setAddSectionOpen(false);
      const isDocxImport = /\.docx$/i.test(file.name);
      trackEvent("resume_started", { method: isDocxImport ? "import_docx" : "import_pdf" });
      showToast(
        usedAiFallback
          ? "Resume imported using your BYOK AI key."
          : "Resume imported offline (no AI used). Review details or re-parse with your AI key anytime.",
      );
    } catch (error) {
      console.error("resume import failed", error);
      showToast(
        error instanceof ResumeImportError
          ? error.message
          : "This file could not be imported. Please try again.",
      );
    } finally {
      setImporting(false);
    }
  };

  const handleReparseImportedWithAi = async () => {
    if (!lastImportedSource?.text || reparsingWithAi) return;
    if (!isByokConfigured(byokConfig)) {
      setView("ai");
      setByokOpen(true);
      showToast("Add your own API key in API Settings (BYOK) to re-parse with AI.");
      return;
    }
    setReparsingWithAi(true);
    try {
      const aiParsed = await callByokAI({
        config: byokConfig,
        systemPrompt: IMPORT_RESUME_AI_SYSTEM_PROMPT,
        prompt: lastImportedSource.text.slice(0, RESUME_AI_MAX_PROMPT_CHARS),
        expectJson: true,
      });
      const content = importedToContent(aiParsed as ImportedResume, createUniqueId("ai"));
      const importedPersonal = content.personal as unknown as ResumePersonal;
      const importedSections = content.sections as unknown as ResumeSection[];
      if (!importedPersonal.fullName && importedSections.length === 0) {
        throw new Error("AI could not extract resume content from the text.");
      }
      updateActiveResume((r) => ({
        ...r,
        personal: { ...importedPersonal, photo: r.personal.photo },
        sections: importedSections,
      }));
      setLastImportedSource((prev) => (prev ? { ...prev, usedAi: true } : null));
      showToast("Re-parsed resume using your BYOK AI key (Cmd/Ctrl+Z to undo).");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "AI re-parse failed.");
    } finally {
      setReparsingWithAi(false);
    }
  };

  // Conflict review opens by itself when a resume turns out to be changed on two devices.
  const [conflictOpen, setConflictOpen] = useState(false);
  const conflictCount = account.conflicts.length;
  useEffect(() => {
    setConflictOpen(conflictCount > 0);
  }, [conflictCount]);

  // Plain-language facts about a resume, so two versions can be compared side by side.
  const describeResume = (raw: StoredResume) => {
    const r = raw as Partial<ResumeData>;
    const plain = (text: string | null | undefined) =>
      parseInlineMarks(String(text || ""))
        .map((run) => run.text)
        .join("")
        .replace(/\s+/g, " ")
        .trim();
    const short = (text: string) => (text.length > 160 ? `${text.slice(0, 160)}…` : text);
    const p = (r.personal || {}) as Partial<ResumePersonal>;
    const facts = [
      { id: "name", label: "Resume name", value: r.name || "", key: r.name || "" },
      {
        id: "personal",
        label: "Personal details",
        value: [p.fullName, p.title, p.email, p.phone, p.location].filter(Boolean).join(" · "),
        key: JSON.stringify(p),
      },
    ];
    (r.sections || []).forEach((s) => {
      let value = "";
      if (s.type === "summary") value = short(plain(s.summaryText));
      else if (Array.isArray(s.skills))
        value = s.skills
          .map((g) => g.group)
          .filter(Boolean)
          .join(" · ");
      else if (Array.isArray(s.items)) {
        value = s.items
          .map((i) =>
            [i.role, i.title, i.name, i.degree, i.org, i.school, i.issuer]
              .filter(Boolean)
              .slice(0, 2)
              .join(", "),
          )
          .filter(Boolean)
          .join(" · ");
      }
      const count = (s.items || s.skills || []).length;
      facts.push({
        id: s.id,
        label: s.title || "Section",
        value: value || (count ? `${count} entries` : "Empty"),
        key: JSON.stringify(s),
      });
    });
    facts.push({
      id: "design",
      label: "Design and layout",
      value: "Template, fonts, colours or spacing",
      key: JSON.stringify(r.customize || {}),
    });
    return facts;
  };

  const activeResumeRef = useRef(activeResume);
  activeResumeRef.current = activeResume;
  const historyRef = useRef(history);
  historyRef.current = history;
  const historyCoalesceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetHistoryCoalesce = useCallback(() => {
    if (historyCoalesceTimerRef.current !== null) {
      clearTimeout(historyCoalesceTimerRef.current);
      historyCoalesceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    resetHistoryCoalesce();
    return resetHistoryCoalesce;
  }, [activeId, resetHistoryCoalesce]);

  const updateActiveResume = useCallback(
    (updater: ResumeData | ((prev: ResumeData) => ResumeData), recordHistory = true) => {
      const targetId = activeResumeRef.current.id;
      if (recordHistory) {
        const snapshot = resumesRef.current.find((r) => r.id === targetId);
        if (snapshot && historyCoalesceTimerRef.current === null) {
          const prevHistory = historyRef.current;
          const nextHistory = { past: [...prevHistory.past.slice(-39), snapshot], future: [] };
          historyRef.current = nextHistory;
          setHistory(nextHistory);
        }
        if (historyCoalesceTimerRef.current !== null) {
          clearTimeout(historyCoalesceTimerRef.current);
        }
        historyCoalesceTimerRef.current = setTimeout(() => {
          historyCoalesceTimerRef.current = null;
        }, 500);
      }
      setResumes((prev) =>
        prev.map((r) => {
          if (r.id !== targetId) return r;
          const next = typeof updater === "function" ? updater(r) : updater;
          return { ...next, updatedAt: new Date().toISOString() };
        }),
      );
    },
    [],
  );

  const handleUndo = useCallback(() => {
    const h = historyRef.current;
    if (h.past.length === 0) return;
    const previous = h.past[h.past.length - 1];
    if (!previous) return;
    resetHistoryCoalesce();
    const current = activeResumeRef.current;
    const nextHistory = { past: h.past.slice(0, -1), future: [current, ...h.future.slice(0, 39)] };
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    setResumes((prev) => prev.map((r) => (r.id === current.id ? previous : r)));
  }, [resetHistoryCoalesce]);

  const handleRedo = useCallback(() => {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    const next = h.future[0];
    if (!next) return;
    resetHistoryCoalesce();
    const current = activeResumeRef.current;
    const nextHistory = { past: [...h.past, current], future: h.future.slice(1) };
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    setResumes((prev) => prev.map((r) => (r.id === current.id ? next : r)));
  }, [resetHistoryCoalesce]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
        )
          return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const experienceEntries = useMemo<ExperienceEntryOption[]>(() => {
    const list: ExperienceEntryOption[] = [];
    activeResume.sections.forEach((sec) => {
      if (
        (sec.type === "experience" || sec.type === "internship") &&
        isSectionVisible(sec) &&
        sec.items
      ) {
        sec.items.filter(isSubheadingVisible).forEach((it) => {
          list.push({
            key: `${sec.id}::${it.id}`,
            secId: sec.id,
            itemId: it.id,
            label: `${it.role || "Untitled Role"} — ${it.org || "Company"}`,
            description: it.description || "",
            role: it.role,
            org: it.org,
          });
        });
      }
    });
    return list;
  }, [activeResume.sections]);

  useEffect(() => {
    const firstEntry = experienceEntries[0];
    if (firstEntry && !experienceEntries.some((e) => e.key === selectedEntryKey)) {
      setSelectedEntryKey(firstEntry.key);
    }
  }, [experienceEntries, selectedEntryKey]);

  // Fonts beyond the starting set are fetched the first time a resume or a preview uses them.
  useEffect(() => {
    resumes.forEach((r) => {
      ensureFontLoaded(r?.customize?.font?.body);
      ensureFontLoaded(r?.customize?.font?.name);
    });
    ensureFontLoaded(fontPreview?.body);
    ensureFontLoaded(fontPreview?.name);
  }, [resumes, fontPreview]);

  const patchCustomize = (sectionKey: keyof ResumeCustomize, patchObj: unknown) => {
    updateActiveResume((r) => {
      const current = r.customize[sectionKey];
      return {
        ...r,
        customize: {
          ...r.customize,
          [sectionKey]:
            patchObj !== null &&
            typeof patchObj === "object" &&
            !Array.isArray(patchObj) &&
            current !== null &&
            typeof current === "object"
              ? {
                  ...(current as Record<string, unknown>),
                  ...(patchObj as Record<string, unknown>),
                }
              : patchObj,
        },
      };
    });
  };

  // Multi-resume operations
  // A new resume starts on the start screen: pick a template or import a file.
  const createNewResume = () => {
    setStartOpen(true);
  };

  const duplicateResume = (targetId = activeResume.id) => {
    const src = resumes.find((r) => r.id === targetId);
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src)) as ResumeData;
    copy.id = createUniqueId("resume");
    copy.name = `${src.name} (Copy)`;
    copy.updatedAt = new Date().toISOString();
    setResumes((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    setMoreMenuOpen(false);
    showToast("Resume duplicated");
  };

  const deleteResume = (targetId: string) => {
    setConfirmState({
      title: "Delete Resume?",
      message: account.user
        ? "This will permanently remove this resume from your account."
        : "This will permanently remove this resume from your browser storage.",
      onConfirm: () => {
        const remaining = deleteResumeFromList(resumesRef.current, targetId, () =>
          createBlankResume(),
        );
        setResumes(remaining);
        if (activeId === targetId && remaining[0]) setActiveId(remaining[0].id);
        setHistory({ past: [], future: [] });
        setEditingSectionId(null);
        setConfirmState(null);
        showToast("Resume deleted");
      },
    });
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(activeResume, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeResume.name.replace(/\s+/g, "_").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMoreMenuOpen(false);
    trackEvent("export_completed", {
      format: "json",
      page_format: activeResume?.customize?.document?.pageFormat ?? "A4",
    });
    showToast("Exported JSON backup");
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rawText = typeof ev.target?.result === "string" ? ev.target.result : "";
        const parsed: unknown = JSON.parse(rawText);
        if (!isValidResumeJson(parsed)) {
          showToast("That file does not look like a valid Resume Typeset JSON backup.");
          return;
        }
        const imported = deepMergeResume({
          ...(parsed as Partial<ResumeData>),
          id: createUniqueId("resume"),
        });
        setResumes((prev) => [imported, ...prev]);
        setActiveId(imported.id);
        setView("content");
        setEditingSectionId(null);
        trackEvent("resume_started", { method: "import_json" });
        showToast(`Imported "${imported.name}"`);
      } catch {
        showToast("Could not parse JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
    setMoreMenuOpen(false);
  };

  const resetToSample = () => {
    setMoreMenuOpen(false);
    setConfirmState({
      title: "Reset to Sample Resume?",
      message:
        "This will replace the active resume content and styling with a fresh MIT/Harvard-style sample resume.",
      onConfirm: () => {
        const fresh = createSampleResume(
          activeResume.id,
          activeResume.name,
          activeResume.personal?.fullName,
        );
        updateActiveResume(fresh);
        setConfirmState(null);
        showToast(`Loaded sample resume: ${fresh.personal.fullName}`);
      },
    });
  };

  const scrollToCustomize = (id: string) => {
    setActiveCustomizeNav(id);
    trackEventOncePerSession(`customize:${id}`, "customize_used", { panel: id });
    const el = document.getElementById(`cust-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openCustomizeAt = (id: string) => {
    setView("customize");
    setActiveCustomizeNav(id);
    trackEventOncePerSession(`customize:${id}`, "customize_used", { panel: id });
    if (typeof requestAnimationFrame !== "undefined") {
      requestAnimationFrame(() => {
        const el = document.getElementById(`cust-${id}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const patchSectionOptions = (sectionId: string, patch: Partial<SectionOptions>) => {
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.id === sectionId ? { ...s, options: { ...(s.options || {}), ...patch } } : s,
      ),
    }));
  };

  const addNewSection = (option: Parameters<typeof buildSection>[0]) => {
    const built = buildSection(option, createUniqueId("sec")) as unknown as ResumeSection;
    const newSec: ResumeSection =
      (option.id === "interests" || option.id === "languages") && built.skills?.[0]
        ? { ...built, skills: [{ ...built.skills[0], group: "" }] }
        : built;
    const firstSubheadingId =
      newSec.type === "summary"
        ? SUMMARY_SUBHEADING_ID
        : newSec.type === "skills"
          ? (newSec.skills?.[0]?.id ?? null)
          : (newSec.items?.[0]?.id ?? null);
    updateActiveResume((r) => ({ ...r, sections: [...r.sections, newSec] }));
    setAddSectionOpen(false);
    pendingSubheadingRef.current = firstSubheadingId;
    setEditingSectionId(newSec.id);
    showToast(`Added ${newSec.title} section`);
  };

  const pruneEmptyEditingSubheading = (): boolean => {
    if (!editingSubheadingId || !editingSectionId) return false;
    const sec = activeResume.sections.find((s) => s.id === editingSectionId);
    if (!sec) return false;
    const plainText = (v: string | null | undefined) =>
      parseInlineMarks(v || "")
        .map((run) => run.text)
        .join("")
        .trim();
    let removedEmptySection = false;
    if (sec.type === "summary") {
      if (plainText(sec.summaryText) === "") {
        updateActiveResume((r) => ({
          ...r,
          sections: r.sections.filter((s) => s.id !== sec.id),
        }));
        removedEmptySection = true;
      }
    } else if (sec.type === "skills") {
      const target = (sec.skills || []).find((g) => g.id === editingSubheadingId);
      const isEmpty = target && !target.group?.trim() && plainText(target.items) === "";
      if (isEmpty) {
        const remaining = (sec.skills || []).filter((g) => g.id !== editingSubheadingId);
        if (remaining.length === 0) {
          updateActiveResume((r) => ({
            ...r,
            sections: r.sections.filter((s) => s.id !== sec.id),
          }));
          removedEmptySection = true;
        } else {
          updateActiveResume((r) => ({
            ...r,
            sections: r.sections.map((s) => (s.id === sec.id ? { ...s, skills: remaining } : s)),
          }));
        }
      }
    } else {
      const target = (sec.items || []).find((it) => it.id === editingSubheadingId);
      const isEmpty =
        target &&
        !target.role?.trim() &&
        !target.org?.trim() &&
        !target.location?.trim() &&
        !target.startDate?.trim() &&
        !target.endDate?.trim() &&
        plainText(target.description) === "";
      if (isEmpty) {
        const remaining = (sec.items || []).filter((it) => it.id !== editingSubheadingId);
        if (remaining.length === 0) {
          updateActiveResume((r) => ({
            ...r,
            sections: r.sections.filter((s) => s.id !== sec.id),
          }));
          removedEmptySection = true;
        } else {
          updateActiveResume((r) => ({
            ...r,
            sections: r.sections.map((s) => (s.id === sec.id ? { ...s, items: remaining } : s)),
          }));
        }
      }
    }
    return removedEmptySection;
  };

  const closeCurrentEditor = () => {
    if (headingEditorOpen) {
      setHeadingEditorOpen(false);
      return;
    }
    if (editingSubheadingId && editingSectionId) {
      const removedEmptySection = pruneEmptyEditingSubheading();
      setEditingSubheadingId(null);
      if (removedEmptySection) setEditingSectionId(null);
      return;
    }
    setEditingSectionId(null);
  };

  const handleSwitchView = (nextView: StudioView) => {
    fromPopStateRef.current = false;
    if (editingSubheadingId && editingSectionId) {
      pruneEmptyEditingSubheading();
    }
    if (headingEditorOpen) setHeadingEditorOpen(false);
    if (editingSubheadingId !== null) setEditingSubheadingId(null);
    if (editingSectionId !== null) setEditingSectionId(null);
    if (nextView !== "ai" && aiHubScreen !== "home") {
      setAiHubScreen("home");
    }
    setView(nextView);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const processed = await processResumePhoto(file);
      updateActiveResume((r) => ({ ...r, personal: { ...r.personal, photo: processed.dataUrl } }));
      showToast("Photo uploaded");
    } catch (err) {
      showToast(
        err instanceof ResumePhotoError
          ? err.message
          : "Could not process that image. Please try a JPG, PNG, or WebP photo.",
      );
    }
  };

  // AI Actions
  const saveByokSettings = async () => {
    if (byokSaving) return;
    setByokSaving(true);
    setByokTestStatus(null);
    try {
      const result = await testByokConnection(byokDraft);
      saveByokConfig(byokDraft);
      setByokConfig(byokDraft);
      setByokTestStatus({ type: "success", message: result.message });
      showToast(result.message);
      setByokOpen(false);
    } catch (err) {
      setByokTestStatus({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Connection test failed. Please check your API key and model.",
      });
    } finally {
      setByokSaving(false);
    }
  };

  const runJdMatch = async () => {
    if (!jdText.trim()) {
      setJdError("Please paste a job description first.");
      return;
    }
    setJdError("");
    setJdLoading(true);
    try {
      const schema = {
        type: "OBJECT",
        properties: {
          score: { type: "INTEGER" },
          matchedKeywords: { type: "ARRAY", items: { type: "STRING" } },
          missingKeywords: { type: "ARRAY", items: { type: "STRING" } },
          recommendations: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["score", "matchedKeywords", "missingKeywords", "recommendations"],
      };
      const res = await callGeminiAPI({
        systemPrompt:
          "You are an expert ATS recruiter and resume strategist. Analyze the resume against the job description objectively.",
        prompt: `RESUME:\n${serializeResumeForAI(activeResume)}\n\nJOB DESCRIPTION:\n${jdText}\n\nReturn an ATS match score (0-100), up to 10 matched keywords, up to 10 missing high-impact keywords, and exactly 4 concise tailoring recommendations.`,
        jsonSchema: schema,
        byokConfig,
        tool: "jd_matcher",
      });
      setJdResult(res as JdMatchResult);
    } catch (err) {
      setJdError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setJdLoading(false);
    }
  };

  const addKeywordToSkills = (keyword: string) => {
    updateActiveResume((r) => {
      const hasSkillsSec = r.sections.some((s) => s.type === "skills");
      if (!hasSkillsSec) {
        return {
          ...r,
          sections: [
            ...r.sections,
            {
              id: createUniqueId("sec-skills"),
              type: "skills",
              title: "Skills",
              visible: true,
              column: "sidebar",
              skills: [
                { id: createUniqueId("sk"), group: "Core Skills", items: keyword, visible: true },
              ],
            },
          ],
        };
      }
      return {
        ...r,
        sections: r.sections.map((s) => {
          if (s.type !== "skills") return s;
          const groups =
            s.skills && s.skills.length > 0
              ? [...s.skills]
              : [{ id: createUniqueId("sk"), group: "Core Skills", items: "", visible: true }];
          const firstGroup = groups[0] ?? {
            id: createUniqueId("sk"),
            group: "Core Skills",
            items: "",
            visible: true,
          };
          const existing = (firstGroup.items || "")
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
          if (!existing.some((x) => x.toLowerCase() === keyword.toLowerCase()))
            existing.push(keyword);
          groups[0] = { ...firstGroup, items: existing.join(", "), visible: true };
          return { ...s, visible: true, skills: groups };
        }),
      };
    });
    showToast(`Added "${keyword}" to Skills`);
  };

  const runBulletPolisher = async () => {
    const entry = experienceEntries.find((e) => e.key === selectedEntryKey);
    if (!entry || !entry.description.trim()) {
      setBulletError("Select an experience entry with existing bullets to rewrite.");
      return;
    }
    setBulletError("");
    setBulletLoading(true);
    try {
      const text = await callGeminiAPI({
        systemPrompt:
          'You are an executive resume writer. Rewrite resume bullets using strong action verbs, quantified impact, and **bold** markdown around key metrics. Return ONLY bullet lines starting with "• ".',
        prompt: `Role: ${entry.role} at ${entry.org}\nTone: ${bulletTone}\n${bulletTargetRole ? `Target Role: ${bulletTargetRole}\n` : ""}\nOriginal Bullets:\n${entry.description}`,
        byokConfig,
        tool: "bullet_polisher",
      });
      setBulletResult(String(text).trim());
      setBulletUndoSnapshot(null);
    } catch (err) {
      setBulletError(err instanceof Error ? err.message : "Could not rewrite bullets.");
    } finally {
      setBulletLoading(false);
    }
  };

  const applyPolishedBullets = () => {
    const entry = experienceEntries.find((e) => e.key === selectedEntryKey);
    if (!entry || !bulletResult.trim()) return;
    if (bulletUndoSnapshot?.key !== entry.key) {
      setBulletUndoSnapshot({ key: entry.key, prevDescription: entry.description });
    }
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.id === entry.secId
          ? {
              ...s,
              items: (s.items || []).map((it) =>
                it.id === entry.itemId ? { ...it, description: bulletResult.trim() } : it,
              ),
            }
          : s,
      ),
    }));
    showToast("Applied polished bullets");
  };

  const undoPolishedBullets = () => {
    if (!bulletUndoSnapshot) return;
    const entry = experienceEntries.find((e) => e.key === bulletUndoSnapshot.key);
    if (!entry) return;
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.id === entry.secId
          ? {
              ...s,
              items: (s.items || []).map((it) =>
                it.id === entry.itemId
                  ? { ...it, description: bulletUndoSnapshot.prevDescription }
                  : it,
              ),
            }
          : s,
      ),
    }));
    setBulletUndoSnapshot(null);
    showToast("Restored original bullets");
  };

  const runSummaryGenerator = async () => {
    setSummaryError("");
    setSummaryLoading(true);
    try {
      const schema = {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { style: { type: "STRING" }, text: { type: "STRING" } },
          required: ["style", "text"],
        },
      };
      const res = await callGeminiAPI({
        systemPrompt:
          "You are an expert resume writer. Generate 3 distinct professional summaries (Concise, Impact-Driven, Executive) based strictly on the resume. Use **bold** markdown for key metrics.",
        prompt: `RESUME:\n${serializeResumeForAI(activeResume)}\n${summaryFocus ? `\nTarget Role / Focus: ${summaryFocus}` : ""}\n\nReturn 3 variations as a JSON array of { "style": string, "text": string }.`,
        jsonSchema: schema,
        byokConfig,
        tool: "summary_generator",
      });
      setSummaryResults(Array.isArray(res) ? (res as SummaryVariation[]) : []);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : "Could not generate summaries.");
    } finally {
      setSummaryLoading(false);
    }
  };

  const applySummaryText = (text: string) => {
    updateActiveResume((r) => {
      const hasSummary = r.sections.some((s) => s.type === "summary");
      if (!hasSummary) {
        return {
          ...r,
          sections: [
            {
              id: createUniqueId("sec-summary"),
              type: "summary",
              title: "Summary",
              visible: true,
              column: "main",
              summaryText: text,
              summaryVisible: true,
            },
            ...r.sections,
          ],
        };
      }
      return {
        ...r,
        sections: r.sections.map((s) =>
          s.type === "summary"
            ? { ...s, summaryText: text, visible: true, summaryVisible: true }
            : s,
        ),
      };
    });
    showToast("Summary updated on resume");
  };

  const runResumeAudit = async () => {
    setAuditError("");
    setAuditLoading(true);
    try {
      const schema = {
        type: "OBJECT",
        properties: {
          grade: { type: "STRING" },
          verdict: { type: "STRING" },
          strengths: { type: "ARRAY", items: { type: "STRING" } },
          fixes: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["grade", "verdict", "strengths", "fixes"],
      };
      const res = await callGeminiAPI({
        systemPrompt: "You are a senior hiring manager conducting a candid resume audit.",
        prompt: `Audit this resume:\n${serializeResumeForAI(activeResume)}\n\nReturn a JSON object with keys: grade, verdict (1-2 sentences), strengths (3-4 strings), and fixes (4-5 strings).`,
        jsonSchema: schema,
        byokConfig,
        tool: "resume_audit",
      });
      setAuditResult(res as AuditResult);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Audit failed.");
    } finally {
      setAuditLoading(false);
    }
  };

  const runCoverLetter = async () => {
    if (!coverCompany.trim() && !coverJd.trim()) {
      setCoverError("Enter a company name or paste a job description.");
      return;
    }
    setCoverError("");
    setCoverLoading(true);
    setCopiedCover(false);
    try {
      const modeInstruction =
        coverMode === "full"
          ? "Write a tailored 3-paragraph cover letter (220-280 words) connecting the candidate’s top quantified achievements to the role."
          : "Write a punchy, personalized LinkedIn / recruiter outreach message (under 110 words) with a clear call to action.";
      const text = await callGeminiAPI({
        systemPrompt: `You are a career coach. ${modeInstruction}`,
        prompt: `RESUME:\n${serializeResumeForAI(activeResume)}\n\nCOMPANY: ${coverCompany || "Target Company"}\nJD:\n${coverJd || "Not provided"}`,
        byokConfig,
        tool: "cover_letter",
      });
      setCoverResult(String(text).trim());
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setCoverLoading(false);
    }
  };

  const runInlinePolish = async (
    secId: string,
    itemId: string,
    currentText: string | null | undefined,
    contextLabel: string,
  ) => {
    let sourceText = currentText || "";
    if (sourceText.startsWith("@resume-rich:"))
      sourceText = parseInlineMarks(sourceText)
        .map((run) => run.text)
        .join("");
    if (!sourceText.trim()) {
      showToast("Add some text first before polishing with AI");
      return;
    }
    const loadKey = `${secId}-${itemId}`;
    setInlineAiLoadingId(loadKey);
    try {
      const isSummary = itemId === "summary";
      const polished = String(
        await callGeminiAPI({
          systemPrompt: isSummary
            ? "Tighten and elevate this professional summary for maximum impact, using **bold** around key metrics. Return ONLY the improved paragraph."
            : 'Improve these resume bullets with strong action verbs and **bold** around key metrics. Return ONLY bullet lines starting with "• ".',
          prompt: `Context: ${contextLabel}\n\nOriginal:\n${sourceText}`,
          byokConfig,
          tool: "inline_polish",
        }),
      ).trim();
      updateActiveResume((r) => ({
        ...r,
        sections: r.sections.map((s) => {
          if (s.id !== secId) return s;
          if (isSummary)
            return { ...s, summaryText: polished, visible: true, summaryVisible: true };
          return {
            ...s,
            items: (s.items || []).map((it) =>
              it.id === itemId ? { ...it, description: polished } : it,
            ),
          };
        }),
      }));
      showToast("Polished with AI! (Cmd/Ctrl+Z to undo)");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "AI polish failed");
    } finally {
      setInlineAiLoadingId(null);
    }
  };

  const c = activeResume.customize;
  const activeTemplatePatch = useMemo<Partial<TemplatePatch>>(
    () => DESIGN_TEMPLATES.find((t) => t.id === c.template)?.patch || {},
    [c.template],
  );
  const sliderDefaults = useMemo(
    () => ({
      fontSize: { ...DEFAULT_CUSTOMIZE.fontSize, ...(activeTemplatePatch.fontSize || {}) },
      spacing: { ...DEFAULT_CUSTOMIZE.spacing, ...(activeTemplatePatch.spacing || {}) },
      photo: { ...DEFAULT_CUSTOMIZE.photo, ...(activeTemplatePatch.photo || {}) },
    }),
    [activeTemplatePatch],
  );
  // A font being pointed at is shown on the resume without being saved.
  const shownResume = fontPreview
    ? { ...activeResume, customize: { ...c, font: { ...c.font, ...fontPreview } } }
    : activeResume;

  const computeFitZoom = useCallback(() => {
    const el = previewPaneRef.current;
    if (!el || el.clientWidth <= 0) return null;
    const styles = typeof window !== "undefined" ? window.getComputedStyle(el) : null;
    const padX = styles
      ? (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0)
      : 48;
    const availableWidth = Math.max(0, el.clientWidth - padX - 16);
    const pageWidthPx = (c.document.pageFormat === "Letter" ? 215.9 : 210) * MM_TO_PX;
    if (availableWidth <= 0 || pageWidthPx <= 0) return null;
    return Math.max(0.4, Math.min(1, +(availableWidth / pageWidthPx).toFixed(2)));
  }, [c.document.pageFormat]);

  useEffect(() => {
    if (!isDesktop || view === "overview") return;
    const el = previewPaneRef.current;
    if (!el) return;
    const applyFit = () => {
      if (!isAutoFit) return;
      const next = computeFitZoom();
      if (next !== null) setZoom(next);
    };
    applyFit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(applyFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDesktop, view, isAutoFit, computeFitZoom]);

  // Integrate nested editor sub-views and overlays with Browser Back
  useModalHistory(
    view === "content" && editingSectionId !== null,
    () => setEditingSectionId(null),
    "studio-section",
  );
  useModalHistory(
    view === "content" && editingSectionId !== null && editingSubheadingId !== null,
    () => closeCurrentEditor(),
    "studio-subheading",
  );
  useModalHistory(
    view === "content" && editingSectionId !== null && headingEditorOpen,
    () => setHeadingEditorOpen(false),
    "studio-heading",
  );
  useModalHistory(
    view === "ai" && aiHubScreen === "tool",
    () => setAiHubScreen("home"),
    "studio-ai-tool",
  );
  useModalHistory(startOpen && !onlyPlaceholder, () => setStartOpen(false), "studio-start-screen");
  useModalHistory(
    isDesktop && desktopLightboxOpen,
    () => setDesktopLightboxOpen(false),
    "desktop-lightbox",
  );
  useModalHistory(
    byokOpen,
    () => {
      setByokDraft(byokConfig);
      setByokTestStatus(null);
      setByokOpen(false);
    },
    "byok-settings",
  );

  useEffect(() => {
    if (!desktopLightboxOpen) return;
    const updateLightboxZoom = () => {
      const pageWidthPx = (c.document.pageFormat === "Letter" ? 215.9 : 210) * MM_TO_PX;
      const maxW = Math.max(320, window.innerWidth - 112);
      setLightboxZoom(Math.max(0.5, Math.min(1.18, +(maxW / pageWidthPx).toFixed(2))));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDesktopLightboxOpen(false);
    };
    updateLightboxZoom();
    window.addEventListener("resize", updateLightboxZoom);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", updateLightboxZoom);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [desktopLightboxOpen, c.document.pageFormat]);

  if (showLanding) {
    return (
      <>
        <input
          ref={importInputRef}
          type="file"
          accept={IMPORT_ACCEPT}
          onChange={handleImportResume}
          className="hidden"
          data-testid="import-resume-input"
        />
        <LandingHero
          templates={DESIGN_TEMPLATES}
          renderPreview={(tpl) => <ResumePreview resume={templateSample(tpl)} printable={false} />}
          onStartResume={() => {
            trackEvent("landing_cta_clicked", {
              cta: onlyPlaceholder ? "start_free" : "open_resumes",
            });
            markEnteredStudio();
            setShowLanding(false);
          }}
          onBrowseTemplates={() => {
            trackEvent("landing_cta_clicked", { cta: "browse_templates" });
            markEnteredStudio();
            setShowLanding(false);
            setStartOpen(true);
          }}
          onPickTemplate={(tpl) => {
            trackEvent("landing_cta_clicked", { cta: "browse_templates" });
            markEnteredStudio();
            setShowLanding(false);
            startFromTemplate(tpl);
          }}
          onImportResume={() => {
            trackEvent("landing_cta_clicked", { cta: "import" });
            pickImportFile(false);
            markEnteredStudio();
            setShowLanding(false);
          }}
          importing={importing}
          userName={account.user ? account.user.name || account.user.email : null}
          hasExistingResumes={!onlyPlaceholder}
          onLogin={() => {
            setAccountMode("login");
            setAccountOpen(true);
          }}
          onSignup={() => {
            setAccountMode("signup");
            setAccountOpen(true);
          }}
        />
        <AccountDialog
          open={accountOpen}
          onOpenChange={(open) => {
            setAccountOpen(open);
            if (!open) setAccountPrompt(undefined);
          }}
          initialMode={accountMode}
          prompt={accountPrompt}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF8F6] text-[#18152B] flex flex-col font-sans">
      <style>{`

        [data-pb-push] { margin-top: var(--pb-push) !important; }
        .pb-sheet { box-shadow: 0 12px 32px -14px rgba(24, 21, 43, 0.28), 0 1px 4px rgba(24, 21, 43, 0.06); }
        @media print { .pb-sheet { box-shadow: none !important; } }
        @media (min-width: 1024px) { .editor-panel { zoom: 1.12; height: calc(100% / 1.12); } }
        .thin-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .thin-scroll::-webkit-scrollbar-track { background: transparent; }
        .thin-scroll::-webkit-scrollbar-thumb { background: #d6d3d1; border-radius: 999px; }
        .thin-scroll::-webkit-scrollbar-thumb:hover { background: #a8a29e; }

        @media print {
          @page { margin: 0; size: ${activeResume?.customize?.document?.pageFormat === "Letter" ? "letter" : "A4"}; }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          /* Collapse every sibling and overlay that does not contain #resume-print-area so nothing creates a blank leading page. */
          body:has(#resume-print-area) *:not(#resume-print-area):not(#resume-print-area *):not(:has(#resume-print-area)) {
            display: none !important;
          }
          /* Flatten all ancestors of #resume-print-area (modals, flex shells, min-h-screen wrappers) to zero-offset blocks. */
          body:has(#resume-print-area) *:has(#resume-print-area) {
            display: block !important;
            position: static !important;
            inset: auto !important;
            width: auto !important;
            max-width: none !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            background: #ffffff !important;
            box-shadow: none !important;
            overflow: visible !important;
            transform: none !important;
            opacity: 1 !important;
            visibility: visible !important;
          }
          .no-print, #resume-print-area .no-print { display: none !important; }
          #lovable-badge, [id*="lovable-badge"], [class*="lovable-badge"],
          a[href*="lovable.dev"]:not(#resume-print-area *), a[href*="lovable.app"]:not(#resume-print-area *) { display: none !important; }
          #resume-print-area {
            visibility: visible !important;
            transform: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            --pb-gap: 0px !important;
            min-height: 0 !important;
            height: calc(var(--pb-pages) * var(--pb-page-h) - 0.5mm) !important;
            overflow: hidden !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportJSON}
        className="hidden"
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />
      <input
        ref={importInputRef}
        type="file"
        accept={IMPORT_ACCEPT}
        onChange={handleImportResume}
        className="hidden"
        data-testid="import-resume-input"
      />

      {startShown && (
        <StartScreen
          templates={DESIGN_TEMPLATES}
          renderPreview={(tpl) => <ResumePreview resume={templateSample(tpl)} printable={false} />}
          onPick={startFromTemplate}
          onImport={() => pickImportFile(false)}
          importing={importing}
          userName={account.user ? account.user.name || account.user.email : null}
          onLogin={() => {
            setAccountMode("login");
            setAccountOpen(true);
          }}
          onSignup={() => {
            setAccountMode("signup");
            setAccountOpen(true);
          }}
          onOpenSettings={() => setAccountSettingsOpen(true)}
          onLogout={account.signOut}
          onLogoClick={handleOpenLanding}
          {...(!onlyPlaceholder ? { onClose: () => setStartOpen(false) } : {})}
        />
      )}

      {/* MOBILE CONDENSED HEADER + FIXED BOTTOM ACTION BAR (<lg) */}
      {view !== "overview" && (
        <MobileEditorBars
          view={view}
          onChangeView={handleSwitchView}
          activeResume={activeResume}
          resumes={resumes}
          onSelectResume={(id) => {
            setActiveId(id);
            setHistory({ past: [], future: [] });
          }}
          onRenameActive={() => {
            setRenamingId(activeResume.id);
            setRenameDraft(activeResume.name);
          }}
          onCreateNew={createNewResume}
          onDuplicate={() => duplicateResume(activeResume.id)}
          onExportJson={exportJSON}
          onImportJson={() => fileInputRef.current?.click()}
          onResetToSample={resetToSample}
          onDownload={handleDownloadPdf}
          onDownloadDocx={handleDownloadDocx}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          onOpenPreview={() => setMobilePreviewOpen(true)}
          previewButtonRef={previewButtonRef}
          keyboardOpen={keyboardOpen}
          userLabel={account.user ? account.user.name || account.user.email : null}
          onOpenAccount={() => {
            setAccountMode("login");
            setAccountOpen(true);
          }}
          onOpenSettings={() => setAccountSettingsOpen(true)}
          onLogout={account.signOut}
        />
      )}

      {/* DESKTOP TOP NAVIGATION BAR (lg+ only; preserves exact desktop experience) */}
      {view !== "overview" && (
        <header className="no-print hidden lg:flex sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-[#ECE7E4] px-4 sm:px-6 items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => handleSwitchView("overview")}
              aria-label="Overview"
              className="px-3.5 py-2 rounded-xl text-sm font-semibold border transition flex items-center gap-2 bg-white border-slate-200 text-[#18152B] hover:bg-slate-50"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden lg:inline">Overview</span>
            </button>

            <div className="h-5 w-[1px] bg-slate-200 hidden sm:block" />

            <button
              onClick={() => handleSwitchView("content")}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                view === "content"
                  ? "bg-brand-selected-bg text-brand-primary"
                  : "text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Content</span>
            </button>

            <button
              onClick={() => handleSwitchView("customize")}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                view === "customize"
                  ? "bg-brand-selected-bg text-brand-primary"
                  : "text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70"
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Customize</span>
            </button>

            <button
              onClick={() => handleSwitchView("ai")}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                view === "ai"
                  ? "bg-brand-selected-bg text-brand-primary"
                  : "text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70"
              }`}
            >
              <Wand2 className="w-4 h-4" />
              <span>AI Tools</span>
            </button>

            <Link
              to="/jobs"
              className="px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70"
            >
              <Briefcase className="w-4 h-4" />
              <span className="hidden md:inline">Job Tracker</span>
            </Link>
          </div>

          <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0 flex-1">
            <div ref={resumeMenuRef} className="relative min-w-[88px]">
              <button
                aria-expanded={resumeMenuOpen}
                onClick={() => {
                  setResumeMenuOpen((o) => !o);
                  setMoreMenuOpen(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#F3F2F7] hover:bg-[#EAE8F2] text-sm font-medium text-[#18152B] flex items-center gap-2 w-full max-w-[170px] sm:max-w-[210px] transition"
              >
                <span className="truncate">{activeResume.name}</span>
                <ChevronDown className="w-4 h-4 shrink-0 text-slate-600" />
              </button>

              {resumeMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#ECE7E4] p-2 z-50">
                  <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Your Resumes
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {resumes.map((r) => (
                      <div
                        key={r.id}
                        onClick={() => {
                          setActiveId(r.id);
                          setHistory({ past: [], future: [] });
                          setResumeMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-sm cursor-pointer transition ${
                          r.id === activeResume.id
                            ? "bg-brand-selected-bg text-brand-primary font-semibold"
                            : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="truncate">{r.name}</span>
                        {r.id === activeResume.id && <Check className="w-4 h-4 shrink-0" />}
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-slate-100 mt-2 pt-2 space-y-1">
                    <button
                      onClick={() => {
                        setRenamingId(activeResume.id);
                        setRenameDraft(activeResume.name);
                        setResumeMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Rename Active Resume
                    </button>
                    <button
                      onClick={() => {
                        setResumeMenuOpen(false);
                        createNewResume();
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-brand-primary hover:bg-brand-selected-bg flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create New Resume
                    </button>
                  </div>
                </div>
              )}
            </div>

            <DownloadMenu onDownloadPdf={handleDownloadPdf} onDownloadDocx={handleDownloadDocx} />

            <div ref={moreMenuRef} className="relative">
              <button
                aria-expanded={moreMenuOpen}
                onClick={() => {
                  setMoreMenuOpen((o) => !o);
                  setResumeMenuOpen(false);
                }}
                className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 transition"
                aria-label="More options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {moreMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-[#ECE7E4] p-1.5 z-50 text-sm">
                  <button
                    onClick={() => duplicateResume(activeResume.id)}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Copy className="w-4 h-4 text-slate-600" /> Duplicate Resume
                  </button>
                  <button
                    onClick={exportJSON}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <FileDown className="w-4 h-4 text-slate-600" /> Export JSON Backup
                  </button>
                  <button
                    onClick={() => {
                      setMoreMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Upload className="w-4 h-4 text-slate-600" /> Import JSON
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    onClick={resetToSample}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 flex items-center gap-2.5 text-rose-600 font-medium"
                  >
                    <RotateCcw className="w-4 h-4" /> Reset to Sample
                  </button>
                </div>
              )}
            </div>

            <SyncStatus status={account.status} onReview={() => setConflictOpen(true)} />

            <AccountButton
              user={account.user}
              status={account.status}
              onLogin={() => {
                setAccountMode("login");
                setAccountOpen(true);
              }}
              onOpenSettings={() => setAccountSettingsOpen(true)}
              onLogout={account.signOut}
            />
          </div>
        </header>
      )}
      <AccountDialog
        open={accountOpen}
        onOpenChange={(open) => {
          setAccountOpen(open);
          if (!open) setAccountPrompt(undefined);
        }}
        initialMode={accountMode}
        prompt={accountPrompt}
      />
      <AccountSettingsDialog
        open={accountSettingsOpen}
        onOpenChange={setAccountSettingsOpen}
        user={account.user}
        status={account.status}
        onUpdateName={account.updateDisplayName}
        onLogout={account.signOut}
        onAccountDeleted={account.completeAccountDeletion}
      />
      <ConflictDialog
        open={conflictOpen}
        onOpenChange={setConflictOpen}
        conflicts={account.conflicts}
        resumes={resumes}
        describe={describeResume}
        onResolve={account.resolveConflict}
      />

      {/* VIEW 1: OVERVIEW DASHBOARD (Default landing view with sidebar + live miniature resume previews) */}
      {view === "overview" && (
        <div
          className="no-print min-h-screen flex flex-col lg:flex-row bg-[#F4F1EC]"
          onClick={() => overviewMenuId && setOverviewMenuId(null)}
        >
          <AppSidebar
            active="resume"
            user={account.user}
            onLogin={() => {
              setAccountMode("login");
              setAccountOpen(true);
            }}
            onOpenSettings={() => setAccountSettingsOpen(true)}
            onLogout={account.signOut}
            onSelectResume={() => {
              setView("overview");
              setEditingSectionId(null);
            }}
            onLogoClick={handleOpenLanding}
          />

          <main className="flex-1 min-w-0 px-6 sm:px-10 lg:px-14 py-8 lg:py-12">
            <div className="max-w-6xl">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-9">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#18152B]">
                    My Resumes
                  </h1>
                  {account.user ? (
                    <p
                      className="text-sm sm:text-base text-slate-600 mt-1.5"
                      data-testid="account-note"
                    >
                      Signed in as {account.user.name || account.user.email}.{" "}
                      {ACCOUNT_STATUS_TEXT[account.status]}
                    </p>
                  ) : (
                    <p
                      className="text-sm sm:text-base text-slate-600 mt-1.5"
                      data-testid="account-note"
                    >
                      These resumes are stored only in this browser.{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMode("login");
                          setAccountOpen(true);
                        }}
                        className="font-semibold text-[#18152B] underline underline-offset-4 hover:text-brand-primary transition"
                      >
                        Log in to save them to your account
                      </button>
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl bg-white/80 border border-[#DFD9D0] hover:bg-white text-xs sm:text-sm font-semibold text-[#18152B] flex items-center gap-2 transition"
                  >
                    <Upload className="w-4 h-4" /> Import JSON
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-8">
                {/* Dashed + New resume card */}
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={createNewResume}
                    className="aspect-[210/297] w-full rounded-xl border-2 border-dashed border-[#B7B0C0] bg-transparent hover:border-[#18152B] hover:bg-white/60 transition flex flex-col items-center justify-center gap-2 text-[#6B6478] hover:text-[#18152B] cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <Plus className="w-6 h-6" />
                    <span className="text-sm font-bold">New resume</span>
                  </button>
                </div>

                {/* Real miniature preview cards for every resume */}
                {resumes.map((r) => (
                  <div key={r.id} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(r.id);
                        setHistory({ past: [], future: [] });
                        setView("content");
                      }}
                      aria-label={`Open ${r.name}`}
                      className="relative block w-full overflow-hidden rounded-xl border border-[#E5E0DA] bg-white shadow-xs transition group-hover:-translate-y-0.5 group-hover:border-brand-primary/50 group-hover:shadow-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary text-left"
                    >
                      <ScaledPage>
                        <ResumePreview resume={r} zoom={1} printable={false} />
                      </ScaledPage>
                    </button>

                    <div className="mt-3 flex items-start justify-between gap-2 relative">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveId(r.id);
                            setHistory({ past: [], future: [] });
                            setView("content");
                          }}
                          className="block max-w-full truncate text-left text-base font-bold text-[#18152B] hover:text-brand-primary transition"
                        >
                          {r.name}
                        </button>
                        <p className="text-xs text-slate-600 mt-0.5">
                          edited {formatRelativeTime(r.updatedAt)} ·{" "}
                          {r.customize.document.pageFormat}
                        </p>
                        {account.user && account.status !== "loading" && (
                          <p className="mt-1">
                            <ResumeSyncBadge
                              state={
                                account.conflicts.some((c) => c.id === r.id)
                                  ? "conflict"
                                  : account.waitingIds.has(r.id) || account.status === "error"
                                    ? "waiting"
                                    : "saved"
                              }
                            />
                          </p>
                        )}
                      </div>

                      <div
                        ref={overviewMenuId === r.id ? overviewMenuRef : undefined}
                        className="relative shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label={`More actions for ${r.name}`}
                          aria-expanded={overviewMenuId === r.id}
                          onClick={() => setOverviewMenuId((prev) => (prev === r.id ? null : r.id))}
                          className="h-9 w-9 rounded-xl border border-[#E2DCD5] bg-white/90 hover:bg-white text-slate-600 hover:text-[#18152B] flex items-center justify-center shadow-2xs transition"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {overviewMenuId === r.id && (
                          <div
                            role="menu"
                            className="absolute right-0 mt-1.5 w-44 rounded-xl border border-[#E5E0DA] bg-white py-1.5 shadow-lg z-30"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverviewMenuId(null);
                                setActiveId(r.id);
                                setHistory({ past: [], future: [] });
                                setView("content");
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#18152B] hover:bg-slate-50 flex items-center gap-2"
                            >
                              <FileText className="w-3.5 h-3.5 text-slate-600" /> Open editor
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverviewMenuId(null);
                                setRenamingId(r.id);
                                setRenameDraft(r.name);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#18152B] hover:bg-slate-50 flex items-center gap-2"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-600" /> Rename
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverviewMenuId(null);
                                duplicateResume(r.id);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#18152B] hover:bg-slate-50 flex items-center gap-2"
                            >
                              <Copy className="w-3.5 h-3.5 text-slate-600" /> Duplicate
                            </button>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverviewMenuId(null);
                                deleteResume(r.id);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
      )}

      {/* WORKSPACE VIEWS: CONTENT / CUSTOMIZE / AI + STICKY LIVE PREVIEW */}
      {view !== "overview" && (
        <div className="shrink-0 flex flex-col lg:flex-row min-h-[calc(100dvh-var(--header-h-mobile))] lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:overflow-hidden print:block print:h-auto print:overflow-visible">
          {/* CONTENT PANEL */}
          {view === "content" && (
            <aside className="editor-panel no-print w-full lg:w-[460px] xl:w-[500px] shrink-0 flex-1 lg:flex-none lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain thin-scroll p-4 sm:p-5 pb-mobile-bar lg:pb-5 relative">
              {editingSectionId === null ? (
                <div className="space-y-3 pb-10">
                  {lastImportedSource && !lastImportedSource.usedAi && (
                    <div
                      data-testid="reparse-ai-banner"
                      className="bg-brand-selected-bg border border-brand-primary/25 rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#18152B]">
                          Imported offline from {lastImportedSource.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {isByokConfigured(byokConfig)
                            ? "Want AI to refine complex sections using your BYOK key?"
                            : "Zero AI credits used. Connect your own API key if you want AI to refine formatting."}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleReparseImportedWithAi}
                          disabled={reparsingWithAi}
                          className="px-3 py-1.5 rounded-xl bg-[#292524] text-white text-xs font-semibold hover:bg-[#1C1917] disabled:opacity-60 flex items-center gap-1.5"
                        >
                          {reparsingWithAi ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {reparsingWithAi ? "Parsing…" : "Re-parse with AI"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLastImportedSource(null)}
                          aria-label="Dismiss import banner"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-[#18152B] hover:bg-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                  <div
                    onClick={() => setEditingSectionId("personal")}
                    className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 cursor-pointer hover:border-brand-primary/40 transition group relative"
                  >
                    <span
                      aria-label="Edit Personal Details"
                      className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#292524] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </span>
                    <div className="flex items-center justify-between gap-4 pr-10">
                      <div className="min-w-0 flex-1">
                        <h2
                          className={`text-lg font-extrabold tracking-tight ${activeResume.personal.fullName ? "text-[#18152B]" : "text-slate-600"}`}
                        >
                          {activeResume.personal.fullName || "Your name"}
                        </h2>
                        <p className="text-sm text-slate-600 mt-0.5">
                          {activeResume.personal.title || "Add professional title"}
                        </p>
                        <div className="mt-3.5 space-y-2 text-[13px] font-medium text-[#18152B]">
                          {[
                            { key: "email" as const, icon: Mail, empty: "Email" },
                            { key: "phone" as const, icon: Phone, empty: "Phone" },
                            { key: "location" as const, icon: MapPin, empty: "Address" },
                          ].map(({ key, icon: Icon, empty }) => (
                            <div
                              key={key}
                              className={`flex items-center gap-2.5 ${activeResume.personal[key] ? "text-[#18152B]" : "text-slate-600"}`}
                            >
                              <Icon className="w-4 h-4 shrink-0 text-[#18152B]" />
                              <span className="truncate">
                                {activeResume.personal[key] || empty}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="w-16 h-16 rounded-full bg-[#F3F2F7] overflow-hidden flex items-center justify-center shrink-0">
                        {activeResume.personal.photo ? (
                          <img
                            src={activeResume.personal.photo}
                            alt={activeResume.personal.fullName || "Profile"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-6 h-6 text-white fill-white/90" />
                        )}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const populatedSections = activeResume.sections.filter((sec) => {
                      if (sec.type === "summary") {
                        return (
                          parseInlineMarks(sec.summaryText || "")
                            .map((run) => run.text)
                            .join("")
                            .trim() !== ""
                        );
                      }
                      if (sec.type === "skills") return (sec.skills || []).length > 0;
                      return (sec.items || []).length > 0;
                    });
                    return (
                      <>
                        {populatedSections.map((sec) => (
                          <button
                            key={sec.id}
                            onClick={() => setEditingSectionId(sec.id)}
                            className="w-full bg-white rounded-2xl border border-[#ECE7E4] shadow-xs px-5 py-4 flex items-center gap-3.5 text-left group hover:border-brand-primary/40 transition"
                          >
                            <span className="text-[#18152B] flex items-center justify-center shrink-0">
                              {getSectionIcon(sec.kind || sec.type, "w-5 h-5")}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-extrabold text-[15px] text-[#18152B] truncate">
                                {sec.title}
                              </div>
                            </div>
                            <ChevronDown className="w-4 h-4 shrink-0 text-[#18152B]/65 group-hover:text-brand-primary transition" />
                          </button>
                        ))}

                        <button
                          onClick={() => setAddSectionOpen(true)}
                          className={
                            populatedSections.length === 0
                              ? "mx-auto mt-4 px-10 py-3.5 rounded-2xl bg-[#292524] hover:bg-[#1C1917] text-white text-base font-bold flex items-center justify-center gap-2 shadow-md transition"
                              : "w-full py-3 rounded-2xl border-2 border-dashed border-slate-300 hover:border-brand-primary hover:text-brand-primary text-slate-600 text-sm font-semibold flex items-center justify-center gap-2 transition bg-white/60"
                          }
                        >
                          <Plus className="w-4 h-4" /> Add Content
                        </button>
                      </>
                    );
                  })()}
                </div>
              ) : editingSectionId === "personal" ? (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-sm p-5 space-y-5">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Edit Personal Details</h2>
                  <div className="flex items-start gap-4">
                    <div className="flex-1 space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#18152B] mb-1">
                          Full name
                        </label>
                        <input
                          type="text"
                          value={activeResume.personal.fullName}
                          onChange={(e) =>
                            updateActiveResume((r) => ({
                              ...r,
                              personal: { ...r.personal, fullName: e.target.value },
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#18152B] mb-1">
                          Professional title
                        </label>
                        <input
                          type="text"
                          value={activeResume.personal.title}
                          onChange={(e) =>
                            updateActiveResume((r) => ({
                              ...r,
                              personal: { ...r.personal, title: e.target.value },
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold text-[#18152B]">Photo</span>
                      <div
                        onClick={() => photoInputRef.current?.click()}
                        className="w-24 h-24 rounded-full bg-[#F3F2F7] border-2 border-dashed border-slate-300 hover:border-brand-primary flex items-center justify-center cursor-pointer overflow-hidden transition"
                      >
                        {activeResume.personal.photo ? (
                          <img
                            src={activeResume.personal.photo}
                            alt="Profile"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-7 h-7 text-slate-600" />
                        )}
                      </div>
                      {activeResume.personal.photo && (
                        <button
                          onClick={() =>
                            updateActiveResume((r) => ({
                              ...r,
                              personal: { ...r.personal, photo: "" },
                            }))
                          }
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {(() => {
                    const defaultContactOrder: ContactFieldKey[] = [
                      "email",
                      "phone",
                      "location",
                      "linkedin",
                      "website",
                    ];
                    const contactOrder = activeResume.personal.contactOrder?.length
                      ? activeResume.personal.contactOrder
                      : defaultContactOrder;
                    const labels: Record<ContactFieldKey, string> = {
                      email: "Email",
                      phone: "Phone",
                      location: "Location",
                      linkedin: "LinkedIn",
                      website: "Website",
                    };
                    const moveContactField = (fieldKey: ContactFieldKey, direction: -1 | 1) => {
                      updateActiveResume((r) => {
                        const ord = r.personal.contactOrder?.length
                          ? [...r.personal.contactOrder]
                          : [...defaultContactOrder];
                        const idx = ord.indexOf(fieldKey);
                        const nextIdx = idx + direction;
                        if (idx < 0 || nextIdx < 0 || nextIdx >= ord.length) return r;
                        return {
                          ...r,
                          personal: {
                            ...r.personal,
                            contactOrder: arrayMove(ord, idx, nextIdx),
                          },
                        };
                      });
                    };
                    return (
                      <DndContext
                        sensors={subheadingSensors}
                        collisionDetection={closestCenter}
                        onDragEnd={({ active, over }) => {
                          if (!over || active.id === over.id) return;
                          updateActiveResume((r) => {
                            const ord = r.personal.contactOrder?.length
                              ? [...r.personal.contactOrder]
                              : [...defaultContactOrder];
                            const oldIndex = ord.indexOf(active.id as ContactFieldKey);
                            const newIndex = ord.indexOf(over.id as ContactFieldKey);
                            if (oldIndex < 0 || newIndex < 0) return r;
                            return {
                              ...r,
                              personal: {
                                ...r.personal,
                                contactOrder: arrayMove(ord, oldIndex, newIndex),
                              },
                            };
                          });
                        }}
                      >
                        <SortableContext
                          items={contactOrder}
                          strategy={verticalListSortingStrategy}
                        >
                          <div className="space-y-3 pt-2">
                            {contactOrder.map((fieldKey) => {
                              const rawValue = activeResume.personal[fieldKey] || "";
                              const isLinkField = fieldKey === "linkedin" || fieldKey === "website";
                              const labelFieldKey =
                                fieldKey === "linkedin"
                                  ? "linkedinLabel"
                                  : fieldKey === "website"
                                    ? "websiteLabel"
                                    : null;
                              const displayLabelValue =
                                labelFieldKey &&
                                typeof activeResume.personal[labelFieldKey] === "string"
                                  ? activeResume.personal[labelFieldKey]
                                  : "";
                              const fieldError =
                                fieldKey === "email" &&
                                rawValue.trim().length > 0 &&
                                !/^[^\s@]+@[^\s@.]+\.[^\s@]{2,}$/.test(rawValue.trim())
                                  ? "Please enter a valid email address (e.g. name@example.com)"
                                  : undefined;
                              return (
                                <SortableContactFieldRow
                                  key={fieldKey}
                                  id={fieldKey}
                                  label={labels[fieldKey]}
                                  value={rawValue}
                                  isLinkField={isLinkField}
                                  displayLabel={displayLabelValue}
                                  onDisplayLabelChange={(labelVal) => {
                                    if (!labelFieldKey) return;
                                    updateActiveResume((r) => ({
                                      ...r,
                                      personal: { ...r.personal, [labelFieldKey]: labelVal },
                                    }));
                                  }}
                                  error={fieldError}
                                  onChange={(val) =>
                                    updateActiveResume((r) => ({
                                      ...r,
                                      personal: { ...r.personal, [fieldKey]: val },
                                    }))
                                  }
                                  onMove={(direction) => moveContactField(fieldKey, direction)}
                                />
                              );
                            })}
                          </div>
                        </SortableContext>
                      </DndContext>
                    );
                  })()}

                  {/* Additional custom links with short forms */}
                  <div className="pt-4 mt-4 border-t border-[#ECE7E4] space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-bold text-[#18152B]">Additional Links</h3>
                        <p className="text-[11px] text-slate-500">
                          Add short forms like GitHub, Portfolio, or Behance with their clickable
                          URL.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveResume((r) => ({
                            ...r,
                            personal: {
                              ...r.personal,
                              customLinks: [
                                ...normalizeCustomLinks(r.personal.customLinks),
                                { id: createUniqueId("link"), label: "", url: "" },
                              ],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F3F2F7] hover:bg-brand-primary/10 text-xs font-semibold text-[#18152B] hover:text-brand-primary transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add link</span>
                      </button>
                    </div>
                    {normalizeCustomLinks(activeResume.personal.customLinks).map(
                      (linkItem, idx) => (
                        <div
                          key={linkItem.id}
                          className="p-3 rounded-xl bg-[#F8F7FA] border border-[#ECE7E4] space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label={`Custom link ${idx + 1} short form`}
                              value={linkItem.label}
                              placeholder="Short form (e.g. GitHub, Portfolio)"
                              onChange={(e) => {
                                const nextLabel = e.target.value;
                                updateActiveResume((r) => ({
                                  ...r,
                                  personal: {
                                    ...r.personal,
                                    customLinks: normalizeCustomLinks(r.personal.customLinks).map(
                                      (item) =>
                                        item.id === linkItem.id
                                          ? { ...item, label: nextLabel }
                                          : item,
                                    ),
                                  },
                                }));
                              }}
                              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                            />
                            <button
                              type="button"
                              aria-label={`Remove custom link ${idx + 1}`}
                              onClick={() =>
                                updateActiveResume((r) => ({
                                  ...r,
                                  personal: {
                                    ...r.personal,
                                    customLinks: normalizeCustomLinks(
                                      r.personal.customLinks,
                                    ).filter((item) => item.id !== linkItem.id),
                                  },
                                }))
                              }
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <input
                            type="url"
                            aria-label={`Custom link ${idx + 1} URL`}
                            value={linkItem.url}
                            placeholder="https://github.com/your-username"
                            onChange={(e) => {
                              const nextUrl = e.target.value;
                              updateActiveResume((r) => ({
                                ...r,
                                personal: {
                                  ...r.personal,
                                  customLinks: normalizeCustomLinks(r.personal.customLinks).map(
                                    (item) =>
                                      item.id === linkItem.id ? { ...item, url: nextUrl } : item,
                                  ),
                                },
                              }));
                            }}
                            className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs text-[#18152B] focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                        </div>
                      ),
                    )}
                  </div>
                </div>
              ) : (
                (() => {
                  const sec = activeResume.sections.find((s) => s.id === editingSectionId);
                  if (!sec) return null;
                  const fieldConfig = getSectionFieldConfig(sec);
                  const subheadings =
                    sec.type === "summary"
                      ? [{ id: SUMMARY_SUBHEADING_ID }]
                      : sec.type === "skills"
                        ? sec.skills || []
                        : sec.items || [];
                  const item = sec.items?.find((entry) => entry.id === editingSubheadingId);
                  const g = sec.skills?.find((group) => group.id === editingSubheadingId);

                  const rowContent = (
                    child: ResumeSkillGroup | ResumeEntryItem | { id: string },
                    index: number,
                  ) => {
                    if (sec.type === "summary") {
                      return {
                        label: "Professional Summary",
                        description:
                          parseInlineMarks(sec.summaryText || "")
                            .map((run) => run.text)
                            .join("") || "Add your professional summary",
                      };
                    }
                    if (sec.type === "skills") {
                      const sk = child as ResumeSkillGroup;
                      const plainDesc = parseInlineMarks(sk.items || "")
                        .map((run) => run.text)
                        .join("")
                        .trim();
                      return {
                        label: sk.group || `${fieldConfig.primaryLabel} #${index + 1}`,
                        description: plainDesc || fieldConfig.secondaryPlaceholder,
                      };
                    }
                    const entry = child as ResumeEntryItem;
                    return {
                      label:
                        [entry.role, entry.org].filter(Boolean).join(", ") ||
                        `${fieldConfig.primaryLabel} #${index + 1}`,
                      description: "",
                    };
                  };

                  const addEntry = () => {
                    const id = createUniqueId("item");
                    updateActiveResume((r) => ({
                      ...r,
                      sections: r.sections.map((s) =>
                        s.id === sec.id
                          ? {
                              ...s,
                              visible: true,
                              items: [
                                ...(s.items || []),
                                {
                                  id,
                                  role: "",
                                  org: "",
                                  location: "",
                                  startDate: "",
                                  endDate: "",
                                  present: false,
                                  description: "",
                                  visible: true,
                                },
                              ],
                            }
                          : s,
                      ),
                    }));
                    setEditingSubheadingId(id);
                  };

                  const addSkillGroup = () => {
                    const id = createUniqueId("sk");
                    updateActiveResume((r) => ({
                      ...r,
                      sections: r.sections.map((s) =>
                        s.id === sec.id
                          ? {
                              ...s,
                              visible: true,
                              skills: [
                                ...(s.skills || []),
                                { id, group: "", items: "", visible: true },
                              ],
                            }
                          : s,
                      ),
                    }));
                    setEditingSubheadingId(id);
                  };

                  return (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={closeCurrentEditor}
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-primary"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        {headingEditorOpen || editingSubheadingId
                          ? `Back to ${sec.title}`
                          : "Back to Content"}
                      </button>

                      {headingEditorOpen ? (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-5">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">Edit Heading</h2>
                            <p className="text-xs text-slate-600 mt-1">
                              Change the main heading shown on your resume.
                            </p>
                          </div>
                          <div>
                            <label
                              htmlFor="section-heading-editor"
                              className="block text-xs font-bold text-[#18152B] mb-1.5"
                            >
                              Section heading
                            </label>
                            <input
                              id="section-heading-editor"
                              type="text"
                              value={sec.title}
                              onChange={(e) =>
                                updateActiveResume((r) => ({
                                  ...r,
                                  sections: r.sections.map((s) =>
                                    s.id === sec.id ? { ...s, title: e.target.value } : s,
                                  ),
                                }))
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmState({
                                title: `Delete "${sec.title}"?`,
                                message: `This will remove the "${sec.title}" section and all of its entries from this resume.`,
                                confirmLabel: "Delete",
                                onConfirm: () => {
                                  updateActiveResume((r) => ({
                                    ...r,
                                    sections: r.sections.filter((s) => s.id !== sec.id),
                                  }));
                                  setEditingSectionId(null);
                                  setConfirmState(null);
                                  showToast(`Removed ${sec.title}`);
                                },
                              });
                            }}
                            className="px-3 py-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 text-xs font-semibold flex items-center gap-2"
                          >
                            <Trash2 className="w-4 h-4" /> Delete Section
                          </button>
                        </div>
                      ) : editingSubheadingId ? (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">
                              {fieldConfig.entryTitle}
                            </h2>
                            <p className="text-xs text-slate-600 mt-1">
                              {fieldConfig.entrySubtitle}
                            </p>
                          </div>

                          {sec.type === "summary" && (
                            <RichTextField
                              label={fieldConfig.primaryLabel}
                              value={sec.summaryText || ""}
                              minHeight={150}
                              placeholder={fieldConfig.primaryPlaceholder}
                              onChange={(next) =>
                                updateActiveResume((r) => ({
                                  ...r,
                                  sections: r.sections.map((s) =>
                                    s.id === sec.id ? { ...s, summaryText: next } : s,
                                  ),
                                }))
                              }
                              toolbarEnd={
                                <button
                                  type="button"
                                  disabled={inlineAiLoadingId === `${sec.id}-summary`}
                                  onClick={() =>
                                    runInlinePolish(
                                      sec.id,
                                      "summary",
                                      sec.summaryText,
                                      activeResume.personal.title || "Summary",
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-brand-selected-bg hover:bg-[#E7E0FF] text-brand-primary text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition"
                                >
                                  {inlineAiLoadingId === `${sec.id}-summary` ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Sparkles className="w-3.5 h-3.5" />
                                  )}
                                  <span>Polish with AI</span>
                                </button>
                              }
                            />
                          )}

                          {g && (
                            <div className="space-y-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-xs font-bold text-[#18152B]">
                                    {fieldConfig.primaryLabel}
                                  </label>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                    title={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                    onClick={() => {
                                      const remaining = (sec.skills || []).filter(
                                        (group) => group.id !== g.id,
                                      );
                                      const entryLabel =
                                        g.group?.trim() || fieldConfig.primaryLabel;
                                      setConfirmState({
                                        title: `Delete "${entryLabel}"?`,
                                        message:
                                          remaining.length === 0
                                            ? `This is the last entry in "${sec.title}". Deleting it will also remove the section from your resume.`
                                            : `Are you sure you want to delete "${entryLabel}" from ${sec.title}?`,
                                        confirmLabel: "Delete",
                                        onConfirm: () => {
                                          if (remaining.length === 0) {
                                            updateActiveResume((r) => ({
                                              ...r,
                                              sections: r.sections.filter((s) => s.id !== sec.id),
                                            }));
                                            setEditingSubheadingId(null);
                                            setEditingSectionId(null);
                                          } else {
                                            updateActiveResume((r) => ({
                                              ...r,
                                              sections: r.sections.map((s) =>
                                                s.id === sec.id ? { ...s, skills: remaining } : s,
                                              ),
                                            }));
                                            setEditingSubheadingId(null);
                                          }
                                          setConfirmState(null);
                                          showToast(`Deleted ${entryLabel}`);
                                        },
                                      });
                                    }}
                                    className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  aria-label={fieldConfig.primaryLabel}
                                  value={g.group}
                                  placeholder={fieldConfig.primaryPlaceholder}
                                  onChange={(e) =>
                                    updateActiveResume((r) => ({
                                      ...r,
                                      sections: r.sections.map((s) =>
                                        s.id === sec.id
                                          ? {
                                              ...s,
                                              skills: (s.skills || []).map((sk) =>
                                                sk.id === g.id
                                                  ? { ...sk, group: e.target.value }
                                                  : sk,
                                              ),
                                            }
                                          : s,
                                      ),
                                    }))
                                  }
                                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FA] border border-slate-200 text-sm font-semibold focus:outline-hidden focus:border-brand-primary"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-[#18152B]">
                                  {fieldConfig.secondaryLabel}
                                </label>
                                {fieldConfig.useRichText ? (
                                  <RichTextField
                                    label={fieldConfig.secondaryLabel}
                                    value={g.items || ""}
                                    showBullet
                                    minHeight={110}
                                    placeholder={fieldConfig.secondaryPlaceholder}
                                    onChange={(next) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                skills: (s.skills || []).map((sk) =>
                                                  sk.id === g.id ? { ...sk, items: next } : sk,
                                                ),
                                              }
                                            : s,
                                        ),
                                      }))
                                    }
                                  />
                                ) : (
                                  <textarea
                                    rows={5}
                                    aria-label={fieldConfig.secondaryLabel}
                                    value={g.items}
                                    placeholder={fieldConfig.secondaryPlaceholder}
                                    onChange={(e) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                skills: (s.skills || []).map((sk) =>
                                                  sk.id === g.id
                                                    ? { ...sk, items: e.target.value }
                                                    : sk,
                                                ),
                                              }
                                            : s,
                                        ),
                                      }))
                                    }
                                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FA] border border-slate-200 text-sm focus:outline-hidden focus:border-brand-primary"
                                  />
                                )}
                              </div>
                            </div>
                          )}

                          {item && (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-[#18152B] truncate">
                                  {item.role || fieldConfig.entryTitle}
                                </h3>
                                <button
                                  type="button"
                                  aria-label={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                  title={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                  onClick={() => {
                                    const remaining = (sec.items || []).filter(
                                      (entry) => entry.id !== item.id,
                                    );
                                    const entryLabel = item.role?.trim() || fieldConfig.entryTitle;
                                    setConfirmState({
                                      title: `Delete "${entryLabel}"?`,
                                      message:
                                        remaining.length === 0
                                          ? `This is the last entry in "${sec.title}". Deleting it will also remove the section from your resume.`
                                          : `Are you sure you want to delete "${entryLabel}" from ${sec.title}?`,
                                      confirmLabel: "Delete",
                                      onConfirm: () => {
                                        if (remaining.length === 0) {
                                          updateActiveResume((r) => ({
                                            ...r,
                                            sections: r.sections.filter((s) => s.id !== sec.id),
                                          }));
                                          setEditingSubheadingId(null);
                                          setEditingSectionId(null);
                                        } else {
                                          updateActiveResume((r) => ({
                                            ...r,
                                            sections: r.sections.map((s) =>
                                              s.id === sec.id ? { ...s, items: remaining } : s,
                                            ),
                                          }));
                                          setEditingSubheadingId(null);
                                        }
                                        setConfirmState(null);
                                        showToast(`Deleted ${entryLabel}`);
                                      },
                                    });
                                  }}
                                  className="p-2 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">
                                    {fieldConfig.primaryLabel}
                                  </span>
                                  <input
                                    type="text"
                                    placeholder={fieldConfig.primaryPlaceholder}
                                    value={item.role}
                                    onChange={(e) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                items: (s.items || []).map((it) =>
                                                  it.id === item.id
                                                    ? { ...it, role: e.target.value }
                                                    : it,
                                                ),
                                              }
                                            : s,
                                        ),
                                      }))
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-[#F8F7FA] border border-slate-200 text-xs focus:outline-none focus:border-brand-primary"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">
                                    {fieldConfig.secondaryLabel}
                                  </span>
                                  <input
                                    type="text"
                                    placeholder={fieldConfig.secondaryPlaceholder}
                                    value={item.org}
                                    onChange={(e) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                items: (s.items || []).map((it) =>
                                                  it.id === item.id
                                                    ? { ...it, org: e.target.value }
                                                    : it,
                                                ),
                                              }
                                            : s,
                                        ),
                                      }))
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-[#F8F7FA] border border-slate-200 text-xs focus:outline-none focus:border-brand-primary"
                                  />
                                </label>
                                <div className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">
                                    Start Date
                                  </span>
                                  <MonthPicker
                                    ariaLabel="Start Date"
                                    placeholder="Start month"
                                    value={item.startDate || ""}
                                    onChange={(next) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? {
                                                ...s,
                                                items: (s.items || []).map((it) =>
                                                  it.id === item.id
                                                    ? { ...it, startDate: next }
                                                    : it,
                                                ),
                                              }
                                            : s,
                                        ),
                                      }))
                                    }
                                  />
                                </div>
                                <div className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">
                                    End Date
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <MonthPicker
                                      ariaLabel="End Date"
                                      placeholder={item.present ? "Present" : "End month"}
                                      disabled={item.present}
                                      value={item.present ? "" : item.endDate || ""}
                                      onChange={(next) =>
                                        updateActiveResume((r) => ({
                                          ...r,
                                          sections: r.sections.map((s) =>
                                            s.id === sec.id
                                              ? {
                                                  ...s,
                                                  items: (s.items || []).map((it) =>
                                                    it.id === item.id
                                                      ? { ...it, endDate: next }
                                                      : it,
                                                  ),
                                                }
                                              : s,
                                          ),
                                        }))
                                      }
                                      className="flex-1 min-w-0"
                                    />
                                    <label className="flex items-center gap-1 text-[11px] font-medium text-slate-600 shrink-0 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={item.present}
                                        onChange={(e) =>
                                          updateActiveResume((r) => ({
                                            ...r,
                                            sections: r.sections.map((s) =>
                                              s.id === sec.id
                                                ? {
                                                    ...s,
                                                    items: (s.items || []).map((it) =>
                                                      it.id === item.id
                                                        ? { ...it, present: e.target.checked }
                                                        : it,
                                                    ),
                                                  }
                                                : s,
                                            ),
                                          }))
                                        }
                                        className="accent-brand-primary"
                                      />
                                      Present
                                    </label>
                                  </div>
                                </div>
                              </div>

                              <label className="block space-y-1">
                                <span className="block text-[11px] font-bold text-[#18152B]">
                                  {fieldConfig.locationLabel}
                                </span>
                                <input
                                  type="text"
                                  placeholder={fieldConfig.locationPlaceholder}
                                  value={item.location}
                                  onChange={(e) =>
                                    updateActiveResume((r) => ({
                                      ...r,
                                      sections: r.sections.map((s) =>
                                        s.id === sec.id
                                          ? {
                                              ...s,
                                              items: (s.items || []).map((it) =>
                                                it.id === item.id
                                                  ? { ...it, location: e.target.value }
                                                  : it,
                                              ),
                                            }
                                          : s,
                                      ),
                                    }))
                                  }
                                  className="w-full px-3 py-2 rounded-lg bg-[#F8F7FA] border border-slate-200 text-xs focus:outline-none focus:border-brand-primary"
                                />
                              </label>

                              <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-[#18152B]">
                                  {fieldConfig.descriptionLabel}
                                </label>
                                <RichTextField
                                  label={fieldConfig.descriptionLabel}
                                  value={item.description || ""}
                                  showBullet
                                  placeholder={fieldConfig.descriptionPlaceholder}
                                  onChange={(next) =>
                                    updateActiveResume((r) => ({
                                      ...r,
                                      sections: r.sections.map((s) =>
                                        s.id === sec.id
                                          ? {
                                              ...s,
                                              items: (s.items || []).map((it) =>
                                                it.id === item.id
                                                  ? { ...it, description: next }
                                                  : it,
                                              ),
                                            }
                                          : s,
                                      ),
                                    }))
                                  }
                                  toolbarEnd={
                                    sec.type === "experience" || sec.type === "internship" ? (
                                      <button
                                        type="button"
                                        disabled={inlineAiLoadingId === `${sec.id}-${item.id}`}
                                        onClick={() =>
                                          runInlinePolish(
                                            sec.id,
                                            item.id,
                                            item.description,
                                            `${item.role || "Role"} at ${item.org || "Company"}`,
                                          )
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-brand-selected-bg hover:bg-[#E7E0FF] text-brand-primary text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50 transition"
                                      >
                                        {inlineAiLoadingId === `${sec.id}-${item.id}` ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Sparkles className="w-3 h-3" />
                                        )}
                                        <span>Polish with AI</span>
                                      </button>
                                    ) : null
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-4 sm:p-5 space-y-4">
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#F3F2F7] text-[#18152B] flex items-center justify-center shrink-0">
                              {getSectionIcon(sec.kind || sec.type, "w-5 h-5")}
                            </div>
                            <h2 className="min-w-0 flex-1 text-lg font-extrabold text-[#18152B] wrap-break-word">
                              {sec.title}
                            </h2>
                            <button
                              type="button"
                              onClick={() => setHeadingEditorOpen(true)}
                              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:border-brand-primary hover:text-brand-primary flex items-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit Heading
                            </button>
                          </div>

                          <DndContext
                            sensors={subheadingSensors}
                            collisionDetection={closestCenter}
                            onDragEnd={({ active, over }) => {
                              if (!over) return;
                              updateActiveResume((r) => ({
                                ...r,
                                sections: r.sections.map((s) =>
                                  s.id === sec.id
                                    ? reorderSectionSubheadings(
                                        s,
                                        String(active.id),
                                        String(over.id),
                                      )
                                    : s,
                                ),
                              }));
                            }}
                          >
                            <SortableContext
                              items={subheadings.map((child) => child.id)}
                              strategy={verticalListSortingStrategy}
                            >
                              <div className="space-y-2.5">
                                {subheadings.map((child, index) => {
                                  const content = rowContent(child, index);
                                  const childVisible =
                                    sec.type === "summary"
                                      ? sec.summaryVisible !== false
                                      : "visible" in child
                                        ? child.visible !== false
                                        : true;
                                  return (
                                    <SortableSubheadingRow
                                      key={child.id}
                                      id={child.id}
                                      label={content.label}
                                      description={content.description}
                                      visible={childVisible}
                                      sortable={sec.type !== "summary" && subheadings.length > 1}
                                      onOpen={() => setEditingSubheadingId(child.id)}
                                      onMove={(direction) => {
                                        const target = subheadings[index + direction];
                                        if (!target) return;
                                        updateActiveResume((r) => ({
                                          ...r,
                                          sections: r.sections.map((s) =>
                                            s.id === sec.id
                                              ? reorderSectionSubheadings(s, child.id, target.id)
                                              : s,
                                          ),
                                        }));
                                      }}
                                      onToggle={() =>
                                        updateActiveResume((r) => ({
                                          ...r,
                                          sections: r.sections.map((s) =>
                                            s.id === sec.id
                                              ? updateSubheadingVisibility(
                                                  s,
                                                  child.id,
                                                  !childVisible,
                                                )
                                              : s,
                                          ),
                                        }))
                                      }
                                    />
                                  );
                                })}
                              </div>
                            </SortableContext>
                          </DndContext>

                          {sec.type !== "summary" && (
                            <button
                              type="button"
                              onClick={sec.type === "skills" ? addSkillGroup : addEntry}
                              className="w-full py-2.5 rounded-xl border border-dashed border-brand-primary/50 text-brand-primary text-xs font-semibold hover:bg-brand-selected-bg transition"
                            >
                              {fieldConfig.addButtonLabel}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()
              )}

              {editingSectionId !== null && (
                <div className="mt-3 bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-3.5 flex justify-center">
                  <button
                    type="button"
                    onClick={closeCurrentEditor}
                    className="w-full sm:w-auto sm:min-w-[200px] px-10 py-3 rounded-2xl bg-[#292524] hover:bg-[#1C1917] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" /> Done
                  </button>
                </div>
              )}

              {editingSectionId !== null &&
                (editingSectionId === "personal" || (!headingEditorOpen && !editingSubheadingId)) &&
                (() => {
                  const inlineTarget =
                    editingSectionId === "personal"
                      ? ("personal" as const)
                      : activeResume.sections.find((s) => s.id === editingSectionId);
                  if (!inlineTarget) return null;
                  return (
                    <InlineSectionCustomizations
                      target={inlineTarget}
                      hasPhoto={Boolean(activeResume.personal.photo)}
                      customize={c}
                      defaultPhotoSize={sliderDefaults.photo.size}
                      onPatchHeader={(patch) => patchCustomize("header", patch)}
                      onPatchPhoto={(patch) => patchCustomize("photo", patch)}
                      onPatchLinks={(patch) => patchCustomize("links", patch)}
                      onPatchEntries={(patch) => patchCustomize("entries", patch)}
                      onPatchHeadings={(patch) => patchCustomize("headings", patch)}
                      onPatchDateFormat={(dateFormat) => patchCustomize("document", { dateFormat })}
                      onPatchBulletStyle={(bulletStyle) =>
                        patchCustomize("sections", { bulletStyle })
                      }
                      onSelectNameFont={(font) => patchCustomize("font", { name: font })}
                      onPreviewNameFont={(font) => setFontPreview(font ? { name: font } : null)}
                      onPatchSectionOptions={patchSectionOptions}
                      onOpenCustomizeAnchor={openCustomizeAt}
                    />
                  );
                })()}
            </aside>
          )}

          {/* CUSTOMIZE PANEL (HORIZONTAL STRIP ON MOBILE, 14-ITEM RAIL ON DESKTOP) */}
          {view === "customize" && (
            <div className="editor-panel no-print flex flex-col lg:flex-row w-full lg:w-[540px] xl:w-[580px] shrink-0 flex-1 lg:flex-none lg:min-h-0 lg:overflow-hidden">
              <nav
                aria-label="Customize sections"
                className="sticky top-[var(--header-h-mobile)] lg:static z-20 w-full lg:w-36 shrink-0 bg-[#FBF8F6]/95 lg:bg-transparent backdrop-blur lg:backdrop-blur-none px-3 py-2 lg:py-4 lg:pl-2 lg:pr-1 overflow-x-auto lg:overflow-y-auto overscroll-x-contain lg:overscroll-contain no-scrollbar lg:thin-scroll border-b lg:border-b-0 lg:border-r border-[#ECE7E4]/70"
              >
                <ul className="flex lg:block items-center gap-1.5 lg:space-y-0.5 min-w-max lg:min-w-0">
                  {CUSTOMIZE_NAV.map((item) => {
                    const isActive = activeCustomizeNav === item.id;
                    return (
                      <li key={item.id} className="shrink-0">
                        <button
                          type="button"
                          onClick={() => scrollToCustomize(item.id)}
                          className={`whitespace-nowrap min-h-[40px] lg:min-h-0 lg:w-full text-left px-3.5 lg:px-3 py-2 rounded-full lg:rounded-lg text-xs font-semibold transition border lg:border-0 lg:border-l-2 ${
                            isActive
                              ? "border-brand-primary text-brand-primary bg-brand-selected-bg lg:bg-brand-selected-bg/70"
                              : "border-[#ECE7E4] lg:border-transparent bg-white lg:bg-transparent text-slate-600 hover:text-[#18152B] hover:bg-white/60"
                          }`}
                        >
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain thin-scroll p-4 space-y-4 relative pb-mobile-bar lg:pb-20">
                {/* 1. DOCUMENT */}
                <div
                  id="cust-document"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
                >
                  <h2 className="text-lg font-extrabold text-[#18152B]">Document Settings</h2>
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="cust-doc-language"
                        className="block text-xs font-bold text-[#18152B] mb-1"
                      >
                        Language
                      </label>
                      <AppSelect
                        id="cust-doc-language"
                        ariaLabel="Language"
                        value={c.document.language}
                        onValueChange={(next) => patchCustomize("document", { language: next })}
                        options={[
                          { value: "English (UK)", label: "English (UK)" },
                          { value: "English (US)", label: "English (US)" },
                          { value: "German", label: "German" },
                          { value: "French", label: "French" },
                          { value: "Spanish", label: "Spanish" },
                        ]}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cust-doc-date-format"
                        className="block text-xs font-bold text-[#18152B] mb-1"
                      >
                        Date Format
                      </label>
                      <AppSelect
                        id="cust-doc-date-format"
                        ariaLabel="Date Format"
                        value={c.document.dateFormat}
                        onValueChange={(next) => patchCustomize("document", { dateFormat: next })}
                        options={DATE_FORMAT_OPTIONS.map((option) => ({
                          value: option.value,
                          label: option.label,
                        }))}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cust-doc-page-format"
                        className="block text-xs font-bold text-[#18152B] mb-1"
                      >
                        Page Format
                      </label>
                      <AppSelect
                        id="cust-doc-page-format"
                        ariaLabel="Page Format"
                        value={c.document.pageFormat}
                        onValueChange={(next) => patchCustomize("document", { pageFormat: next })}
                        options={[
                          { value: "A4", label: "A4 (210 × 297 mm)" },
                          { value: "Letter", label: "US Letter (8.5 × 11 in)" },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. TEMPLATES */}
                <div
                  id="cust-templates"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3"
                >
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">Design Templates</h2>
                    <p className="text-xs text-slate-600">
                      Update your entire resume design with one click (12 templates).
                    </p>
                  </div>
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#F3F2F7] p-2.5">
                    <div className="grid grid-cols-4 gap-2 opacity-95 pointer-events-none">
                      {DESIGN_TEMPLATES.slice(0, 4).map((tpl) => (
                        <div
                          key={tpl.id}
                          className="rounded shadow-xs overflow-hidden border border-slate-200/80 bg-white"
                        >
                          <TemplateMiniPreview template={tpl} />
                        </div>
                      ))}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center bg-white/30 backdrop-blur-[1px]">
                      <button
                        onClick={() => setTemplateModalOpen(true)}
                        className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-[#18152B] font-bold text-xs shadow-md border border-slate-200 transition active:scale-[0.98]"
                      >
                        Browse templates
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. LAYOUT */}
                <div
                  id="cust-layout"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
                >
                  <h2 className="text-lg font-extrabold text-[#18152B]">Layout</h2>
                  <LayoutEditor
                    layout={normalizeLayoutConfig(c.layout)}
                    sections={activeResume.sections}
                    renderIcon={(sec) => getSectionIcon(sec.kind || sec.type, "w-4 h-4")}
                    isShown={isSectionVisible}
                    onChangeColumns={(cols) => {
                      updateActiveResume((r) => {
                        const currentLayout = normalizeLayoutConfig(r.customize.layout);
                        const nextLayout = { ...currentLayout, columns: cols };
                        const dropSidebarVariant =
                          cols === "one" &&
                          (r.customize.templateVariant === "sidebar-dark" ||
                            r.customize.templateVariant === "sidebar-light");
                        return {
                          ...r,
                          customize: {
                            ...r.customize,
                            ...(dropSidebarVariant ? { templateVariant: "standard" } : {}),
                            layout: nextLayout,
                          },
                        };
                      });
                    }}
                    onChangeHeaderPosition={(headerPosition) =>
                      patchCustomize("layout", { headerPosition })
                    }
                    onChangeLeftWidth={(leftWidth) =>
                      patchCustomize("layout", { leftWidth: clampLeftWidth(leftWidth) })
                    }
                    onChangeSections={(nextSections) =>
                      updateActiveResume((r) => ({ ...r, sections: nextSections }))
                    }
                    onAddBreak={() => {
                      if (activeResume.sections.length === 0) {
                        showToast("Add a section first");
                        return;
                      }
                      updateActiveResume((r) => ({ ...r, sections: addPageBreak(r.sections) }));
                      showToast("Page break added at the bottom. Drag it under a section.");
                    }}
                    onRemoveBreak={(id) =>
                      updateActiveResume((r) => ({
                        ...r,
                        sections: removePageBreak(r.sections, id),
                      }))
                    }
                  />
                </div>

                {/* 4. FONT SIZE */}
                <div
                  id="cust-font-size"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
                >
                  <h2 className="text-lg font-extrabold text-[#18152B]">Font Size</h2>
                  <PillSlider
                    label="Base Font Size"
                    value={c.fontSize.base}
                    defaultValue={sliderDefaults.fontSize.base}
                    unit="pt"
                    min={8}
                    max={13}
                    step={0.5}
                    onChange={(v) => patchCustomize("fontSize", { base: v })}
                  />
                  <PillSlider
                    label="Full Name"
                    value={c.fontSize.fullNameOffset}
                    defaultValue={sliderDefaults.fontSize.fullNameOffset}
                    unit="pt"
                    showPlusPrefix
                    min={6}
                    max={20}
                    step={1}
                    onChange={(v) => patchCustomize("fontSize", { fullNameOffset: v })}
                  />
                  <PillSlider
                    label="Professional Title"
                    value={c.fontSize.titleOffset}
                    defaultValue={sliderDefaults.fontSize.titleOffset}
                    unit="pt"
                    showPlusPrefix
                    min={0}
                    max={10}
                    step={0.5}
                    onChange={(v) => patchCustomize("fontSize", { titleOffset: v })}
                  />
                  <PillSlider
                    label="Section Headings"
                    value={c.fontSize.headingOffset}
                    defaultValue={sliderDefaults.fontSize.headingOffset}
                    unit="pt"
                    showPlusPrefix
                    min={0}
                    max={6}
                    step={0.5}
                    onChange={(v) => patchCustomize("fontSize", { headingOffset: v })}
                  />
                  <PillSlider
                    label="Entry Header"
                    value={c.fontSize.entryHeaderOffset}
                    defaultValue={sliderDefaults.fontSize.entryHeaderOffset}
                    unit="pt"
                    showPlusPrefix
                    min={0}
                    max={4}
                    step={0.5}
                    onChange={(v) => patchCustomize("fontSize", { entryHeaderOffset: v })}
                  />
                </div>

                {/* 5. SPACING */}
                <div
                  id="cust-spacing"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
                >
                  <h2 className="text-lg font-extrabold text-[#18152B]">Spacing</h2>
                  <PillSlider
                    label="Line Height"
                    value={c.spacing.lineHeight}
                    defaultValue={sliderDefaults.spacing.lineHeight}
                    precision={2}
                    min={1.05}
                    max={1.7}
                    step={0.05}
                    onChange={(v) => patchCustomize("spacing", { lineHeight: v })}
                  />
                  <PillSlider
                    label="Space Between Elements"
                    value={c.spacing.elementGap}
                    defaultValue={sliderDefaults.spacing.elementGap}
                    unit="px"
                    min={4}
                    max={20}
                    step={2}
                    onChange={(v) => patchCustomize("spacing", { elementGap: v })}
                  />
                  <PillSlider
                    label="Left & Right Margin"
                    value={c.spacing.marginX}
                    defaultValue={sliderDefaults.spacing.marginX}
                    unit="mm"
                    min={8}
                    max={26}
                    step={2}
                    onChange={(v) => patchCustomize("spacing", { marginX: v })}
                  />
                  <PillSlider
                    label="Top & Bottom Margin"
                    value={c.spacing.marginY}
                    defaultValue={sliderDefaults.spacing.marginY}
                    unit="mm"
                    min={8}
                    max={26}
                    step={2}
                    onChange={(v) => patchCustomize("spacing", { marginY: v })}
                  />
                </div>

                {/* 6. ENTRIES */}
                <EntryLayoutCard
                  id="cust-entries"
                  headingTag="h2"
                  entries={normalizeEntryLayoutConfig(c.entries)}
                  hasNarrowColumn={hasNarrowResumeColumn(normalizeLayoutConfig(c.layout))}
                  onPatchEntries={(patch) => patchCustomize("entries", patch)}
                  onSyncBulletStyle={(glyph) => patchCustomize("sections", { bulletStyle: glyph })}
                  onJumpToColumnWidth={() => scrollToCustomize("layout")}
                />

                {/* 7. HEADINGS */}
                <HeadingsCustomizerCard
                  id="cust-headings"
                  headingTag="h2"
                  headings={c.headings}
                  onPatchHeadings={(patch) => patchCustomize("headings", patch)}
                />

                {/* 8. FONT */}
                <div
                  id="cust-font"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3"
                >
                  <h2 className="text-lg font-extrabold text-[#18152B]">Font</h2>
                  <FontPicker
                    label="Body Font"
                    value={c.font.body}
                    onSelect={(font) => patchCustomize("font", { body: font })}
                    onPreview={(font) => setFontPreview(font ? { body: font } : null)}
                  />
                  <FontPicker
                    label="Name Font"
                    value={c.font.name}
                    fonts={NAME_FONTS}
                    sameOption={{
                      value: "same",
                      label: "Same as body font",
                      previewFont: c.font.body,
                    }}
                    onSelect={(font) => patchCustomize("font", { name: font })}
                    onPreview={(font) => setFontPreview(font ? { name: font } : null)}
                  />
                </div>

                {/* 9. COLORS */}
                <ColorsCustomizer
                  id="cust-colors"
                  colors={c.colors as unknown as Record<string, unknown>}
                  onPatchColors={(patch) => patchCustomize("colors", patch)}
                />

                {/* 10. HEADER */}
                <HeaderCustomizer
                  header={c.header}
                  linksShowIcons={c.links.showIcons}
                  advancedOpen={advancedHeaderOpen}
                  onToggleAdvanced={() => setAdvancedHeaderOpen((o) => !o)}
                  onPatchHeader={(patch) => patchCustomize("header", patch)}
                />

                {/* 11. PHOTO */}
                <PhotoCustomizerCard
                  id="cust-photo"
                  headingTag="h2"
                  hasPhoto={Boolean(activeResume.personal.photo)}
                  photo={c.photo}
                  defaultSize={sliderDefaults.photo.size}
                  onPatchPhoto={(patch) => patchCustomize("photo", patch)}
                  onGoToPersonalDetails={() => {
                    setView("content");
                    setEditingSectionId("personal");
                  }}
                />

                {/* 12. LINKS */}
                <LinksCustomizerCard
                  id="cust-links"
                  headingTag="h2"
                  links={c.links}
                  hasWebsite={Boolean(
                    activeResume.personal.website?.trim() ||
                    activeResume.personal.websiteLabel?.trim() ||
                    normalizeCustomLinks(activeResume.personal.customLinks).some(
                      (item) => item.url.trim() || item.label.trim(),
                    ),
                  )}
                  onPatchLinks={(patch) => patchCustomize("links", patch)}
                />

                {/* 13. FOOTER */}
                <FooterCustomizerCard
                  id="cust-footer"
                  headingTag="h2"
                  footer={c.footer}
                  onPatchFooter={(patch) => patchCustomize("footer", patch)}
                />

                {/* 14. SECTION CUSTOMISATIONS */}
                <div id="cust-sections" className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setSectionCustomOpen((open) => !open)}
                    aria-expanded={sectionCustomOpen}
                    className="w-full bg-white rounded-2xl border border-[#ECE7E4] shadow-xs px-5 py-4 flex items-center justify-between gap-3 text-left"
                  >
                    <h2 className="text-lg font-extrabold text-[#18152B]">
                      Section Customisations
                    </h2>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-slate-600 transition ${sectionCustomOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {sectionCustomOpen && (
                    <>
                      {activeResume.sections
                        .filter((sec) => hasSectionControls(sec.type))
                        .map((sec) => (
                          <SectionOptionsCard
                            key={sec.id}
                            section={sec}
                            legacySkillsFormat={c.sections.skillsFormat}
                            onPatchSectionOptions={patchSectionOptions}
                          />
                        ))}

                      <BulletStyleCard
                        bulletStyle={c.sections.bulletStyle}
                        onChangeBulletStyle={(bulletStyle) =>
                          patchCustomize("sections", { bulletStyle })
                        }
                      />
                    </>
                  )}
                </div>

                {/* Floating Undo / Redo Pill (Desktop; on mobile Undo/Redo lives in the editor header across all views) */}
                <div className="hidden lg:flex sticky bottom-3 left-0 right-0 justify-center pointer-events-none pt-2">
                  <div className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-full px-2 py-1.5 flex items-center gap-1">
                    <button
                      onClick={handleUndo}
                      disabled={history.past.length === 0}
                      className="p-2 rounded-full hover:bg-slate-100 text-slate-700 disabled:opacity-30 transition"
                      title="Undo (Cmd/Ctrl+Z)"
                    >
                      <Undo2 className="w-4 h-4" />
                    </button>
                    <div className="w-[1px] h-5 bg-slate-200" />
                    <button
                      onClick={handleRedo}
                      disabled={history.future.length === 0}
                      className="p-2 rounded-full hover:bg-slate-100 text-slate-700 disabled:opacity-30 transition"
                      title="Redo (Cmd/Ctrl+Shift+Z)"
                    >
                      <Redo2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AI TOOLS PANEL */}
          {view === "ai" &&
            (() => {
              const byokReady = isByokConfigured(byokConfig);
              const selectedExpEntry =
                experienceEntries.find((e) => e.key === selectedEntryKey) ?? null;
              const isBulletApplied = Boolean(
                bulletUndoSnapshot && bulletUndoSnapshot.key === selectedEntryKey,
              );
              const bulletBeforeText =
                isBulletApplied && bulletUndoSnapshot
                  ? bulletUndoSnapshot.prevDescription
                  : (selectedExpEntry?.description ?? "");
              const aiHubBadges: Partial<Record<AiToolId, AiToolBadgeInfo>> = {
                ...(auditResult?.grade
                  ? { audit: { label: `Grade ${auditResult.grade}`, tone: "emerald" as const } }
                  : {}),
                ...(jdResult?.score != null
                  ? { "jd-match": { label: `${jdResult.score}% match`, tone: "emerald" as const } }
                  : {}),
                ...(bulletUndoSnapshot
                  ? { bullets: { label: "Applied", tone: "emerald" as const } }
                  : bulletResult
                    ? { bullets: { label: "Draft ready", tone: "indigo" as const } }
                    : {}),
                ...(summaryResults.length > 0
                  ? {
                      summary: {
                        label: `${summaryResults.length} drafts`,
                        tone: "indigo" as const,
                      },
                    }
                  : {}),
                ...(coverResult
                  ? { "cover-letter": { label: "Draft ready", tone: "indigo" as const } }
                  : {}),
              };
              return (
                <aside className="editor-panel no-print w-full lg:w-[500px] xl:w-[540px] shrink-0 flex-1 lg:flex-none lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain thin-scroll p-4 sm:p-5 pb-mobile-bar lg:pb-5 space-y-4">
                  <ByokSettingsCard
                    mode={byokReady ? "pill" : "gate"}
                    config={byokDraft}
                    open={byokOpen}
                    onToggleOpen={() =>
                      setByokOpen((o) => {
                        if (o) {
                          setByokDraft(byokConfig);
                          setByokTestStatus(null);
                        }
                        return !o;
                      })
                    }
                    onChange={(next) => {
                      setByokDraft(next);
                      setByokTestStatus(null);
                    }}
                    onSave={saveByokSettings}
                    saving={byokSaving}
                    testStatus={byokTestStatus}
                    onClear={() => {
                      const cleared = defaultByokConfig(byokConfig.provider);
                      setByokConfig(cleared);
                      setByokDraft(cleared);
                      setByokTestStatus(null);
                      setAiHubScreen("home");
                      showToast("Cleared custom API key");
                    }}
                  />

                  {!byokReady && <AiToolsHub locked badges={{}} onSelectTool={() => {}} />}

                  {byokReady && aiHubScreen === "home" && (
                    <AiToolsHub
                      badges={aiHubBadges}
                      onSelectTool={(id) => {
                        setAiSubTab(id);
                        setAiHubScreen("tool");
                      }}
                    />
                  )}

                  {byokReady && aiHubScreen === "tool" && (
                    <>
                      <AiToolHeaderBar toolId={aiSubTab} onBack={() => setAiHubScreen("home")} />

                      {aiSubTab === "jd-match" && (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">
                              JD Matcher & ATS Score
                            </h2>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Paste a target job description to score your resume and uncover
                              missing keywords.
                            </p>
                          </div>
                          <textarea
                            rows={5}
                            value={jdText}
                            onChange={(e) => setJdText(e.target.value)}
                            placeholder="Paste the Job Description here..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                          {jdError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" /> {jdError}
                            </div>
                          )}
                          <button
                            onClick={runJdMatch}
                            disabled={jdLoading}
                            className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm"
                          >
                            {jdLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Target className="w-4 h-4" />
                            )}
                            <span>{jdLoading ? "Analyzing Match..." : "Analyze Match"}</span>
                          </button>
                          {jdResult && (
                            <div className="pt-3 border-t border-slate-100 space-y-4">
                              <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAF9FC] border border-slate-100">
                                <div className="relative w-20 h-20 shrink-0">
                                  <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                                    <circle
                                      cx="40"
                                      cy="40"
                                      r="34"
                                      fill="none"
                                      stroke="#e2e8f0"
                                      strokeWidth="7"
                                    />
                                    <circle
                                      cx="40"
                                      cy="40"
                                      r="34"
                                      fill="none"
                                      stroke={
                                        jdResult.score >= 75
                                          ? "#10b981"
                                          : jdResult.score >= 50
                                            ? "#f59e0b"
                                            : "#f43f5e"
                                      }
                                      strokeWidth="7"
                                      strokeLinecap="round"
                                      strokeDasharray={`${2 * Math.PI * 34}`}
                                      strokeDashoffset={`${2 * Math.PI * 34 * (1 - Math.min(100, Math.max(0, jdResult.score)) / 100)}`}
                                      className="transition-all duration-700"
                                    />
                                  </svg>
                                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-lg font-extrabold text-[#18152B]">
                                      {jdResult.score}%
                                    </span>
                                    <span className="text-[9px] font-bold uppercase text-slate-600">
                                      ATS Fit
                                    </span>
                                  </div>
                                </div>
                                <div className="text-xs text-slate-600 leading-relaxed">
                                  <div className="font-bold text-[#18152B] text-sm mb-0.5">
                                    {jdResult.score >= 75
                                      ? "Strong Match"
                                      : jdResult.score >= 50
                                        ? "Moderate Match"
                                        : "Needs Tailoring"}
                                  </div>
                                  Click any missing keyword below to add it directly to your Skills
                                  section.
                                </div>
                              </div>
                              {jdResult.matchedKeywords?.length > 0 && (
                                <div>
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2">
                                    Matched Keywords ({jdResult.matchedKeywords.length})
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {jdResult.matchedKeywords.map((kw, i) => (
                                      <span
                                        key={i}
                                        className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-800 text-[11px] font-semibold"
                                      >
                                        ✓ {kw}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {jdResult.missingKeywords?.length > 0 && (
                                <div>
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700 mb-2">
                                    Missing High-Impact Keywords
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {jdResult.missingKeywords.map((kw, i) => (
                                      <button
                                        key={i}
                                        onClick={() => addKeywordToSkills(kw)}
                                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-center gap-1 transition"
                                      >
                                        <Plus className="w-3 h-3" /> {kw}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {jdResult.recommendations?.length > 0 && (
                                <div>
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                                    Tailoring Recommendations
                                  </div>
                                  <ul className="space-y-2">
                                    {jdResult.recommendations.map((rec, i) => (
                                      <li
                                        key={i}
                                        className="text-xs text-slate-700 bg-[#F8F7FA] p-2.5 rounded-xl border border-slate-100 flex items-start gap-2"
                                      >
                                        <span className="font-bold text-brand-primary">
                                          {i + 1}.
                                        </span>
                                        <span>{rec}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {aiSubTab === "bullets" && (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">
                              Bullet Polisher
                            </h2>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Rewrite experience bullets with stronger verbs, quantified impact, and
                              bolded metrics.
                            </p>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs font-bold text-[#18152B] mb-1">
                                Select Experience Entry
                              </label>
                              <AppSelect
                                ariaLabel="Select Experience Entry"
                                value={selectedEntryKey}
                                onValueChange={(next) => {
                                  setSelectedEntryKey(next);
                                  setBulletResult("");
                                  setBulletUndoSnapshot(null);
                                }}
                                className="py-2.5 pl-3.5 pr-4 text-xs font-medium"
                                itemClassName="text-xs"
                                options={[
                                  ...(experienceEntries.length === 0
                                    ? [{ value: "", label: "No experience entries found" }]
                                    : []),
                                  ...experienceEntries.map((e) => ({
                                    value: e.key,
                                    label: e.label,
                                  })),
                                ]}
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-xs font-bold text-[#18152B] mb-1">
                                  Tone
                                </label>
                                <AppSelect
                                  ariaLabel="Tone"
                                  value={bulletTone}
                                  onValueChange={setBulletTone}
                                  className="py-2 pl-3 pr-3.5 text-xs"
                                  itemClassName="text-xs"
                                  options={[
                                    { value: "Impact & Metrics", label: "Impact & Metrics" },
                                    { value: "Concise Executive", label: "Concise Executive" },
                                    { value: "ATS Keyword Rich", label: "ATS Keyword Rich" },
                                    { value: "Action-Oriented", label: "Action-Oriented" },
                                  ]}
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-bold text-[#18152B] mb-1">
                                  Target Role (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={bulletTargetRole}
                                  onChange={(e) => setBulletTargetRole(e.target.value)}
                                  placeholder="e.g. Lead Product Manager"
                                  className="w-full px-3 py-2 rounded-xl bg-[#F3F2F7] text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                />
                              </div>
                            </div>
                          </div>
                          {bulletError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" /> {bulletError}
                            </div>
                          )}
                          <button
                            onClick={runBulletPolisher}
                            disabled={bulletLoading || experienceEntries.length === 0}
                            className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm"
                          >
                            {bulletLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Sparkles className="w-4 h-4" />
                            )}
                            <span>
                              {bulletLoading ? "Rewriting Bullets..." : "Rewrite Bullets"}
                            </span>
                          </button>
                          {bulletResult && (
                            <div
                              className="pt-3 border-t border-slate-100 space-y-3"
                              data-testid="bullet-diff-container"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-[#18152B]">
                                  Review Changes
                                </span>
                                <div className="inline-flex rounded-lg bg-[#F3F2F7] p-0.5 border border-slate-200/70">
                                  <button
                                    type="button"
                                    data-testid="bullet-diff-toggle-compare"
                                    onClick={() => setBulletDiffMode("compare")}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${bulletDiffMode === "compare" ? "bg-white text-[#18152B] shadow-2xs" : "text-slate-600 hover:text-[#18152B]"}`}
                                  >
                                    Compare
                                  </button>
                                  <button
                                    type="button"
                                    data-testid="bullet-diff-toggle-after"
                                    onClick={() => setBulletDiffMode("after")}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${bulletDiffMode === "after" ? "bg-white text-[#18152B] shadow-2xs" : "text-slate-600 hover:text-[#18152B]"}`}
                                  >
                                    After Only
                                  </button>
                                </div>
                              </div>

                              {bulletDiffMode === "compare" && bulletBeforeText.trim() && (
                                <>
                                  <div
                                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5 leading-relaxed"
                                    data-testid="bullet-before-card"
                                  >
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                      Current (Before)
                                    </div>
                                    {bulletBeforeText
                                      .split("\n")
                                      .filter(Boolean)
                                      .map((line, i) => (
                                        <div key={i}>{renderInlineRichText(line)}</div>
                                      ))}
                                  </div>
                                  <div className="flex justify-center">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-selected-bg border border-[#DDD6FE] text-[10px] font-bold text-brand-primary">
                                      <ArrowDown className="w-3 h-3" /> AI Rewrite
                                    </span>
                                  </div>
                                </>
                              )}

                              <div
                                className="p-3.5 rounded-xl bg-brand-selected-bg/60 border border-brand-primary/25 text-xs text-slate-800 space-y-1.5 leading-relaxed"
                                data-testid="bullet-after-card"
                              >
                                <div className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                                  AI Improved (After)
                                </div>
                                {bulletResult
                                  .split("\n")
                                  .filter(Boolean)
                                  .map((line, i) => (
                                    <div key={i}>{renderInlineRichText(line)}</div>
                                  ))}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={applyPolishedBullets}
                                  className="flex-1 py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />{" "}
                                  {isBulletApplied ? "Applied to Resume" : "Apply to Resume"}
                                </button>
                                {isBulletApplied && (
                                  <button
                                    type="button"
                                    data-testid="bullet-undo-btn"
                                    onClick={undoPolishedBullets}
                                    className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-[#18152B] text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                                  >
                                    <Undo2 className="w-3.5 h-3.5" /> Undo
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {aiSubTab === "summary" && (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">
                              Summary Generator
                            </h2>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Generate 3 tailored professional summary variations from your actual
                              resume experience.
                            </p>
                          </div>
                          <input
                            type="text"
                            value={summaryFocus}
                            onChange={(e) => setSummaryFocus(e.target.value)}
                            placeholder="Optional target role or focus..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                          {summaryError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" /> {summaryError}
                            </div>
                          )}
                          <button
                            onClick={runSummaryGenerator}
                            disabled={summaryLoading}
                            className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm"
                          >
                            {summaryLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Wand2 className="w-4 h-4" />
                            )}
                            <span>
                              {summaryLoading
                                ? "Generating Variations..."
                                : "Generate 3 Variations"}
                            </span>
                          </button>
                          {summaryResults.length > 0 && (
                            <div className="space-y-3 pt-2">
                              {summaryResults.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="p-3.5 rounded-xl bg-[#F8F7FA] border border-slate-200/80 space-y-2.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="px-2 py-0.5 rounded-md bg-brand-selected-bg text-brand-primary text-[10px] font-bold uppercase">
                                      {item.style}
                                    </span>
                                    <button
                                      onClick={() => applySummaryText(item.text)}
                                      className="px-3 py-1 rounded-lg bg-[#18152B] hover:bg-[#2c274f] text-white text-[11px] font-semibold transition"
                                    >
                                      Apply Summary
                                    </button>
                                  </div>
                                  <p className="text-xs text-slate-700 leading-relaxed">
                                    {renderInlineRichText(item.text)}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {aiSubTab === "audit" && (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">
                              Full Resume Audit
                            </h2>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Get an instant hiring-manager grade, strengths, and actionable fixes.
                            </p>
                          </div>
                          {auditError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" /> {auditError}
                            </div>
                          )}
                          <button
                            onClick={runResumeAudit}
                            disabled={auditLoading}
                            className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm"
                          >
                            {auditLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <ClipboardCheck className="w-4 h-4" />
                            )}
                            <span>
                              {auditLoading ? "Auditing Resume..." : "Run Full Resume Audit"}
                            </span>
                          </button>
                          {auditResult && (
                            <div className="pt-3 border-t border-slate-100 space-y-4">
                              <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAF9FC] border border-slate-100">
                                <div className="w-14 h-14 rounded-2xl bg-[#18152B] text-white font-extrabold text-2xl flex items-center justify-center shrink-0">
                                  {auditResult.grade}
                                </div>
                                <p className="text-xs text-slate-700 leading-relaxed">
                                  {auditResult.verdict}
                                </p>
                              </div>
                              <div>
                                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2">
                                  Strengths
                                </div>
                                <ul className="space-y-1.5">
                                  {(auditResult.strengths || []).map((st, i) => (
                                    <li
                                      key={i}
                                      className="text-xs text-slate-700 flex items-start gap-2"
                                    >
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                      <span>{st}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-2">
                                  Actionable Fixes
                                </div>
                                <ul className="space-y-1.5">
                                  {(auditResult.fixes || []).map((fx, i) => (
                                    <li
                                      key={i}
                                      className="text-xs text-slate-700 bg-amber-50/70 border border-amber-200/60 p-2.5 rounded-xl"
                                    >
                                      {fx}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {aiSubTab === "cover-letter" && (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">
                              Cover Letter & Outreach
                            </h2>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Generate a tailored cover letter or a short LinkedIn/email note
                              matched to your resume.
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { id: "full", label: "Full Cover Letter" },
                              { id: "short", label: "LinkedIn / Email Note" },
                            ].map((m) => (
                              <button
                                key={m.id}
                                onClick={() => setCoverMode(m.id)}
                                className={`py-2 rounded-xl border-2 text-xs font-semibold transition ${coverMode === m.id ? "border-brand-primary bg-brand-selected-bg text-brand-primary" : "border-slate-200 text-slate-600"}`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={coverCompany}
                            onChange={(e) => setCoverCompany(e.target.value)}
                            placeholder="Target Company Name (e.g. Stripe)"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                          <textarea
                            rows={4}
                            value={coverJd}
                            onChange={(e) => setCoverJd(e.target.value)}
                            placeholder="Paste Job Description or role details..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                          {coverError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" /> {coverError}
                            </div>
                          )}
                          <button
                            onClick={runCoverLetter}
                            disabled={coverLoading}
                            className="w-full py-2.5 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm"
                          >
                            {coverLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <MailPlus className="w-4 h-4" />
                            )}
                            <span>
                              {coverLoading
                                ? "Writing..."
                                : coverMode === "full"
                                  ? "Generate Cover Letter"
                                  : "Generate Outreach Note"}
                            </span>
                          </button>
                          {coverResult && (
                            <div className="pt-3 border-t border-slate-100 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                  Generated Copy
                                </span>
                                <button
                                  onClick={() => {
                                    navigator.clipboard?.writeText(coverResult);
                                    setCopiedCover(true);
                                    showToast("Copied to clipboard!");
                                    setTimeout(() => setCopiedCover(false), 2000);
                                  }}
                                  className="px-3 py-1 rounded-lg bg-[#18152B] text-white text-[11px] font-semibold flex items-center gap-1.5"
                                >
                                  {copiedCover ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  <span>{copiedCover ? "Copied" : "Copy"}</span>
                                </button>
                              </div>
                              <textarea
                                rows={8}
                                value={coverResult}
                                onChange={(e) => setCoverResult(e.target.value)}
                                className="w-full p-3.5 rounded-xl bg-[#F8F7FA] border border-slate-200 text-xs leading-relaxed text-slate-800 focus:outline-none focus:border-brand-primary"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </aside>
              );
            })()}

          {/* STICKY LIVE RESUME PREVIEW (Desktop lg+ only; mobile uses MobilePreviewModal on demand) */}
          <main
            ref={previewPaneRef}
            id="print-container"
            className="hidden lg:flex flex-1 min-h-0 min-w-0 bg-[#F3EFEA] overflow-auto overscroll-contain thin-scroll p-4 sm:p-6 flex-col items-center relative print:block print:bg-white"
          >
            <div className="no-print sticky top-0 z-20 mb-4 bg-white/95 backdrop-blur border border-slate-200 shadow-xs rounded-full px-3 py-1.5 flex items-center gap-2 text-xs font-semibold text-slate-700">
              <button
                type="button"
                onClick={() => {
                  setIsAutoFit(false);
                  setZoom((z) => Math.max(0.4, +(z - 0.08).toFixed(2)));
                }}
                className="p-1 rounded-full hover:bg-slate-100"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => {
                  setIsAutoFit(false);
                  setZoom((z) => Math.min(1.2, +(z + 0.08).toFixed(2)));
                }}
                className="p-1 rounded-full hover:bg-slate-100"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <div className="w-[1px] h-4 bg-slate-200" />
              <button
                type="button"
                onClick={() => {
                  setIsAutoFit(true);
                  const next = computeFitZoom();
                  if (next !== null) setZoom(next);
                }}
                className={`px-2 py-0.5 rounded transition ${isAutoFit ? "bg-brand-selected-bg text-brand-primary" : "hover:bg-slate-100 text-slate-600"}`}
              >
                Fit
              </button>
              <div className="w-[1px] h-4 bg-slate-200" />
              <button
                type="button"
                onClick={() => setDesktopLightboxOpen(true)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-600"
                title="Expand Preview"
                aria-label="Expand full-screen preview"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div
              className="pb-20 flex justify-center w-full print:block print:pb-0 cursor-zoom-in"
              title="Click to expand full-screen preview"
              onClick={(e) => {
                if (e.target instanceof Element && e.target.closest("a, button")) return;
                setDesktopLightboxOpen(true);
              }}
            >
              {isDesktop && <ResumePreview resume={shownResume} zoom={zoom} />}
            </div>
          </main>
        </div>
      )}

      {/* DESKTOP FULL-SCREEN LIGHTBOX PREVIEW */}
      {isDesktop && desktopLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen resume preview"
          onClick={() => setDesktopLightboxOpen(false)}
          className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] overflow-y-auto overscroll-contain"
        >
          <button
            type="button"
            onClick={() => setDesktopLightboxOpen(false)}
            aria-label="Close full-screen preview"
            className="fixed top-4 right-5 z-10 w-10 h-10 rounded-xl bg-white text-[#18152B] shadow-lg hover:bg-slate-50 active:scale-95 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[2.25]" />
          </button>
          <div className="min-h-full flex justify-center py-8 px-6">
            <div onClick={(e) => e.stopPropagation()} className="h-fit">
              <ResumePreview resume={shownResume} zoom={lightboxZoom} printable={false} />
            </div>
          </div>
        </div>
      )}

      {/* MOBILE FULL-SCREEN RESUME PREVIEW MODAL (mounts ResumePreview only while open) */}
      {view !== "overview" && mobilePreviewOpen && (
        <MobilePreviewModal
          open={mobilePreviewOpen}
          onOpenChange={setMobilePreviewOpen}
          resumeName={activeResume.name}
          pageFormat={c.document.pageFormat}
          onDownload={handleDownloadPdf}
          onOpenTemplates={() => setTemplateModalOpen(true)}
          returnFocusRef={previewButtonRef}
          renderPreview={({ zoom: modalZoom, onPageCountChange }) => (
            <ResumePreview
              resume={shownResume}
              zoom={modalZoom}
              printable={true}
              onPageCountChange={onPageCountChange}
            />
          )}
        />
      )}

      {/* ON-DEMAND PRINT HOST: ensures mobile Download works even when the preview modal is closed */}
      {!isDesktop && !mobilePreviewOpen && mobilePrintPending && (
        <div
          aria-hidden="true"
          className="mobile-print-host fixed -left-[9999px] top-0 opacity-0 pointer-events-none"
        >
          <ResumePreview resume={shownResume} zoom={1} printable={true} />
        </div>
      )}

      {/* APPLY A DESIGN TEMPLATE MODAL (Shared accessible full-screen modal on mobile) */}
      <ResponsiveModal
        open={templateModalOpen}
        onOpenChange={setTemplateModalOpen}
        title="Apply a design template"
        variant="fullscreen"
        historyKey="template-gallery"
        className="bg-[#F6F5F8] dark:bg-background"
        contentClassName="flex flex-col overflow-hidden p-0"
      >
        <div className="px-4 sm:px-6 lg:px-8 py-3 border-b border-slate-200/70 dark:border-border bg-[#F6F5F8] dark:bg-background shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-max sm:flex-wrap sm:min-w-0">
            {[
              { id: "All Templates", icon: null },
              { id: "Popular", icon: Star },
              { id: "Simple", icon: Briefcase },
              { id: "Modern", icon: Layers },
              { id: "Creative", icon: Palette },
            ].map((cat) => {
              const Icon = cat.icon;
              const active = templateFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTemplateFilter(cat.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition border cursor-pointer ${
                    active
                      ? "bg-white border-brand-primary text-[#18152B] shadow-xs ring-2 ring-brand-primary/15"
                      : "bg-white/70 border-slate-200/90 text-slate-600 hover:bg-white hover:text-[#18152B]"
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5 text-slate-600" />}
                  <span>{cat.id}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain thin-scroll p-4 sm:p-6 lg:p-8 pb-safe">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {DESIGN_TEMPLATES.filter(
              (t) => templateFilter === "All Templates" || t.categories.includes(templateFilter),
            ).map((tpl) => {
              const isSelected = c.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    updateActiveResume((r) => ({
                      ...r,
                      customize: applyTemplatePatch(r.customize, tpl.patch),
                    }));
                    setTemplateModalOpen(false);
                    showToast(`Applied ${tpl.name} template (Cmd/Ctrl+Z to undo)`);
                  }}
                  className="group text-left flex flex-col gap-2 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary rounded-xl cursor-pointer"
                >
                  <div
                    className={`relative w-full rounded-xl overflow-hidden bg-white shadow-sm group-hover:shadow-xl group-hover:-translate-y-0.5 transition duration-200 border-2 ${
                      isSelected
                        ? "border-brand-primary ring-4 ring-brand-primary/15"
                        : "border-slate-200/80 group-hover:border-brand-primary/50"
                    }`}
                  >
                    <TemplateMiniPreview template={tpl} />
                    {isSelected && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-brand-primary text-white text-[10px] font-bold shadow-sm flex items-center gap-1">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-extrabold tracking-wide uppercase px-0.5 ${isSelected ? "text-brand-primary" : "text-[#18152B] dark:text-foreground"}`}
                  >
                    {tpl.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </ResponsiveModal>

      {/* ADD CONTENT WINDOW */}
      <AddContentDialog
        open={addSectionOpen}
        onOpenChange={setAddSectionOpen}
        onAdd={addNewSection}
        onImport={() => pickImportFile(true)}
        importing={importing}
      />

      {/* RENAME MODAL (Shared accessible sheet/dialog) */}
      <ResponsiveModal
        open={Boolean(renamingId)}
        onOpenChange={(next) => !next && setRenamingId(null)}
        title="Rename Resume"
        variant="sheet"
        contentClassName="p-5 space-y-5"
      >
        <input
          type="text"
          aria-label="Resume name"
          autoFocus
          value={renameDraft}
          onChange={(e) => setRenameDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && renameDraft.trim()) {
              setResumes((prev) =>
                prev.map((r) =>
                  r.id === renamingId
                    ? { ...r, name: renameDraft.trim(), updatedAt: new Date().toISOString() }
                    : r,
                ),
              );
              setRenamingId(null);
              showToast("Resume renamed");
            }
          }}
          className="w-full px-3.5 py-3 rounded-xl bg-[#F3F2F7] dark:bg-muted text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setRenamingId(null)}
            className="touch-target px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!renameDraft.trim()) return;
              setResumes((prev) =>
                prev.map((r) =>
                  r.id === renamingId
                    ? { ...r, name: renameDraft.trim(), updatedAt: new Date().toISOString() }
                    : r,
                ),
              );
              setRenamingId(null);
              showToast("Resume renamed");
            }}
            className="touch-target px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#292524] text-white hover:bg-[#1C1917] cursor-pointer"
          >
            Save
          </button>
        </div>
      </ResponsiveModal>

      {/* CONFIRMATION MODAL (Shared accessible dialog) */}
      <ResponsiveModal
        open={Boolean(confirmState)}
        onOpenChange={(next) => !next && setConfirmState(null)}
        title={confirmState?.title || "Confirm action"}
        variant="dialog"
        contentClassName="p-5 space-y-5"
      >
        <p className="text-sm text-muted-foreground">{confirmState?.message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmState(null)}
            className="touch-target px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => confirmState?.onConfirm?.()}
            className="touch-target px-4 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
          >
            {confirmState?.confirmLabel || "Confirm"}
          </button>
        </div>
      </ResponsiveModal>

      {/* TOAST */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-[60] max-w-sm bg-[#18152B] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ResumeFlowStudio />
    </ErrorBoundary>
  );
}
