// @ts-nocheck -- migrated as-is from an untyped single-file source; type new code in separate modules.
import React, { Suspense, lazy, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { MobileEditorBars } from '@/components/MobileEditorBars';
import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { useIsDesktopLayout, useVirtualKeyboardOpen } from '@/hooks/use-media-query';

const MobilePreviewModal = lazy(() => import('@/components/MobilePreviewModal').then((m) => ({ default: m.MobilePreviewModal })));
import { RichTextField } from '@/components/RichTextField';
import { PillSlider } from '@/components/ui/pill-slider';
import { parseInlineMarks, textParagraphs, runsToMarkdown } from '@/lib/rich-text';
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
  ChevronUp,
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
} from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useResumeAccount } from '@/hooks/use-resume-account';
import { AccountButton, AccountDialog, ACCOUNT_STATUS_TEXT } from '@/components/ResumeAccount';
import { ConflictDialog, ResumeSyncBadge, SyncStatus } from '@/components/ResumeSync';
import { runResumeAi } from '@/lib/resume-ai.functions';
import { RESUME_AI_MAX_PROMPT_CHARS } from '@/lib/resume-ai';
import { usePagedLayout } from '@/lib/resume-pagination';
import { AppSidebar } from '@/components/AppSidebar';
import { AddContentDialog, ScaledPage, SectionIcon, StartScreen } from '@/components/ResumeStart';
import { blankPersonal, buildSection, deleteResumeFromList, isEmptyResume, isUntouchedBlank, johnDoeContent } from '@/lib/resume-starters';
import { IMPORT_ACCEPT, ResumeImportError, extractResumeText, importedToContent } from '@/lib/resume-import';
import {
  isSectionVisible,
  isSubheadingVisible,
  normalizeSectionVisibility,
  reorderSectionSubheadings,
  SUMMARY_SUBHEADING_ID,
  updateSubheadingVisibility,
  addPageBreak,
  applyLayoutRowOrder,
  removePageBreak,
  sectionsStartingNewPage,
} from '@/lib/resume-content';
import { FORMAT_LABELS, groupByEmployer, hasSectionControls, resolveSectionOptions, sectionControls, splitSkillLevel } from '@/lib/resume-section-options';
import { getSectionFieldConfig } from '@/lib/section-field-config';
import { MonthPicker } from '@/components/ui/date-pickers';
import { ensureFontLoaded, fontStack } from '@/lib/resume-fonts';
import { DATE_FORMAT_OPTIONS, formatDateRange } from '@/lib/resume-dates';
import { useClickOutside } from '@/hooks/use-click-outside';
import { FontPicker } from '@/components/FontPicker';
import { SectionOrderList } from '@/components/SectionOrderList';
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const PAGE_GAP_PX = 32;
const MM_TO_PX = 96 / 25.4;

// ============================================================================
// CONSTANTS & DEFAULT DATA
// ============================================================================

const STORAGE_KEY = 'resumeflow_studio_v1';
const BYOK_KEY_STORAGE = 'resumeflow_byok_key_v1';
const BYOK_MODEL_STORAGE = 'resumeflow_byok_model_v1';

const PRESET_COLORS = [
  { name: 'Executive Navy', hex: '#1B365D' },
  { name: 'Royal Blue', hex: '#1D4ED8' },
  { name: 'Indigo', hex: '#4338CA' },
  { name: 'Slate', hex: '#1E293B' },
  { name: 'Teal', hex: '#0F766E' },
  { name: 'Hunter Green', hex: '#2D4A3E' },
  { name: 'Burgundy', hex: '#9F1239' },
  { name: 'Charcoal', hex: '#27272A' },
];

const CUSTOMIZE_NAV = [
  { id: 'document', label: 'Document' },
  { id: 'templates', label: 'Templates' },
  { id: 'layout', label: 'Layout' },
  { id: 'font-size', label: 'Font Size' },
  { id: 'spacing', label: 'Spacing' },
  { id: 'entries', label: 'Entries' },
  { id: 'headings', label: 'Headings' },
  { id: 'font', label: 'Font' },
  { id: 'colors', label: 'Colors' },
  { id: 'header', label: 'Header' },
  { id: 'photo', label: 'Photo' },
  { id: 'links', label: 'Links' },
  { id: 'footer', label: 'Footer' },
  { id: 'sections', label: 'Sections' },
];

const DESIGN_TEMPLATES = [
  {
    id: 'classic-clear',
    name: 'CLASSIC CLEAR',
    categories: ['Popular', 'Simple'],
    preview: { variant: 'standard', accent: '#1e293b', align: 'left', heading: 'line', cols: 1 },
    patch: {
      template: 'classic-clear',
      templateVariant: 'standard',
      sidebarBg: '',
      bannerBg: '',
      sidebarText: '',
      layout: { columns: 'one' },
      font: { body: 'Merriweather', name: 'Merriweather' },
      fontSize: { base: 9.5, fullNameOffset: 10, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 13 },
      colors: { applyTo: 'full', mode: 'single', primary: '#1e293b', secondary: '#475569' },
      headings: { style: 0, capitalization: 'uppercase', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'right', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'inline', separator: 'bar', sameLineTitle: true, photoPos: 'right' },
      photo: { size: 68, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'atlantic-blue',
    name: 'ATLANTIC BLUE',
    categories: ['Popular', 'Modern'],
    preview: { variant: 'sidebar-dark', bg: '#1e3a5f', accent: '#1e3a5f', photo: 'circle', heading: 'icon-center' },
    patch: {
      template: 'atlantic-blue',
      templateVariant: 'sidebar-dark',
      sidebarBg: '#1e3a5f',
      bannerBg: '',
      sidebarText: '#ffffff',
      layout: { columns: 'two' },
      font: { body: 'Source Sans 3', name: 'Merriweather' },
      fontSize: { base: 9.5, fullNameOffset: 11, titleOffset: 2.5, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#1e3a5f', secondary: '#475569' },
      headings: { style: 0, capitalization: 'uppercase', icons: 'filled', centered: true },
      entries: { structure: 'full', datePos: 'below', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'stacked', separator: 'icon', sameLineTitle: false, photoPos: 'sidebar' },
      photo: { size: 78, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'mercury-flow',
    name: 'MERCURY FLOW',
    categories: ['Modern'],
    preview: { variant: 'banner-soft', bg: '#f3f4f6', accent: '#334155', photo: 'left-circle', heading: 'band-center', entryCols: true },
    patch: {
      template: 'mercury-flow',
      templateVariant: 'banner-soft',
      sidebarBg: '',
      bannerBg: '#f3f4f6',
      sidebarText: '#1e293b',
      layout: { columns: 'one' },
      font: { body: 'Inter', name: 'Inter' },
      fontSize: { base: 9.5, fullNameOffset: 10, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.28, elementGap: 11, marginX: 15, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#334155', secondary: '#64748b' },
      headings: { style: 5, capitalization: 'capitalize', icons: 'none', centered: true },
      entries: { structure: 'columns', datePos: 'right', headerSplit: 'auto', italicCompany: false, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'two-col', separator: 'icon', sameLineTitle: false, photoPos: 'left' },
      photo: { size: 74, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'true-blue',
    name: 'TRUE BLUE',
    categories: ['Popular', 'Simple'],
    preview: { variant: 'standard', accent: '#1d4ed8', align: 'left', heading: 'line', cols: 1 },
    patch: {
      template: 'true-blue',
      templateVariant: 'standard',
      sidebarBg: '',
      bannerBg: '',
      sidebarText: '',
      layout: { columns: 'one' },
      font: { body: 'Source Sans 3', name: 'Source Sans 3' },
      fontSize: { base: 10, fullNameOffset: 12, titleOffset: 2.5, headingOffset: 1, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 14, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#1d4ed8', secondary: '#3b82f6' },
      headings: { style: 0, capitalization: 'capitalize', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'right', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'inline', separator: 'icon', sameLineTitle: false, photoPos: 'right' },
      photo: { size: 68, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'precision-line',
    name: 'PRECISION LINE',
    categories: ['Simple'],
    preview: { variant: 'standard', accent: '#0f4c5c', align: 'center', heading: 'line', cols: 1, dense: true },
    patch: {
      template: 'precision-line',
      templateVariant: 'standard',
      sidebarBg: '',
      bannerBg: '',
      sidebarText: '',
      layout: { columns: 'one' },
      font: { body: 'Source Sans 3', name: 'Source Sans 3' },
      fontSize: { base: 9.5, fullNameOffset: 11, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.18, elementGap: 8, marginX: 10, marginY: 10 },
      colors: { applyTo: 'full', mode: 'single', primary: '#0f4c5c', secondary: '#334155' },
      headings: { style: 0, capitalization: 'uppercase', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'right', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'center', arrangement: 'inline', separator: 'bar', sameLineTitle: false, photoPos: 'right' },
      photo: { size: 64, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'hunter-green',
    name: 'HUNTER GREEN',
    categories: ['Creative'],
    preview: { variant: 'sidebar-dark', bg: '#2d4a3e', accent: '#2d4a3e', photo: 'none', heading: 'line' },
    patch: {
      template: 'hunter-green',
      templateVariant: 'sidebar-dark',
      sidebarBg: '#2d4a3e',
      bannerBg: '',
      sidebarText: '#ffffff',
      layout: { columns: 'two' },
      font: { body: 'Merriweather', name: 'Merriweather' },
      fontSize: { base: 9.5, fullNameOffset: 10, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#2d4a3e', secondary: '#4b5563' },
      headings: { style: 0, capitalization: 'capitalize', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'below', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'stacked', separator: 'icon', sameLineTitle: false, photoPos: 'sidebar' },
      photo: { size: 72, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'cobalt-edge',
    name: 'COBALT EDGE',
    categories: ['Modern'],
    preview: { variant: 'banner-dark', bg: '#0f3d6e', accent: '#0f3d6e', photo: 'right-circle', heading: 'line' },
    patch: {
      template: 'cobalt-edge',
      templateVariant: 'banner-dark',
      sidebarBg: '',
      bannerBg: '#0f3d6e',
      sidebarText: '#ffffff',
      layout: { columns: 'one' },
      font: { body: 'Source Sans 3', name: 'Merriweather' },
      fontSize: { base: 10, fullNameOffset: 12, titleOffset: 3, headingOffset: 1, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 12 },
      colors: { applyTo: 'header', mode: 'single', primary: '#0f3d6e', secondary: '#475569' },
      headings: { style: 0, capitalization: 'capitalize', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'right', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'inline', separator: 'icon', sameLineTitle: true, photoPos: 'right' },
      photo: { size: 74, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'slate-focus',
    name: 'SLATE FOCUS',
    categories: ['Creative'],
    preview: { variant: 'sidebar-dark', bg: '#27272a', accent: '#27272a', photo: 'square', heading: 'line' },
    patch: {
      template: 'slate-focus',
      templateVariant: 'sidebar-dark',
      sidebarBg: '#27272a',
      bannerBg: '',
      sidebarText: '#ffffff',
      layout: { columns: 'two' },
      font: { body: 'Inter', name: 'Inter' },
      fontSize: { base: 9.5, fullNameOffset: 10, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#27272a', secondary: '#52525b' },
      headings: { style: 0, capitalization: 'capitalize', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'below', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'stacked', separator: 'icon', sameLineTitle: false, photoPos: 'sidebar' },
      photo: { size: 84, shape: 'rounded', grayscale: false },
    },
  },
  {
    id: 'condensed-rule',
    name: 'CONDENSED RULE',
    categories: ['Simple'],
    preview: { variant: 'standard', accent: '#111827', align: 'left', heading: 'line', cols: 1, dense: true },
    patch: {
      template: 'condensed-rule',
      templateVariant: 'standard',
      sidebarBg: '',
      bannerBg: '',
      sidebarText: '',
      layout: { columns: 'one' },
      font: { body: 'Source Sans 3', name: 'Source Sans 3' },
      fontSize: { base: 9.5, fullNameOffset: 10, titleOffset: 3, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.15, elementGap: 8, marginX: 10, marginY: 10 },
      colors: { applyTo: 'full', mode: 'single', primary: '#111827', secondary: '#374151' },
      headings: { style: 0, capitalization: 'uppercase', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'right', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'inline', separator: 'bar', sameLineTitle: true, photoPos: 'right' },
      photo: { size: 64, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'classic-portrait',
    name: 'CLASSIC PORTRAIT',
    categories: ['Popular'],
    preview: { variant: 'standard', accent: '#111827', align: 'center', photo: 'top-center', heading: 'line', cols: 1 },
    patch: {
      template: 'classic-portrait',
      templateVariant: 'standard',
      sidebarBg: '',
      bannerBg: '',
      sidebarText: '',
      layout: { columns: 'one' },
      font: { body: 'Merriweather', name: 'Merriweather' },
      fontSize: { base: 9.5, fullNameOffset: 11, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#111827', secondary: '#4b5563' },
      headings: { style: 0, capitalization: 'uppercase', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'right', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'center', arrangement: 'inline', separator: 'icon', sameLineTitle: false, photoPos: 'top' },
      photo: { size: 74, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'sage-green',
    name: 'SAGE GREEN',
    categories: ['Creative'],
    preview: { variant: 'sidebar-light', bg: '#d1dfd4', accent: '#2f5241', photo: 'none', heading: 'line' },
    patch: {
      template: 'sage-green',
      templateVariant: 'sidebar-light',
      sidebarBg: '#d1dfd4',
      bannerBg: '',
      sidebarText: '#1f2937',
      layout: { columns: 'two' },
      font: { body: 'Merriweather', name: 'Merriweather' },
      fontSize: { base: 9.5, fullNameOffset: 10, titleOffset: 2, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 12, marginY: 12 },
      colors: { applyTo: 'full', mode: 'single', primary: '#2f5241', secondary: '#4b5563' },
      headings: { style: 0, capitalization: 'capitalize', icons: 'none', centered: false },
      entries: { structure: 'full', datePos: 'below', headerSplit: 'auto', italicCompany: true, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'stacked', separator: 'icon', sameLineTitle: false, photoPos: 'sidebar' },
      photo: { size: 72, shape: 'circle', grayscale: false },
    },
  },
  {
    id: 'atlantic-standard',
    name: 'ATLANTIC STANDARD',
    categories: ['Modern'],
    preview: { variant: 'banner-dark', bg: '#1e293b', accent: '#1e293b', photo: 'none', heading: 'band-center', entryCols: true },
    patch: {
      template: 'atlantic-standard',
      templateVariant: 'banner-dark',
      sidebarBg: '',
      bannerBg: '#1e293b',
      sidebarText: '#ffffff',
      layout: { columns: 'one' },
      font: { body: 'Inter', name: 'Inter' },
      fontSize: { base: 9.5, fullNameOffset: 11, titleOffset: 3, headingOffset: 0.5, entryHeaderOffset: 0 },
      spacing: { lineHeight: 1.25, elementGap: 10, marginX: 15, marginY: 12 },
      colors: { applyTo: 'header', mode: 'single', primary: '#1e293b', secondary: '#475569' },
      headings: { style: 5, capitalization: 'uppercase', icons: 'outline', centered: true },
      entries: { structure: 'columns', datePos: 'right', headerSplit: 'auto', italicCompany: false, separator: ' | ' },
      header: { alignment: 'left', arrangement: 'inline', separator: 'icon', sameLineTitle: true, photoPos: 'right' },
      photo: { size: 68, shape: 'circle', grayscale: false },
    },
  },
];

const DEFAULT_CUSTOMIZE = {
  document: {
    language: 'English (UK)',
    dateFormat: 'MMM YYYY',
    pageFormat: 'A4',
  },
  template: 'classic-clear',
  templateVariant: 'standard',
  sidebarBg: '',
  bannerBg: '',
  sidebarText: '',
  layout: {
    columns: 'one',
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
  entries: {
    structure: 'full',
    datePos: 'right',
    headerSplit: 'auto',
    italicCompany: true,
    separator: ' | ',
  },
  headings: {
    style: 0,
    capitalization: 'uppercase',
    icons: 'none',
    centered: false,
  },
  font: {
    body: 'Source Sans 3',
    name: 'same',
  },
  colors: {
    applyTo: 'full',
    mode: 'single',
    primary: '#1B365D',
    secondary: '#475569',
  },
  header: {
    alignment: 'left',
    arrangement: 'inline',
    separator: 'bar',
    sameLineTitle: true,
    photoPos: 'right',
  },
  photo: {
    size: 72,
    shape: 'circle',
    grayscale: false,
  },
  links: {
    clickable: true,
    hideHttps: true,
    showIcons: false,
  },
  footer: {
    showPageNumbers: false,
    customText: '',
  },
  sections: {
    skillsFormat: 'inline',
    bulletStyle: '•',
  },
};

function createSampleResume(id = 'resume-ba-default', name = 'BA Resume') {
  return {
    id,
    name,
    updatedAt: new Date().toISOString(),
    personal: {
      fullName: 'Aarav Sharma',
      title: 'Senior Business Analyst',
      photo: '',
      contactOrder: ['email', 'phone', 'location', 'linkedin', 'website'],
      email: 'aarav.sharma@example.com',
      phone: '+91 98765 43210',
      location: 'Gurugram, HR',
      linkedin: 'https://www.linkedin.com/in/aarav-sharma-ba/',
      website: '',
    },
    sections: [
      {
        id: 'sec-summary',
        type: 'summary',
        title: 'Summary',
        visible: true,
        column: 'main',
        summaryText:
          'Senior Business Analyst with 4+ years of experience driving end-to-end product delivery and lifecycle management for a **$12M ARR SaaS platform** on Salesforce, serving **60k+ enterprise users**. Proven track record of translating complex regulatory mandates (EMA, MHRA) into compliant product features while maintaining **zero client audit observations**.',
      },
      {
        id: 'sec-exp',
        type: 'experience',
        title: 'Work Experience',
        visible: true,
        column: 'main',
        items: [
          {
            id: 'exp-1',
            role: 'Business Analyst',
            org: 'Cognizant Technology Solutions',
            location: 'Gurugram',
            startDate: '2023-09',
            endDate: '',
            present: true,
            description:
              '• Led requirements and delivery for **EMA and MHRA-mandated MIR form releases**—ensuring **zero compliance gaps** and uninterrupted customer operations.\n• Acted as **Product SME** in a **3-day enterprise client audit** involving **90+ stakeholders**, closing the audit with **zero findings**.\n• Drove end-to-end product lifecycle for **50+ features**, from elicitation and FSD documentation through **UAT sign-off**, optimising workflows using **Jira** and **Microsoft Copilot**.\n• Coordinated a **25+ member cross-functional team** across Dev, QA, and Compliance to deliver **8 major and 3 patch releases** on schedule.',
          },
          {
            id: 'exp-2',
            role: 'Sales Consultant',
            org: 'Policybazaar.com',
            location: 'Gurugram',
            startDate: '2019-06',
            endDate: '2020-05',
            present: false,
            description:
              '• Scaled monthly revenue targets by **13x (INR 75K to INR 10L)** in 10 months, consistently **overachieving quotas at 120%+**.\n• Managed a high-volume advisory pipeline, **consulting 10,000+ retail and HNI clients** on financial regulations and product suitability.',
          },
        ],
      },
      {
        id: 'sec-intern',
        type: 'internship',
        title: 'Internship',
        visible: true,
        column: 'main',
        items: [
          {
            id: 'int-1',
            role: 'Business Analyst - ESG',
            org: 'Hedge Vision Systems',
            location: 'Noida',
            startDate: '2023-05',
            endDate: '2023-08',
            present: false,
            description:
              '• Built KPI tracking models for **15+ ESG reporting metrics**, cutting manual quarterly data reconciliation time by **35%**.',
          },
        ],
      },
      {
        id: 'sec-edu',
        type: 'education',
        title: 'Education',
        visible: true,
        column: 'sidebar',
        items: [
          {
            id: 'edu-1',
            role: 'MBA in Business Analytics & Strategy',
            org: 'Management Development Institute (MDI)',
            location: 'Gurugram',
            startDate: '2021-07',
            endDate: '2023-04',
            present: false,
            description: 'Dean’s Merit List · Specialized in Product Strategy & Data Modeling.',
          },
          {
            id: 'edu-2',
            role: 'B.Tech in Computer Science',
            org: 'Delhi Technological University',
            location: 'New Delhi',
            startDate: '2015-08',
            endDate: '2019-05',
            present: false,
            description: 'First Class with Distinction.',
          },
        ],
      },
      {
        id: 'sec-skills',
        type: 'skills',
        title: 'Skills',
        visible: true,
        column: 'sidebar',
        skills: [
          {
            id: 'sk-1',
            group: 'Product & BA',
            items: 'BRD/FSD, User Stories, UAT, Agile/Scrum, Roadmap Prioritization, Stakeholder Management',
          },
          {
            id: 'sk-2',
            group: 'Tools & Analytics',
            items: 'Jira, Confluence, Salesforce, SQL, Power BI, Excel, Figma, Microsoft Copilot',
          },
        ],
      },
      {
        id: 'sec-certs',
        type: 'certifications',
        title: 'Certifications',
        visible: true,
        column: 'sidebar',
        items: [
          {
            id: 'cert-1',
            role: 'Certified Scrum Product Owner (CSPO)',
            org: 'Scrum Alliance',
            location: '',
            startDate: '2024-02',
            endDate: '',
            present: false,
            description: '',
          },
          {
            id: 'cert-2',
            role: 'Salesforce Certified Business Analyst',
            org: 'Salesforce',
            location: '',
            startDate: '2023-11',
            endDate: '',
            present: false,
            description: '',
          },
        ],
      },
    ],
    customize: JSON.parse(JSON.stringify(DEFAULT_CUSTOMIZE)),
  };
}

function applyTemplatePatch(customize, patch) {
  const merged = { ...customize, ...patch };
  for (const key of ['layout', 'font', 'fontSize', 'spacing', 'colors', 'headings', 'entries', 'header', 'photo']) {
    merged[key] = { ...customize[key], ...(patch[key] || {}) };
  }
  return merged;
}

// A resume with only the title block. `started` is false for the placeholder a
// first-time visitor holds until they choose a template or import a file.
function createBlankResume(id = 'resume-new', name = 'Resume 1', started = false, template = null) {
  const customize = JSON.parse(JSON.stringify(DEFAULT_CUSTOMIZE));
  return {
    id,
    name,
    updatedAt: new Date().toISOString(),
    ...(started ? { started: true } : {}),
    personal: blankPersonal(),
    sections: [],
    customize: template ? applyTemplatePatch(customize, template.patch) : customize,
  };
}

// Each template drawn with the made-up sample person, for the start screen.
const templateSampleCache = new Map();
function templateSample(template) {
  if (!templateSampleCache.has(template.id)) {
    templateSampleCache.set(template.id, {
      ...createBlankResume(`sample-${template.id}`, template.name, true, template),
      ...johnDoeContent(),
    });
  }
  return templateSampleCache.get(template.id);
}

// ============================================================================
// SAFE STORAGE MIGRATION & HELPER FUNCTIONS
// ============================================================================

export function deepMergeResume(raw) {
  const base = createSampleResume(raw?.id || `resume-${Date.now()}`, raw?.name || 'Untitled Resume');
  const rc = raw?.customize || {};
  return {
    ...base,
    ...raw,
    personal: {
      ...base.personal,
      ...(raw?.personal || {}),
      contactOrder: Array.isArray(raw?.personal?.contactOrder)
        ? raw.personal.contactOrder
        : base.personal.contactOrder,
    },
    sections: (Array.isArray(raw?.sections) ? raw.sections : base.sections).map(normalizeSectionVisibility),
    customize: {
      ...DEFAULT_CUSTOMIZE,
      ...rc,
      document: { ...DEFAULT_CUSTOMIZE.document, ...(rc.document || {}) },
      layout: { ...DEFAULT_CUSTOMIZE.layout, ...(rc.layout || {}) },
      fontSize: { ...DEFAULT_CUSTOMIZE.fontSize, ...(rc.fontSize || {}) },
      spacing: { ...DEFAULT_CUSTOMIZE.spacing, ...(rc.spacing || {}) },
      entries: { ...DEFAULT_CUSTOMIZE.entries, ...(rc.entries || {}) },
      headings: { ...DEFAULT_CUSTOMIZE.headings, ...(rc.headings || {}) },
      font: { ...DEFAULT_CUSTOMIZE.font, ...(rc.font || {}) },
      colors: { ...DEFAULT_CUSTOMIZE.colors, ...(rc.colors || {}) },
      header: { ...DEFAULT_CUSTOMIZE.header, ...(rc.header || {}) },
      photo: { ...DEFAULT_CUSTOMIZE.photo, ...(rc.photo || {}) },
      links: { ...DEFAULT_CUSTOMIZE.links, ...(rc.links || {}) },
      footer: { ...DEFAULT_CUSTOMIZE.footer, ...(rc.footer || {}) },
      sections: { ...DEFAULT_CUSTOMIZE.sections, ...(rc.sections || {}) },
    },
  };
}

function cleanUrlDisplay(url, hideHttps = true) {
  if (!url) return '';
  let out = String(url).trim();
  if (hideHttps) {
    out = out.replace(/^https?:\/\/(www\.)?/i, '');
  }
  return out.replace(/\/$/, '');
}

function getSectionIcon(type, className = 'w-4 h-4') {
  switch (type) {
    case 'summary':
      return <User className={className} />;
    case 'experience':
    case 'internship':
      return <Briefcase className={className} />;
    case 'education':
      return <GraduationCap className={className} />;
    case 'skills':
      return <Sparkles className={className} />;
    case 'certifications':
    case 'awards':
      return <Award className={className} />;
    case 'projects':
      return <FolderKanban className={className} />;
    default:
      return <SectionIcon kind={type} className={className} />;
  }
}


function formatRelativeTime(iso) {
  if (!iso) return 'just now';
  try {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
  } catch {
    return 'recently';
  }
}

function renderInlineRichText(text) {
  if (!text) return null;
  const runs = parseInlineMarks(String(text));
  const renderRuns = (items) => items.map((run, idx) => {
    let node = run.text.split('\n').map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}{line}</React.Fragment>);
    if (run.italic) node = <em className="italic">{node}</em>;
    if (run.bold) node = <strong className="font-bold">{node}</strong>;
    if (run.underline) node = <u>{node}</u>;
    if (run.href) node = <a href={run.href} target="_blank" rel="noopener noreferrer" className="underline">{node}</a>;
    return <React.Fragment key={idx}>{node}</React.Fragment>;
  });
  if (runs.some((run) => run.align && run.align !== 'left')) {
    return textParagraphs(runs).map((paragraph, idx) => <span key={idx} style={{ display: 'block', textAlign: paragraph.align }}>{renderRuns(paragraph.runs)}</span>);
  }
  return renderRuns(runs);
}

function SortableSubheadingRow({ id, label, description = '', visible, sortable = true, onToggle, onOpen, onMove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !sortable });
  const visibilityLabel = `${visible ? 'Hide' : 'Show'} ${label}`;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 rounded-xl border bg-white ${
        isDragging ? 'z-10 relative border-[#5B45FF] shadow-lg' : visible ? 'border-slate-200/80' : 'border-slate-200/80 opacity-60'
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={!sortable}
        aria-label={`Reorder ${label}`}
        aria-keyshortcuts="ArrowUp ArrowDown"
        title={sortable ? 'Hold and drag, or use arrow keys to reorder' : 'Summary has one subheading'}
        onKeyDown={(event) => {
          if (!sortable || !onMove) return;
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            onMove(event.key === 'ArrowUp' ? -1 : 1);
          }
        }}
        className="p-1.5 -ml-1 text-slate-400 cursor-grab active:cursor-grabbing touch-none hover:text-[#5B45FF] disabled:cursor-default disabled:opacity-40"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <button type="button" onClick={onOpen} aria-label={`Edit ${label}`} className="min-w-0 text-left py-1 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#5B45FF]">
        <span className="block text-sm font-semibold text-[#18152B] wrap-break-word">{label}</span>
        {description && <span className="text-xs text-slate-500 mt-1 line-clamp-2 wrap-break-word">{description}</span>}
      </button>
      <button
        type="button"
        onClick={onToggle}
        aria-label={visibilityLabel}
        title={visibilityLabel}
        className="p-2 rounded-lg text-slate-500 hover:bg-[#F3F0FF] hover:text-[#5B45FF]"
      >
        {visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
      </button>
    </div>
  );
}

function serializeResumeForAI(resume) {
  const lines = [];
  lines.push(`Name: ${resume.personal.fullName}`);
  lines.push(`Title: ${resume.personal.title}`);
  lines.push(`Location: ${resume.personal.location}`);
  resume.sections.forEach((sec) => {
    if (!isSectionVisible(sec)) return;
    lines.push(`\n## ${sec.title}`);
    if (sec.type === 'summary') lines.push(parseInlineMarks(sec.summaryText || '').map((run) => run.text).join(''));
    if (sec.type === 'skills') {
      (sec.skills || []).filter(isSubheadingVisible).forEach((g) => lines.push(`${g.group}: ${g.items}`));
    }
    if (sec.items) {
      sec.items.filter(isSubheadingVisible).forEach((it) => {
        lines.push(`- ${it.role} at ${it.org} (${it.startDate} to ${it.present ? 'Present' : it.endDate})`);
        if (it.description) lines.push(parseInlineMarks(it.description).map((run) => run.text).join(''));
      });
    }
  });
  return lines.join('\n');
}

async function callGeminiAPI({ task, builtIn, systemPrompt, prompt, jsonSchema, customApiKey = '', model = 'gemini-3-flash-preview' }) {
  const apiKey = customApiKey.trim();

  // No personal Gemini key: use the app's built-in AI (runs on the server).
  if (!apiKey) {
    if (prompt.length > RESUME_AI_MAX_PROMPT_CHARS) {
      throw new Error('That is too much text for one AI request. Shorten the resume or job description and try again.');
    }
    const res = await builtIn({ data: { task, prompt } });
    if (res.error) throw new Error(res.error);
    return res.isJson ? JSON.parse(res.text) : res.text;
  }

  const targetModel = apiKey ? model || 'gemini-3-flash-preview' : 'gemini-3-flash-preview';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    ...(jsonSchema
      ? {
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: jsonSchema,
          },
        }
      : {}),
  };

  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`API error (${response.status}): ${errText.slice(0, 140) || 'Request failed'}`);
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty response from AI model.');
      return jsonSchema ? JSON.parse(text) : text;
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        await new Promise((res) => setTimeout(res, 1000 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr || new Error('AI request failed.');
}

// ============================================================================
// REACT ERROR BOUNDARY (Prevents Blank Screen & Offers 1-Click Recovery)
// ============================================================================

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('ResumeFlow ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF8F6] flex items-center justify-center p-6 font-sans">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[#18152B]">Something went wrong</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              ResumeFlow encountered an unexpected error. You can reset your saved local data to recover immediately.
            </p>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-left text-[11px] font-mono text-rose-700 break-words">
              {String(this.state.error?.message || this.state.error || 'Unknown runtime error')}
            </div>
            <button
              onClick={this.handleReset}
              className="w-full py-2.5 rounded-xl bg-[#F43F7A] hover:bg-[#e12e68] text-white text-sm font-bold shadow-sm transition"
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

function TemplateMiniPreview({ template }) {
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

export function ResumePreview({ resume, zoom = 1, printable = true, onPageCountChange = undefined }) {
  const { personal, sections, customize: c } = resume;
  const pageW = c.document.pageFormat === 'Letter' ? '215.9mm' : '210mm';
  const pageMinH = c.document.pageFormat === 'Letter' ? '279.4mm' : '297mm';

  const bodyFont = fontStack(c.font.body);
  const nameFont = c.font.name === 'same' ? bodyFont : fontStack(c.font.name);
  const basePt = c.fontSize.base;
  const namePt = basePt + c.fontSize.fullNameOffset;
  const titlePt = basePt + c.fontSize.titleOffset;
  const headingPt = basePt + c.fontSize.headingOffset;
  const entryHeaderPt = basePt + c.fontSize.entryHeaderOffset;

  const primaryColor = c.colors.primary;
  const secondaryColor = c.colors.mode === 'twotone' ? c.colors.secondary : primaryColor;
  const variant = c.templateVariant || 'standard';
  const isSidebarLayout = variant === 'sidebar-dark' || variant === 'sidebar-light';
  const isDarkSidebar = variant === 'sidebar-dark';
  const isDarkBanner = variant === 'banner-dark' || c.colors.applyTo === 'header';
  const isSoftBanner = variant === 'banner-soft';

  // PAGES: content that passes the end of a page moves to the next sheet
  const isLetter = c.document.pageFormat === 'Letter';
  const hasFooter = !isSidebarLayout && Boolean(c.footer.showPageNumbers || c.footer.customText);
  const sheetRef = useRef(null);
  const pageCount = usePagedLayout(
    sheetRef,
    {
      pageHeight: (isLetter ? 279.4 : 297) * MM_TO_PX,
      gap: PAGE_GAP_PX,
      marginTop: Math.max(6, c.spacing.marginY) * MM_TO_PX,
      marginBottom: Math.max(hasFooter ? 14 : 6, c.spacing.marginY) * MM_TO_PX,
    }
  );
  useEffect(() => {
    onPageCountChange?.(pageCount);
  }, [pageCount, onPageCountChange]);
  const sheetMinH = `calc(${pageCount} * ${pageMinH} + ${pageCount - 1} * var(--pb-gap))`;
  const sheetStyle = {
    '--pb-gap': `${PAGE_GAP_PX}px`,
    '--pb-pages': pageCount,
    '--pb-page-h': pageMinH,
    minHeight: sheetMinH,
    marginBottom: `calc((${sheetMinH}) * ${zoom - 1})`,
    marginLeft: `calc(${pageW} * ${(zoom - 1) / 2})`,
    marginRight: `calc(${pageW} * ${(zoom - 1) / 2})`,
    flexShrink: 0,
    isolation: 'isolate',
  };
  const renderPageChrome = (borderTopPx = 0, renderFooter = null) =>
    Array.from({ length: pageCount }, (_, k) => {
      const top = `calc(${k} * (${pageMinH} + var(--pb-gap)) - ${borderTopPx}px)`;
      return (
        <React.Fragment key={k}>
          <div
            className="pb-sheet"
            data-page-index={k + 1}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: k === 0 ? 0 : top,
              height: k === 0 ? `calc(${pageMinH} - ${borderTopPx}px)` : pageMinH,
              backgroundColor: '#ffffff',
              zIndex: -1,
            }}
          />
          {k > 0 && (
            <div
              className="no-print"
              data-testid="page-gap"
              style={{
                position: 'absolute',
                left: '-28px',
                right: '-28px',
                top: `calc(${k} * ${pageMinH} + ${k - 1} * var(--pb-gap) - ${borderTopPx}px)`,
                height: 'var(--pb-gap)',
                backgroundColor: '#F3EFEA',
                zIndex: 10,
              }}
            />
          )}
          {renderFooter && (
            <div style={{ position: 'absolute', left: 0, right: 0, top, height: pageMinH, pointerEvents: 'none' }}>
              {renderFooter(k)}
            </div>
          )}
        </React.Fragment>
      );
    });

  const contactMeta = {
    email: { value: personal.email, href: `mailto:${personal.email}`, icon: Mail },
    phone: { value: personal.phone, href: `tel:${personal.phone}`, icon: Phone },
    location: { value: personal.location, href: '', icon: MapPin },
    linkedin: {
      value: cleanUrlDisplay(personal.linkedin, c.links.hideHttps),
      href: personal.linkedin?.startsWith('http') ? personal.linkedin : `https://${personal.linkedin}`,
      icon: Linkedin,
    },
    website: {
      value: cleanUrlDisplay(personal.website, c.links.hideHttps),
      href: personal.website?.startsWith('http') ? personal.website : `https://${personal.website}`,
      icon: Globe,
    },
  };

  const activeContacts = (personal.contactOrder || ['email', 'phone', 'location', 'linkedin', 'website'])
    .map((key) => ({ key, ...contactMeta[key] }))
    .filter((item) => item.value && item.value.trim() !== '');

  const renderHeading = (sec, inverted = false) => {
    const styleIdx = c.headings.style;
    const isUpper = c.headings.capitalization === 'uppercase';
    const textTransform = isUpper ? 'uppercase' : 'capitalize';
    const isCentered = Boolean(c.headings.centered && !inverted);
    const activePrimary = inverted ? '#ffffff' : primaryColor;
    const baseTextColor = inverted ? '#ffffff' : styleIdx === 5 ? primaryColor : '#0f172a';

    const iconEl =
      c.headings.icons !== 'none' ? (
        <span
          className="inline-flex items-center justify-center mr-1.5"
          style={{
            color: inverted ? '#1b365d' : c.headings.icons === 'filled' ? '#ffffff' : primaryColor,
            backgroundColor: inverted
              ? '#ffffff'
              : c.headings.icons === 'filled'
              ? primaryColor
              : 'transparent',
            borderRadius: '4px',
            padding: c.headings.icons === 'filled' || inverted ? '2px' : '0px',
          }}
        >
          {getSectionIcon(sec.kind || sec.type, 'w-3.5 h-3.5')}
        </span>
      ) : null;

    const baseStyle = {
      fontSize: `${headingPt}pt`,
      fontWeight: 700,
      letterSpacing: isUpper ? '0.06em' : '0.01em',
      textTransform,
      color: baseTextColor,
      display: 'flex',
      alignItems: 'center',
      justifyContent: isCentered ? 'center' : 'flex-start',
      marginBottom: `${Math.max(4, c.spacing.elementGap * 0.6)}px`,
    };

    if (styleIdx === 0) {
      return (
        <h2 style={{ ...baseStyle, borderBottom: `1.5px solid ${inverted ? 'rgba(255,255,255,0.35)' : activePrimary}`, paddingBottom: '2px' }}>
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 1) {
      return (
        <div style={{ marginBottom: `${Math.max(4, c.spacing.elementGap * 0.6)}px` }}>
          <h2 style={{ ...baseStyle, marginBottom: '3px' }}>
            {iconEl}
            {sec.title}
          </h2>
          <div style={{ width: '32px', height: '2px', backgroundColor: activePrimary, margin: isCentered ? '0 auto' : '0' }} />
        </div>
      );
    }
    if (styleIdx === 2) {
      return (
        <h2 style={{ ...baseStyle, color: activePrimary, borderBottom: `1px solid ${inverted ? 'rgba(255,255,255,0.3)' : '#cbd5e1'}`, paddingBottom: '2px' }}>
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 3) {
      return (
        <h2 style={{ ...baseStyle, borderTop: `1px solid ${activePrimary}`, borderBottom: `1px solid ${activePrimary}`, padding: '3px 0' }}>
          {iconEl}
          {sec.title}
        </h2>
      );
    }
    if (styleIdx === 4) {
      return (
        <h2 style={{ ...baseStyle, borderLeft: `3.5px solid ${activePrimary}`, paddingLeft: '7px', color: activePrimary }}>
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
            backgroundColor: inverted ? 'rgba(255,255,255,0.14)' : '#f1f5f9',
            color: inverted ? '#ffffff' : '#1e293b',
            padding: '3.5px 8px',
            borderRadius: '3px',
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
    return (
      <h2 style={{ ...baseStyle, borderBottom: `1.5px dotted ${activePrimary}`, paddingBottom: '2px' }}>
        {iconEl}
        {sec.title}
      </h2>
    );
  };

  const renderDescription = (text, inverted = false) => {
    if (!text) return null;
    if (String(text).startsWith('@resume-rich:')) {
      return <div className="mt-1 space-y-0.5">{textParagraphs(parseInlineMarks(text)).map((paragraph, i) => {
        const runs = paragraph.runs.map((run) => ({ ...run }));
        const first = runs[0];
        const isBullet = first && /^[-•▪–▸*]\s+/.test(first.text);
        if (isBullet) first.text = first.text.replace(/^[-•▪–▸*]\s+/, '');
        return <div key={i} data-pb="" style={{ textAlign: paragraph.align }} className={inverted ? 'text-white/90' : ''}>
          {isBullet && <span style={{ color: inverted ? '#ffffff' : secondaryColor }}>{c.sections.bulletStyle} </span>}
          {renderInlineRichText(runsToMarkdown(runs.map((run) => ({ ...run, align: 'left' }))))}
        </div>;
      })}</div>;
    }
    const lines = String(text).split('\n').filter((l) => l.trim() !== '');
    return (
      <div className="mt-1 space-y-0.5">
        {lines.map((line, i) => {
          const trimmed = line.trim();
          const isBullet = /^[-•▪–▸*]\s+/.test(trimmed);
          const content = isBullet ? trimmed.replace(/^[-•▪–▸*]\s+/, '') : trimmed;
          if (isBullet) {
            return (
              <div key={i} data-pb="" className={`flex items-start gap-1.5 ${inverted ? 'text-white/90' : ''}`}>
                <span className="shrink-0 select-none" style={{ color: inverted ? '#ffffff' : secondaryColor }}>
                  {c.sections.bulletStyle}
                </span>
                <span>{renderInlineRichText(content)}</span>
              </div>
            );
          }
          return (
            <p key={i} data-pb="" className={inverted ? 'text-white/90' : ''}>
              {renderInlineRichText(content)}
            </p>
          );
        })}
      </div>
    );
  };

  const plainRichText = (text) => parseInlineMarks(text || '').map((run) => run.text).join('').trim();
  const sectionHasContent = (sec) => {
    if (sec.type === 'summary') return plainRichText(sec.summaryText) !== '';
    if (sec.type === 'skills') {
      return (sec.skills || []).some(
        (g) => isSubheadingVisible(g) && (Boolean(g.group?.trim()) || plainRichText(g.items) !== '')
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
          plainRichText(it.description) !== '')
    );
  };
  const optionsOf = (sec) => resolveSectionOptions(sec, c.sections.skillsFormat);
  const isHeaderSummary = (sec) => sec.type === 'summary' && optionsOf(sec).inHeader;
  const isShownInBody = (sec) => isSectionVisible(sec) && sectionHasContent(sec) && !isHeaderSummary(sec);
  const headerSummaries = sections.filter((sec) => isSectionVisible(sec) && sectionHasContent(sec) && isHeaderSummary(sec));
  const newPageIds = sectionsStartingNewPage(sections, isShownInBody, isSidebarLayout || c.layout.columns !== 'one', !isSidebarLayout && c.layout.columns === 'mix');

  const renderEntryTitle = (item, order, inverted, hideOrg = false) => {
    const first = order === 'org-first' && !hideOrg ? item.org : item.role;
    const second = hideOrg ? '' : order === 'org-first' ? item.role : item.org;
    const subtle = inverted ? 'text-white/85' : 'text-slate-700';
    return (
      <>
        <span className={`font-bold ${inverted ? 'text-white' : 'text-slate-900'}`}>{first}</span>
        {second && (
          <span className={c.entries.italicCompany ? `italic ${subtle}` : subtle}>
            {first ? ', ' : ''}
            {second}
          </span>
        )}
      </>
    );
  };

  const renderEntry = (item, inverted, order, hideOrg = false) => {
    const dateText = formatDateRange(item.startDate, item.endDate, item.present, c.document.dateFormat);
    const metaRight = [dateText, item.location].filter(Boolean).join(c.entries.separator || ' | ');

    if (c.entries.structure === 'columns' && !inverted) {
      return (
        <div key={item.id} data-pb="keep" data-pb-scope="" className="grid grid-cols-12 gap-3">
          <div className="col-span-3 text-[0.9em] text-slate-600 pt-0.5">
            <div>{dateText}</div>
            {item.location && <div className="text-slate-500">{item.location}</div>}
          </div>
          <div className="col-span-9">
            <div style={{ fontSize: `${entryHeaderPt}pt` }}>{renderEntryTitle(item, order, false, hideOrg)}</div>
            {renderDescription(item.description, false)}
          </div>
        </div>
      );
    }

    return (
      <div key={item.id} data-pb-scope="">
        <div
          data-pb="keep"
          className={
            c.entries.datePos === 'below' || inverted
              ? 'flex flex-col'
              : 'flex items-baseline justify-between gap-3 flex-wrap'
          }
        >
          <div style={{ fontSize: `${entryHeaderPt}pt` }}>{renderEntryTitle(item, order, inverted, hideOrg)}</div>
          {metaRight && (
            <div className={`text-[0.92em] shrink-0 ${inverted ? 'text-white/70' : 'text-slate-600'}`}>{metaRight}</div>
          )}
        </div>
        {renderDescription(item.description, inverted)}
      </div>
    );
  };

  const renderBubble = (text, key, inverted) => (
    <span
      key={key}
      className="px-2 py-0.5 rounded text-[0.9em] font-medium"
      style={{
        backgroundColor: inverted ? 'rgba(255,255,255,0.16)' : `${primaryColor}12`,
        color: inverted ? '#ffffff' : primaryColor,
      }}
    >
      {text}
    </span>
  );

  const renderSkills = (sec, opts, inverted) => {
    const groups = (sec.skills || []).filter(isSubheadingVisible);
    const plainItemsOf = (g) => parseInlineMarks(g.items || '').map((run) => run.text).join('');
    const skillsOf = (g) => {
      const raw = plainItemsOf(g);
      const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
      return parts.length > 0 ? parts : (g.group ? [g.group] : []);
    };
    const isRichBlock = (text) =>
      typeof text === 'string' && (text.startsWith('@resume-rich:') || text.includes('\n') || /^[-•▪–▸*]\s+/m.test(text));
    const strong = inverted ? 'text-white' : 'text-slate-900';
    const soft = inverted ? 'text-white/85' : 'text-slate-800';
    const columns = { display: 'grid', gridTemplateColumns: `repeat(${opts.columns}, minmax(0, 1fr))`, columnGap: '16px', rowGap: '6px' };

    if (opts.format === 'bubble') {
      return (
        <div data-pb="" className="flex flex-wrap gap-1.5">
          {groups.flatMap(skillsOf).map((skill, i) => renderBubble(skill, i, inverted))}
        </div>
      );
    }
    if (opts.format === 'grid') {
      return (
        <div style={columns}>
          {groups.map((g) => (
            <div key={g.id} data-pb="">
              {g.group && <div className={`font-bold ${strong}`}>{g.group}</div>}
              {g.items && (
                isRichBlock(g.items)
                  ? <div className={inverted ? 'text-white/80' : 'text-slate-700'}>{renderDescription(g.items, inverted)}</div>
                  : <div className={inverted ? 'text-white/80' : 'text-slate-700'}>{renderInlineRichText(g.items)}</div>
              )}
            </div>
          ))}
        </div>
      );
    }
    if (opts.format === 'compact') {
      return (
        <p data-pb="" className={soft}>
          {groups.map((g, i) => (
            <React.Fragment key={g.id}>
              {i > 0 && <span className="opacity-50"> · </span>}
              {g.group && <span className={`font-bold ${strong}`}>{g.group}{g.items ? ': ' : ''}</span>}
              {g.items && renderInlineRichText(g.items)}
            </React.Fragment>
          ))}
        </p>
      );
    }
    if (opts.format === 'level') {
      return (
        <div className="space-y-1.5">
          {groups.map((g) => (
            <div key={g.id} data-pb="">
              {g.group && <div className={`font-bold ${strong}`}>{g.group}</div>}
              <div style={{ ...columns, rowGap: '2px' }}>
                {skillsOf(g).map((skill, i) => {
                  const { name, level } = splitSkillLevel(skill);
                  return (
                    <div
                      key={i}
                      className="flex items-baseline justify-between gap-2"
                      style={{ borderBottom: `1px dotted ${inverted ? 'rgba(255,255,255,0.35)' : '#cbd5e1'}` }}
                    >
                      <span className={soft}>{name}</span>
                      {level && <span className={`text-[0.88em] shrink-0 ${inverted ? 'text-white/70' : 'text-slate-500'}`}>{level}</span>}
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
                {g.group}{g.items && !isRichBlock(g.items) ? ': ' : ''}
              </span>
            )}
            {g.items && (
              isRichBlock(g.items)
                ? <div className={soft}>{renderDescription(g.items, inverted)}</div>
                : <span className={soft}>{renderInlineRichText(g.items)}</span>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderEntries = (sec, opts, inverted) => {
    const items = sec.items.filter(isSubheadingVisible);
    const dateOf = (item) => formatDateRange(item.startDate, item.endDate, item.present, c.document.dateFormat);
    const meta = inverted ? 'text-white/70' : 'text-slate-600';

    if (opts.format === 'bubble') {
      return (
        <div data-pb="" className="flex flex-wrap gap-1.5">
          {items.map((item) => renderBubble(item.role || item.org, item.id, inverted))}
        </div>
      );
    }
    if (opts.format === 'compact') {
      return (
        <div className="space-y-0.5">
          {items.map((item) => (
            <div key={item.id} data-pb="" className="flex items-baseline justify-between gap-3">
              <div>{renderEntryTitle(item, opts.order, inverted)}</div>
              {dateOf(item) && <div className={`text-[0.92em] shrink-0 ${meta}`}>{dateOf(item)}</div>}
            </div>
          ))}
        </div>
      );
    }
    if (opts.format === 'grid') {
      return (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${opts.columns}, minmax(0, 1fr))`, columnGap: '16px', rowGap: `${c.spacing.elementGap * 0.85}px` }}>
          {items.map((item) => (
            <div key={item.id} data-pb-scope="">
              <div data-pb="keep">
                <div className={`font-bold ${inverted ? 'text-white' : 'text-slate-900'}`}>{item.role || item.org}</div>
                {item.role && item.org && <div className={inverted ? 'text-white/85' : 'text-slate-700'}>{item.org}</div>}
                {dateOf(item) && <div className={`text-[0.92em] ${meta}`}>{dateOf(item)}</div>}
              </div>
              {renderDescription(item.description, inverted)}
            </div>
          ))}
        </div>
      );
    }

    const groups = opts.groupPromotions ? groupByEmployer(items) : items.map((item) => ({ org: '', items: [item] }));
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: `${c.spacing.elementGap * 0.85}px` }}>
        {groups.map((group) => {
          const first = group.items[0];
          if (group.items.length === 1) return renderEntry(first, inverted, opts.order);
          return (
            <div key={`group-${first.id}`} data-pb-scope="" data-testid="employer-group">
              <div data-pb="keep" className={`font-bold ${inverted ? 'text-white' : 'text-slate-900'}`} style={{ fontSize: `${entryHeaderPt}pt` }}>
                {group.org}
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: `${c.spacing.elementGap * 0.6}px`,
                  marginTop: '2px',
                  paddingLeft: '10px',
                  borderLeft: `1.5px solid ${inverted ? 'rgba(255,255,255,0.35)' : '#cbd5e1'}`,
                }}
              >
                {group.items.map((item) => renderEntry(item, inverted, opts.order, true))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSection = (sec, inverted = false) => {
    if (!isShownInBody(sec)) return null;
    const opts = optionsOf(sec);

    return (
      <section
        key={sec.id}
        data-pb-scope=""
        data-pb-break={newPageIds.includes(sec.id) ? '' : undefined}
        style={{ marginBottom: `${c.spacing.elementGap * 1.3}px` }}
      >
        {(sec.type !== 'summary' || opts.showHeading) && React.cloneElement(renderHeading(sec, inverted), { 'data-pb': 'keep' })}

        {sec.type === 'summary' && (
          <p data-pb="" className={inverted ? 'text-white/90' : 'text-slate-800'}>{renderInlineRichText(sec.summaryText)}</p>
        )}

        {sec.type === 'skills' && renderSkills(sec, opts, inverted)}

        {sec.items && renderEntries(sec, opts, inverted)}
      </section>
    );
  };

  const isBorderAccent = c.colors.applyTo === 'border';
  const photoRadius = c.photo.shape === 'circle' ? '9999px' : c.photo.shape === 'rounded' ? '12px' : '2px';

  const visibleSections = sections.filter(isShownInBody);
  const mainSections = visibleSections.filter((s) => s.column !== 'sidebar');
  const sidebarSections = visibleSections.filter((s) => s.column === 'sidebar');

  // FULL-BLEED SIDEBAR TEMPLATES
  if (isSidebarLayout) {
    const sbBg = c.sidebarBg || primaryColor;
    const sbInverted = isDarkSidebar;
    const sbTextColor = c.sidebarText || (sbInverted ? '#ffffff' : '#1f2937');

    return (
      <div
        id={printable ? 'resume-print-area' : undefined}
        ref={sheetRef}
        className="transition-all duration-150 origin-top flex"
        style={{
          ...sheetStyle,
          width: pageW,
          transform: `scale(${zoom})`,
          fontFamily: bodyFont,
          fontSize: `${basePt}pt`,
          lineHeight: c.spacing.lineHeight,
          color: '#1e293b',
          position: 'relative',
        }}
      >
        {renderPageChrome()}
        <aside
          style={{
            width: '34%',
            backgroundColor: sbBg,
            color: sbTextColor,
            padding: `${c.spacing.marginY}mm ${Math.max(8, c.spacing.marginX * 0.7)}mm`,
          }}
          className="shrink-0 flex flex-col gap-4"
        >
          <div>
            <h1 style={{ fontFamily: nameFont, fontSize: `${namePt * 0.85}pt`, fontWeight: 700, lineHeight: 1.15, color: sbTextColor }}>
              {personal.fullName || 'Your Name'}
            </h1>
            {personal.title && (
              <div style={{ fontSize: `${titlePt * 0.9}pt`, fontStyle: 'italic', opacity: 0.88, marginTop: '3px' }}>
                {personal.title}
              </div>
            )}
            {headerSummaries.map((sec) => (
              <p key={sec.id} data-testid="header-summary" className="mt-2 text-[0.92em]">{renderInlineRichText(sec.summaryText)}</p>
            ))}
          </div>

          {personal.photo && (
            <div className="flex justify-center my-1">
              <img
                src={personal.photo}
                alt={personal.fullName}
                style={{
                  width: `${c.photo.size}px`,
                  height: `${c.photo.size}px`,
                  borderRadius: photoRadius,
                  objectFit: 'cover',
                  filter: c.photo.grayscale ? 'grayscale(100%)' : 'none',
                  border: sbInverted ? '2px solid rgba(255,255,255,0.35)' : '2px solid rgba(0,0,0,0.1)',
                }}
              />
            </div>
          )}

          {activeContacts.length > 0 && (
            <div className="space-y-1.5 text-[0.88em]">
              {activeContacts.map((item) => {
                const IconComp = item.icon;
                return (
                  <div key={item.key} data-pb="" className="flex items-start gap-2 break-all">
                    <IconComp className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-80" />
                    <span>{item.value}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-1">{sidebarSections.map((sec) => renderSection(sec, sbInverted))}</div>
        </aside>

        <div className="flex-1" style={{ padding: `${c.spacing.marginY}mm ${c.spacing.marginX}mm` }}>
          {mainSections.map((sec) => renderSection(sec, false))}
        </div>
      </div>
    );
  }

  // STANDARD & TOP-BANNER TEMPLATES
  const headerBg = isDarkBanner ? c.bannerBg || primaryColor : isSoftBanner ? c.bannerBg || '#f3f4f6' : 'transparent';
  const headerLightText = isDarkBanner;
  const photoPos = c.header.photoPos || 'right';

  const photoEl = personal.photo ? (
    <img
      src={personal.photo}
      alt={personal.fullName}
      style={{
        width: `${c.photo.size}px`,
        height: `${c.photo.size}px`,
        borderRadius: photoRadius,
        objectFit: 'cover',
        filter: c.photo.grayscale ? 'grayscale(100%)' : 'none',
        border: headerLightText ? '2px solid rgba(255,255,255,0.4)' : `2px solid ${primaryColor}22`,
      }}
      className="shrink-0"
    />
  ) : null;

  return (
    <div
      id={printable ? 'resume-print-area' : undefined}
      ref={sheetRef}
      className="transition-all duration-150 origin-top"
      style={{
        ...sheetStyle,
        width: pageW,
        transform: `scale(${zoom})`,
        fontFamily: bodyFont,
        fontSize: `${basePt}pt`,
        lineHeight: c.spacing.lineHeight,
        color: '#1e293b',
        borderTop: isBorderAccent ? `6px solid ${primaryColor}` : 'none',
        position: 'relative',
      }}
    >
      <header
        style={{
          padding:
            isDarkBanner || isSoftBanner
              ? `${c.spacing.marginY}mm ${c.spacing.marginX}mm ${c.spacing.marginY * 0.8}mm`
              : `${c.spacing.marginY}mm ${c.spacing.marginX}mm ${c.spacing.elementGap * 0.8}px`,
          backgroundColor: headerBg,
          color: headerLightText ? '#ffffff' : '#0f172a',
          textAlign: c.header.alignment,
        }}
      >
        <div
          className={`flex items-center gap-4 ${
            c.header.alignment === 'center' || photoPos === 'top'
              ? 'flex-col justify-center'
              : photoPos === 'left'
              ? 'flex-row-reverse justify-end'
              : 'justify-between'
          }`}
        >
          {photoPos === 'top' && photoEl}

          <div className="flex-1 min-w-0">
            <div
              className={
                c.header.sameLineTitle
                  ? `flex flex-wrap items-baseline gap-x-2.5 ${c.header.alignment === 'center' ? 'justify-center' : ''}`
                  : ''
              }
            >
              <h1
                style={{
                  fontFamily: nameFont,
                  fontSize: `${namePt}pt`,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  color: headerLightText ? '#ffffff' : primaryColor,
                }}
              >
                {personal.fullName || 'Your Name'}
              </h1>
              {personal.title && (
                <div
                  style={{
                    fontSize: `${titlePt}pt`,
                    fontWeight: 400,
                    fontStyle: 'italic',
                    color: headerLightText ? 'rgba(255,255,255,0.88)' : secondaryColor,
                  }}
                >
                  {personal.title}
                </div>
              )}
            </div>

            {activeContacts.length > 0 && (
              <div
                className={`mt-2 text-[0.92em] ${
                  c.header.arrangement === 'stacked'
                    ? 'flex flex-col gap-0.5'
                    : c.header.arrangement === 'two-col'
                    ? 'grid grid-cols-2 gap-x-4 gap-y-0.5'
                    : `flex flex-wrap items-center gap-y-1 ${c.header.alignment === 'center' ? 'justify-center' : ''}`
                }`}
                style={{ color: headerLightText ? 'rgba(255,255,255,0.92)' : '#1e293b' }}
              >
                {activeContacts.map((item, idx) => {
                  const IconComp = item.icon;
                  const showIcon = c.header.separator === 'icon' || c.links.showIcons;
                  const sepChar =
                    c.header.arrangement === 'inline' && idx > 0
                      ? c.header.separator === 'bar'
                        ? '|'
                        : c.header.separator === 'bullet'
                        ? '•'
                        : ''
                      : '';

                  const inner = (
                    <span className="inline-flex items-center gap-1">
                      {showIcon && <IconComp className="w-3 h-3 shrink-0 opacity-80" />}
                      <span>{item.value}</span>
                    </span>
                  );

                  return (
                    <React.Fragment key={item.key}>
                      {sepChar && <span className="mx-2 opacity-50 select-none">{sepChar}</span>}
                      {c.header.arrangement === 'inline' && !sepChar && idx > 0 && <span className="mx-2" />}
                      {c.links.clickable && item.href ? (
                        <a href={item.href} target="_blank" rel="noreferrer" className="hover:underline" style={{ color: 'inherit' }}>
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
                style={{ color: headerLightText ? 'rgba(255,255,255,0.92)' : '#1e293b' }}
              >
                {renderInlineRichText(sec.summaryText)}
              </p>
            ))}
          </div>

          {photoPos !== 'top' && photoEl}
        </div>
      </header>

      <div
        style={{
          padding: `${isDarkBanner || isSoftBanner ? c.spacing.elementGap * 1.4 : c.spacing.elementGap * 0.5}px ${c.spacing.marginX}mm ${c.spacing.marginY}mm`,
        }}
      >
        {c.layout.columns === 'one' && <div>{visibleSections.map((sec) => renderSection(sec))}</div>}

        {c.layout.columns === 'two' && (
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-8">{mainSections.map((sec) => renderSection(sec))}</div>
            <div className="col-span-4">{sidebarSections.map((sec) => renderSection(sec))}</div>
          </div>
        )}

        {c.layout.columns === 'mix' && (
          <div>
            {visibleSections.length > 0 && renderSection(visibleSections[0])}
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-8">
                {visibleSections.slice(1).filter((s) => s.column !== 'sidebar').map((sec) => renderSection(sec))}
              </div>
              <div className="col-span-4">
                {visibleSections.slice(1).filter((s) => s.column === 'sidebar').map((sec) => renderSection(sec))}
              </div>
            </div>
          </div>
        )}
      </div>

      {renderPageChrome(
        isBorderAccent ? 6 : 0,
        hasFooter
          ? (pageIndex) => (
              <footer
                style={{
                  position: 'absolute',
                  bottom: '6mm',
                  left: `${c.spacing.marginX}mm`,
                  right: `${c.spacing.marginX}mm`,
                  fontSize: `${Math.max(7.5, basePt - 1.5)}pt`,
                }}
                className="flex items-center justify-between text-slate-400 border-t border-slate-100 pt-1.5"
              >
                <span>{c.footer.customText}</span>
                {c.footer.showPageNumbers && <span>Page {pageIndex + 1}</span>}
              </footer>
            )
          : null
      )}
    </div>
  );
}

// ============================================================================
// MAIN STUDIO COMPONENT
// ============================================================================

function ResumeFlowStudio() {
  const runBuiltInAi = useServerFn(runResumeAi);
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
      console.warn('Failed to parse localStorage resumes, falling back to default:', e);
    }
    return [createBlankResume()];
  });

  const [activeId, setActiveId] = useState(() => resumes[0]?.id || 'resume-ba-default');
  const [view, setView] = useState('overview');
  const [overviewMenuId, setOverviewMenuId] = useState(null);
  const [editingSectionId, setEditingSectionId] = useState(null);
  const [editingSubheadingId, setEditingSubheadingId] = useState(null);
  const [headingEditorOpen, setHeadingEditorOpen] = useState(false);
  const [activeCustomizeNav, setActiveCustomizeNav] = useState('document');
  const [fontPreview, setFontPreview] = useState(null);
  const [sectionCustomOpen, setSectionCustomOpen] = useState(true);
  const subheadingSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const pendingSubheadingRef = useRef(null);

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
  const isDesktop = useIsDesktopLayout();
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [mobilePrintPending, setMobilePrintPending] = useState(false);
  const previewButtonRef = useRef(null);
  const keyboardOpen = useVirtualKeyboardOpen(!isDesktop && view !== 'overview');

  const handleDownloadPdf = useCallback(() => {
    if (isDesktop || mobilePreviewOpen) {
      window.print();
      return;
    }
    setMobilePrintPending(true);
  }, [isDesktop, mobilePreviewOpen]);

  useEffect(() => {
    if (!mobilePrintPending) return;
    let cancelled = false;
    const cleanup = () => {
      if (!cancelled) setMobilePrintPending(false);
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', cleanup);
    };
  }, [mobilePrintPending]);

  // AI Tools & Local BYOK State
  const [aiSubTab, setAiSubTab] = useState('jd-match');
  const [byokOpen, setByokOpen] = useState(false);
  const [byokKey, setByokKey] = useState(() => {
    try {
      return localStorage.getItem(BYOK_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [byokModel, setByokModel] = useState(() => {
    try {
      return localStorage.getItem(BYOK_MODEL_STORAGE) || 'gemini-3-flash-preview';
    } catch {
      return 'gemini-3-flash-preview';
    }
  });
  const [inlineAiLoadingId, setInlineAiLoadingId] = useState(null);

  const [jdText, setJdText] = useState('');
  const [jdLoading, setJdLoading] = useState(false);
  const [jdResult, setJdResult] = useState(null);
  const [jdError, setJdError] = useState('');

  const [selectedEntryKey, setSelectedEntryKey] = useState('');
  const [bulletTone, setBulletTone] = useState('Impact & Metrics');
  const [bulletTargetRole, setBulletTargetRole] = useState('');
  const [bulletLoading, setBulletLoading] = useState(false);
  const [bulletResult, setBulletResult] = useState('');
  const [bulletError, setBulletError] = useState('');

  const [summaryFocus, setSummaryFocus] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryResults, setSummaryResults] = useState([]);
  const [summaryError, setSummaryError] = useState('');

  const [auditLoading, setAuditLoading] = useState(false);
  const [auditResult, setAuditResult] = useState(null);
  const [auditError, setAuditError] = useState('');

  const [coverMode, setCoverMode] = useState('full');
  const [coverCompany, setCoverCompany] = useState('');
  const [coverJd, setCoverJd] = useState('');
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverResult, setCoverResult] = useState('');
  const [coverError, setCoverError] = useState('');
  const [copiedCover, setCopiedCover] = useState(false);

  // Dropdowns & Modals
  const [resumeMenuOpen, setResumeMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateFilter, setTemplateFilter] = useState('All Templates');
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [advancedEntryOpen, setAdvancedEntryOpen] = useState(false);
  const [advancedHeaderOpen, setAdvancedHeaderOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const [history, setHistory] = useState({ past: [], future: [] });

  const fileInputRef = useRef(null);
  const photoInputRef = useRef(null);
  const resumeMenuRef = useRef(null);
  const moreMenuRef = useRef(null);
  const overviewMenuRef = useRef(null);

  useClickOutside(resumeMenuRef, () => setResumeMenuOpen(false), resumeMenuOpen);
  useClickOutside(moreMenuRef, () => setMoreMenuOpen(false), moreMenuOpen);
  useClickOutside(overviewMenuRef, () => setOverviewMenuId(null), overviewMenuId !== null);

  const activeResume = useMemo(
    () => resumes.find((r) => r.id === activeId) || resumes[0],
    [resumes, activeId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(resumes));
    } catch (e) {
      console.warn('localStorage save failed:', e);
    }
  }, [resumes]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), Math.max(2600, msg.length * 70));
  }, []);

  // Account: while signed in, the resume list is saved to and loaded from the person's account.
  const [accountOpen, setAccountOpen] = useState(false);
  const account = useResumeAccount({
    resumes,
    setResumes,
    normalize: (r) => deepMergeResume(r),
    isPristine: (r) => {
      const strip = (x) => JSON.stringify({ ...x, updatedAt: null });
      return isUntouchedBlank(r) || strip(deepMergeResume(r)) === strip(deepMergeResume(createSampleResume(r.id, r.name)));
    },
    isPlaceholder: (r) => isUntouchedBlank(r),
    makeDefault: () => createBlankResume(),
    onReplaced: () => {
      setHistory({ past: [], future: [] });
      setEditingSectionId(null);
    },
    notify: showToast,
  });

  // Start screen: shown until a first-time visitor has a resume of their own, and when making a new one.
  const [startOpen, setStartOpen] = useState(false);
  const [accountMode, setAccountMode] = useState('login');
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef(null);
  const importIntoActiveRef = useRef(false);
  const resumesRef = useRef(resumes);
  resumesRef.current = resumes;
  const onlyPlaceholder = resumes.length === 1 && isUntouchedBlank(resumes[0]);
  const startShown = startOpen || (onlyPlaceholder && account.status !== 'loading');

  // Puts a resume the person just made at the front, replacing the first-visit placeholder.
  // Works from the list as it is now, so resumes loaded or edited meanwhile are kept.
  const addOwnResume = (make) => {
    const id = `resume-${Date.now()}`;
    setResumes((prev) => {
      const kept = prev.filter((r) => !(r.id === 'resume-new' && isUntouchedBlank(r)));
      return [make(id, `Resume ${kept.length + 1}`), ...kept];
    });
    setActiveId(id);
    setHistory({ past: [], future: [] });
    setView('content');
    setEditingSectionId(null);
    setStartOpen(false);
  };

  const startFromTemplate = (template) => {
    addOwnResume((id, name) => createBlankResume(id, name, true, template));
    showToast(`Started a blank resume with ${template.name}`);
  };

  const pickImportFile = (intoActive) => {
    importIntoActiveRef.current = intoActive;
    importInputRef.current?.click();
  };

  const handleImportResume = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importing) return;
    const fillId = importIntoActiveRef.current ? activeResume.id : null;
    setImporting(true);
    try {
      const text = await extractResumeText(file);
      const result = await runBuiltInAi({ data: { task: 'importResume', prompt: text.slice(0, RESUME_AI_MAX_PROMPT_CHARS) } });
      if (result.error) throw new ResumeImportError(result.error);
      const content = importedToContent(JSON.parse(result.text), Date.now().toString(36));
      if (!content.personal.fullName && content.sections.length === 0) {
        throw new ResumeImportError('No resume content was found in this file.');
      }
      // An empty resume is filled in place; one with content is never overwritten.
      // Decided against the resume as it is now, not as it was when the file was picked.
      const target = fillId ? resumesRef.current.find((r) => r.id === fillId) : null;
      const fileName = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 60);
      const asNew = (id, name) => ({ ...createBlankResume(id, fileName || name, true), ...content });
      if (target && target.started === true && isEmptyResume(target)) {
        const newId = `resume-${Date.now()}`;
        setResumes((prev) => {
          const current = prev.find((r) => r.id === fillId);
          if (!current || !isEmptyResume(current)) return [asNew(newId, `Resume ${prev.length + 1}`), ...prev];
          return prev.map((r) =>
            r.id === fillId
              ? { ...r, personal: { ...content.personal, photo: r.personal.photo }, sections: content.sections, updatedAt: new Date().toISOString() }
              : r
          );
        });
        setEditingSectionId(null);
      } else {
        addOwnResume(asNew);
      }
      setAddSectionOpen(false);
      showToast('Resume imported. Check the details and fix anything that was read wrongly.');
    } catch (error) {
      console.error('resume import failed', error);
      showToast(error instanceof ResumeImportError ? error.message : 'This file could not be imported. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  // Conflict review opens by itself when a resume turns out to be changed on two devices.
  const [conflictOpen, setConflictOpen] = useState(false);
  const conflictCount = account.conflicts.length;
  useEffect(() => {
    setConflictOpen(conflictCount > 0);
  }, [conflictCount]);

  // Plain-language facts about a resume, so two versions can be compared side by side.
  const describeResume = (r) => {
    const plain = (text) => parseInlineMarks(String(text || '')).map((run) => run.text).join('').replace(/\s+/g, ' ').trim();
    const short = (text) => (text.length > 160 ? `${text.slice(0, 160)}…` : text);
    const p = r.personal || {};
    const facts = [
      { id: 'name', label: 'Resume name', value: r.name || '', key: r.name || '' },
      {
        id: 'personal',
        label: 'Personal details',
        value: [p.fullName, p.title, p.email, p.phone, p.location].filter(Boolean).join(' · '),
        key: JSON.stringify(p),
      },
    ];
    (r.sections || []).forEach((s) => {
      let value = '';
      if (s.type === 'summary') value = short(plain(s.summaryText));
      else if (Array.isArray(s.skills)) value = s.skills.map((g) => g.group).filter(Boolean).join(' · ');
      else if (Array.isArray(s.items)) {
        value = s.items
          .map((i) => [i.role, i.title, i.name, i.degree, i.org, i.school, i.issuer].filter(Boolean).slice(0, 2).join(', '))
          .filter(Boolean)
          .join(' · ');
      }
      const count = (s.items || s.skills || []).length;
      facts.push({
        id: s.id,
        label: s.title || 'Section',
        value: value || (count ? `${count} entries` : 'Empty'),
        key: JSON.stringify(s),
      });
    });
    facts.push({
      id: 'design',
      label: 'Design and layout',
      value: 'Template, fonts, colours or spacing',
      key: JSON.stringify(r.customize || {}),
    });
    return facts;
  };

  const updateActiveResume = useCallback(
    (updater, recordHistory = true) => {
      setResumes((prev) =>
        prev.map((r) => {
          if (r.id !== activeResume.id) return r;
          if (recordHistory) {
            setHistory((h) => ({ past: [...h.past.slice(-39), r], future: [] }));
          }
          const next = typeof updater === 'function' ? updater(r) : updater;
          return { ...next, updatedAt: new Date().toISOString() };
        })
      );
    },
    [activeResume.id]
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      setResumes((prev) => prev.map((r) => (r.id === activeResume.id ? previous : r)));
      return { past: h.past.slice(0, -1), future: [activeResume, ...h.future.slice(0, 39)] };
    });
  }, [activeResume]);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      setResumes((prev) => prev.map((r) => (r.id === activeResume.id ? next : r)));
      return { past: [...h.past, activeResume], future: h.future.slice(1) };
    });
  }, [activeResume]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const experienceEntries = useMemo(() => {
    const list = [];
    activeResume.sections.forEach((sec) => {
      if ((sec.type === 'experience' || sec.type === 'internship') && isSectionVisible(sec) && sec.items) {
        sec.items.filter(isSubheadingVisible).forEach((it) => {
          list.push({
            key: `${sec.id}::${it.id}`,
            secId: sec.id,
            itemId: it.id,
            label: `${it.role || 'Untitled Role'} — ${it.org || 'Company'}`,
            description: it.description || '',
            role: it.role,
            org: it.org,
          });
        });
      }
    });
    return list;
  }, [activeResume.sections]);

  useEffect(() => {
    if (experienceEntries.length > 0 && !experienceEntries.some((e) => e.key === selectedEntryKey)) {
      setSelectedEntryKey(experienceEntries[0].key);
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

  const patchCustomize = (sectionKey, patchObj) => {
    updateActiveResume((r) => ({
      ...r,
      customize: {
        ...r.customize,
        [sectionKey]:
          typeof patchObj === 'object' && !Array.isArray(patchObj)
            ? { ...r.customize[sectionKey], ...patchObj }
            : patchObj,
      },
    }));
  };

  // Multi-resume operations
  // A new resume starts on the start screen: pick a template or import a file.
  const createNewResume = () => {
    setStartOpen(true);
  };

  const duplicateResume = (targetId = activeResume.id) => {
    const src = resumes.find((r) => r.id === targetId);
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = `resume-${Date.now()}`;
    copy.name = `${src.name} (Copy)`;
    copy.updatedAt = new Date().toISOString();
    setResumes((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    setMoreMenuOpen(false);
    showToast('Resume duplicated');
  };

  const deleteResume = (targetId) => {
    setConfirmState({
      title: 'Delete Resume?',
      message: account.user ? 'This will permanently remove this resume from your account.' : 'This will permanently remove this resume from your browser storage.',
      onConfirm: () => {
        const remaining = deleteResumeFromList(resumesRef.current, targetId, () => createBlankResume());
        setResumes(remaining);
        if (activeId === targetId) setActiveId(remaining[0].id);
        setHistory({ past: [], future: [] });
        setEditingSectionId(null);
        setConfirmState(null);
        showToast('Resume deleted');
      },
    });
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(activeResume, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeResume.name.replace(/\s+/g, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMoreMenuOpen(false);
    showToast('Exported JSON backup');
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const imported = deepMergeResume({ ...parsed, id: `resume-${Date.now()}` });
        setResumes((prev) => [imported, ...prev]);
        setActiveId(imported.id);
        setView('content');
        setEditingSectionId(null);
        showToast(`Imported "${imported.name}"`);
      } catch {
        showToast('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setMoreMenuOpen(false);
  };

  const resetToSample = () => {
    setMoreMenuOpen(false);
    setConfirmState({
      title: 'Reset to Sample Resume?',
      message: 'This will replace the active resume content and styling with the default sample.',
      onConfirm: () => {
        const fresh = createSampleResume(activeResume.id, activeResume.name);
        updateActiveResume(fresh);
        setConfirmState(null);
        showToast('Reset to sample resume');
      },
    });
  };

  const scrollToCustomize = (id) => {
    setActiveCustomizeNav(id);
    const el = document.getElementById(`cust-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const patchSectionOptions = (sectionId, patch) => {
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) => (s.id === sectionId ? { ...s, options: { ...(s.options || {}), ...patch } } : s)),
    }));
  };

  const addNewSection = (option) => {
    const built = buildSection(option, Date.now().toString());
    const newSec =
      (option.id === 'interests' || option.id === 'languages') && built.skills?.[0]
        ? { ...built, skills: [{ ...built.skills[0], group: '' }] }
        : built;
    const firstSubheadingId =
      newSec.type === 'summary'
        ? SUMMARY_SUBHEADING_ID
        : newSec.type === 'skills'
          ? newSec.skills?.[0]?.id ?? null
          : newSec.items?.[0]?.id ?? null;
    updateActiveResume((r) => ({ ...r, sections: [...r.sections, newSec] }));
    setAddSectionOpen(false);
    pendingSubheadingRef.current = firstSubheadingId;
    setEditingSectionId(newSec.id);
    showToast(`Added ${newSec.title} section`);
  };

  const closeCurrentEditor = () => {
    if (headingEditorOpen) {
      setHeadingEditorOpen(false);
      return;
    }
    if (editingSubheadingId && editingSectionId) {
      const sec = activeResume.sections.find((s) => s.id === editingSectionId);
      if (sec) {
        const plainText = (v) => parseInlineMarks(v || '').map((run) => run.text).join('').trim();
        let removedEmptySection = false;
        if (sec.type === 'summary') {
          if (plainText(sec.summaryText) === '') {
            updateActiveResume((r) => ({ ...r, sections: r.sections.filter((s) => s.id !== sec.id) }));
            removedEmptySection = true;
          }
        } else if (sec.type === 'skills') {
          const target = (sec.skills || []).find((g) => g.id === editingSubheadingId);
          const isEmpty = target && !target.group?.trim() && plainText(target.items) === '';
          if (isEmpty) {
            const remaining = (sec.skills || []).filter((g) => g.id !== editingSubheadingId);
            if (remaining.length === 0) {
              updateActiveResume((r) => ({ ...r, sections: r.sections.filter((s) => s.id !== sec.id) }));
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
            plainText(target.description) === '';
          if (isEmpty) {
            const remaining = (sec.items || []).filter((it) => it.id !== editingSubheadingId);
            if (remaining.length === 0) {
              updateActiveResume((r) => ({ ...r, sections: r.sections.filter((s) => s.id !== sec.id) }));
              removedEmptySection = true;
            } else {
              updateActiveResume((r) => ({
                ...r,
                sections: r.sections.map((s) => (s.id === sec.id ? { ...s, items: remaining } : s)),
              }));
            }
          }
        }
        setEditingSubheadingId(null);
        if (removedEmptySection) setEditingSectionId(null);
        return;
      }
      setEditingSubheadingId(null);
      return;
    }
    setEditingSectionId(null);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      updateActiveResume((r) => ({ ...r, personal: { ...r.personal, photo: ev.target.result } }));
      showToast('Photo uploaded');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // AI Actions
  const saveByokSettings = () => {
    try {
      localStorage.setItem(BYOK_KEY_STORAGE, byokKey.trim());
      localStorage.setItem(BYOK_MODEL_STORAGE, byokModel);
    } catch {
      // ignore
    }
    showToast('Local API settings saved');
    setByokOpen(false);
  };

  const runJdMatch = async () => {
    if (!jdText.trim()) {
      setJdError('Please paste a job description first.');
      return;
    }
    setJdError('');
    setJdLoading(true);
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          score: { type: 'INTEGER' },
          matchedKeywords: { type: 'ARRAY', items: { type: 'STRING' } },
          missingKeywords: { type: 'ARRAY', items: { type: 'STRING' } },
          recommendations: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['score', 'matchedKeywords', 'missingKeywords', 'recommendations'],
      };
      const res = await callGeminiAPI({
        task: 'jdMatch',
        builtIn: runBuiltInAi,
        systemPrompt: 'You are an expert ATS recruiter and resume strategist. Analyze the resume against the job description objectively.',
        prompt: `RESUME:\n${serializeResumeForAI(activeResume)}\n\nJOB DESCRIPTION:\n${jdText}\n\nReturn an ATS match score (0-100), up to 10 matched keywords, up to 10 missing high-impact keywords, and exactly 4 concise tailoring recommendations.`,
        jsonSchema: schema,
        customApiKey: byokKey,
        model: byokModel,
      });
      setJdResult(res);
    } catch (err) {
      setJdError(err.message || 'Analysis failed.');
    } finally {
      setJdLoading(false);
    }
  };

  const addKeywordToSkills = (keyword) => {
    updateActiveResume((r) => {
      const hasSkillsSec = r.sections.some((s) => s.type === 'skills');
      if (!hasSkillsSec) {
        return {
          ...r,
          sections: [
            ...r.sections,
            { id: `sec-skills-${Date.now()}`, type: 'skills', title: 'Skills', visible: true, column: 'sidebar', skills: [{ id: `sk-${Date.now()}`, group: 'Core Skills', items: keyword, visible: true }] },
          ],
        };
      }
      return {
        ...r,
        sections: r.sections.map((s) => {
          if (s.type !== 'skills') return s;
          const groups = s.skills && s.skills.length > 0 ? [...s.skills] : [{ id: `sk-${Date.now()}`, group: 'Core Skills', items: '', visible: true }];
          const existing = (groups[0].items || '').split(',').map((x) => x.trim()).filter(Boolean);
          if (!existing.some((x) => x.toLowerCase() === keyword.toLowerCase())) existing.push(keyword);
          groups[0] = { ...groups[0], items: existing.join(', '), visible: true };
          return { ...s, visible: true, skills: groups };
        }),
      };
    });
    showToast(`Added "${keyword}" to Skills`);
  };

  const runBulletPolisher = async () => {
    const entry = experienceEntries.find((e) => e.key === selectedEntryKey);
    if (!entry || !entry.description.trim()) {
      setBulletError('Select an experience entry with existing bullets to rewrite.');
      return;
    }
    setBulletError('');
    setBulletLoading(true);
    try {
      const text = await callGeminiAPI({
        task: 'bullets',
        builtIn: runBuiltInAi,
        systemPrompt: 'You are an executive resume writer. Rewrite resume bullets using strong action verbs, quantified impact, and **bold** markdown around key metrics. Return ONLY bullet lines starting with "• ".',
        prompt: `Role: ${entry.role} at ${entry.org}\nTone: ${bulletTone}\n${bulletTargetRole ? `Target Role: ${bulletTargetRole}\n` : ''}\nOriginal Bullets:\n${entry.description}`,
        customApiKey: byokKey,
        model: byokModel,
      });
      setBulletResult(text.trim());
    } catch (err) {
      setBulletError(err.message || 'Could not rewrite bullets.');
    } finally {
      setBulletLoading(false);
    }
  };

  const applyPolishedBullets = () => {
    const entry = experienceEntries.find((e) => e.key === selectedEntryKey);
    if (!entry || !bulletResult.trim()) return;
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) =>
        s.id === entry.secId
          ? { ...s, items: s.items.map((it) => (it.id === entry.itemId ? { ...it, description: bulletResult.trim() } : it)) }
          : s
      ),
    }));
    showToast('Applied polished bullets (Cmd/Ctrl+Z to undo)');
  };

  const runSummaryGenerator = async () => {
    setSummaryError('');
    setSummaryLoading(true);
    try {
      const schema = {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { style: { type: 'STRING' }, text: { type: 'STRING' } },
          required: ['style', 'text'],
        },
      };
      const res = await callGeminiAPI({
        task: 'summaries',
        builtIn: runBuiltInAi,
        systemPrompt: 'You are an expert resume writer. Generate 3 distinct professional summaries (Concise, Impact-Driven, Executive) based strictly on the resume. Use **bold** markdown for key metrics.',
        prompt: `RESUME:\n${serializeResumeForAI(activeResume)}\n${summaryFocus ? `\nTarget Role / Focus: ${summaryFocus}` : ''}\n\nReturn 3 variations.`,
        jsonSchema: schema,
        customApiKey: byokKey,
        model: byokModel,
      });
      setSummaryResults(Array.isArray(res) ? res : []);
    } catch (err) {
      setSummaryError(err.message || 'Could not generate summaries.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const applySummaryText = (text) => {
    updateActiveResume((r) => {
      const hasSummary = r.sections.some((s) => s.type === 'summary');
      if (!hasSummary) {
        return {
          ...r,
          sections: [{ id: `sec-summary-${Date.now()}`, type: 'summary', title: 'Summary', visible: true, column: 'main', summaryText: text, summaryVisible: true }, ...r.sections],
        };
      }
      return { ...r, sections: r.sections.map((s) => (s.type === 'summary' ? { ...s, summaryText: text, visible: true, summaryVisible: true } : s)) };
    });
    showToast('Summary updated on resume');
  };

  const runResumeAudit = async () => {
    setAuditError('');
    setAuditLoading(true);
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          grade: { type: 'STRING' },
          verdict: { type: 'STRING' },
          strengths: { type: 'ARRAY', items: { type: 'STRING' } },
          fixes: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['grade', 'verdict', 'strengths', 'fixes'],
      };
      const res = await callGeminiAPI({
        task: 'audit',
        builtIn: runBuiltInAi,
        systemPrompt: 'You are a senior hiring manager conducting a candid resume audit.',
        prompt: `Audit this resume:\n${serializeResumeForAI(activeResume)}\n\nReturn an overall letter grade, 1-2 sentence verdict, 3-4 strengths, and 4-5 actionable fixes.`,
        jsonSchema: schema,
        customApiKey: byokKey,
        model: byokModel,
      });
      setAuditResult(res);
    } catch (err) {
      setAuditError(err.message || 'Audit failed.');
    } finally {
      setAuditLoading(false);
    }
  };

  const runCoverLetter = async () => {
    if (!coverCompany.trim() && !coverJd.trim()) {
      setCoverError('Enter a company name or paste a job description.');
      return;
    }
    setCoverError('');
    setCoverLoading(true);
    setCopiedCover(false);
    try {
      const modeInstruction =
        coverMode === 'full'
          ? 'Write a tailored 3-paragraph cover letter (220-280 words) connecting the candidate’s top quantified achievements to the role.'
          : 'Write a punchy, personalized LinkedIn / recruiter outreach message (under 110 words) with a clear call to action.';
      const text = await callGeminiAPI({
        task: coverMode === 'full' ? 'coverFull' : 'coverShort',
        builtIn: runBuiltInAi,
        systemPrompt: `You are a career coach. ${modeInstruction}`,
        prompt: `RESUME:\n${serializeResumeForAI(activeResume)}\n\nCOMPANY: ${coverCompany || 'Target Company'}\nJD:\n${coverJd || 'Not provided'}`,
        customApiKey: byokKey,
        model: byokModel,
      });
      setCoverResult(text.trim());
    } catch (err) {
      setCoverError(err.message || 'Generation failed.');
    } finally {
      setCoverLoading(false);
    }
  };

  const runInlinePolish = async (secId, itemId, currentText, contextLabel) => {
    if (currentText?.startsWith('@resume-rich:')) currentText = parseInlineMarks(currentText).map((run) => run.text).join('');
    if (!currentText || !currentText.trim()) {
      showToast('Add some text first before polishing with AI');
      return;
    }
    const loadKey = `${secId}-${itemId}`;
    setInlineAiLoadingId(loadKey);
    try {
      const isSummary = itemId === 'summary';
      const polished = await callGeminiAPI({
        task: isSummary ? 'polishSummary' : 'polishBullets',
        builtIn: runBuiltInAi,
        systemPrompt: isSummary
          ? 'Tighten and elevate this professional summary for maximum impact, using **bold** around key metrics. Return ONLY the improved paragraph.'
          : 'Improve these resume bullets with strong action verbs and **bold** around key metrics. Return ONLY bullet lines starting with "• ".',
        prompt: `Context: ${contextLabel}\n\nOriginal:\n${currentText}`,
        customApiKey: byokKey,
        model: byokModel,
      });
      updateActiveResume((r) => ({
        ...r,
        sections: r.sections.map((s) => {
          if (s.id !== secId) return s;
          if (isSummary) return { ...s, summaryText: polished.trim(), visible: true, summaryVisible: true };
          return { ...s, items: s.items.map((it) => (it.id === itemId ? { ...it, description: polished.trim() } : it)) };
        }),
      }));
      showToast('Polished with AI! (Cmd/Ctrl+Z to undo)');
    } catch (err) {
      showToast(err.message || 'AI polish failed');
    } finally {
      setInlineAiLoadingId(null);
    }
  };

  const c = activeResume.customize;
  const activeTemplatePatch = useMemo(
    () => DESIGN_TEMPLATES.find((t) => t.id === c.template)?.patch || {},
    [c.template]
  );
  const sliderDefaults = useMemo(
    () => ({
      fontSize: { ...DEFAULT_CUSTOMIZE.fontSize, ...(activeTemplatePatch.fontSize || {}) },
      spacing: { ...DEFAULT_CUSTOMIZE.spacing, ...(activeTemplatePatch.spacing || {}) },
      photo: { ...DEFAULT_CUSTOMIZE.photo, ...(activeTemplatePatch.photo || {}) },
    }),
    [activeTemplatePatch]
  );
  // A font being pointed at is shown on the resume without being saved.
  const shownResume = fontPreview ? { ...activeResume, customize: { ...c, font: { ...c.font, ...fontPreview } } } : activeResume;

  return (
    <div className="min-h-screen bg-[#FBF8F6] text-[#18152B] flex flex-col font-sans">
      <style>{`

        [data-pb-push] { margin-top: var(--pb-push) !important; }
        .pb-sheet { box-shadow: 0 12px 32px -14px rgba(24, 21, 43, 0.28), 0 1px 4px rgba(24, 21, 43, 0.06); }
        @media print { .pb-sheet { box-shadow: none !important; } }
        @media (min-width: 1024px) { .editor-panel { zoom: 1.12; } }
        .thin-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .thin-scroll::-webkit-scrollbar-track { background: transparent; }
        .thin-scroll::-webkit-scrollbar-thumb { background: #d6d3d1; border-radius: 999px; }
        .thin-scroll::-webkit-scrollbar-thumb:hover { background: #a8a29e; }

        @media print {
          @page { margin: 0; size: ${activeResume?.customize?.document?.pageFormat === 'Letter' ? 'letter' : 'A4'}; }
          html, body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
          .no-print { display: none !important; }
          /* Only the resume prints: hides the hosting badge and any other page overlay. */
          body *:not(#resume-print-area):not(#resume-print-area *) { visibility: hidden !important; }
          #resume-print-area { visibility: visible !important; }
          #lovable-badge, [id*="lovable-badge"], [class*="lovable-badge"],
          a[href*="lovable.dev"]:not(#resume-print-area *), a[href*="lovable.app"]:not(#resume-print-area *) { display: none !important; }
          .mobile-print-host {
            position: static !important;
            left: auto !important;
            top: auto !important;
            opacity: 1 !important;
            pointer-events: auto !important;
            display: block !important;
          }
          #print-container {
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }
          #resume-print-area {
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

      <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
      <input ref={photoInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
      <input ref={importInputRef} type="file" accept={IMPORT_ACCEPT} onChange={handleImportResume} className="hidden" data-testid="import-resume-input" />

      {startShown && (
        <StartScreen
          templates={DESIGN_TEMPLATES}
          renderPreview={(tpl) => <ResumePreview resume={templateSample(tpl)} printable={false} />}
          onPick={startFromTemplate}
          onImport={() => pickImportFile(false)}
          importing={importing}
          userName={account.user ? account.user.name || account.user.email : null}
          onLogin={() => { setAccountMode('login'); setAccountOpen(true); }}
          onSignup={() => { setAccountMode('signup'); setAccountOpen(true); }}
          onLogout={account.signOut}
          onClose={onlyPlaceholder ? undefined : () => setStartOpen(false)}
        />
      )}

      {/* MOBILE CONDENSED HEADER + FIXED BOTTOM ACTION BAR (<lg) */}
      {view !== 'overview' && (
        <MobileEditorBars
          view={view}
          onChangeView={(next) => {
            setView(next);
            if (next === 'overview') setEditingSectionId(null);
          }}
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
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          onOpenPreview={() => setMobilePreviewOpen(true)}
          previewButtonRef={previewButtonRef}
          keyboardOpen={keyboardOpen}
          userLabel={account.user ? account.user.name || account.user.email : null}
          onOpenAccount={() => { setAccountMode('login'); setAccountOpen(true); }}
          onLogout={account.signOut}
        />
      )}

      {/* DESKTOP TOP NAVIGATION BAR (lg+ only; preserves exact desktop experience) */}
      {view !== 'overview' && (
      <header className="no-print hidden lg:flex sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-[#ECE7E4] px-4 sm:px-6 items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              setView('overview');
              setEditingSectionId(null);
            }}
            aria-label="Overview"
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition flex items-center gap-2 ${
              view === 'overview'
                ? 'bg-[#FFF0F5] border-[#F43F7A]/30 text-[#F43F7A]'
                : 'bg-white border-slate-200 text-[#18152B] hover:bg-slate-50'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden lg:inline">Overview</span>
          </button>

          <div className="h-5 w-[1px] bg-slate-200 hidden sm:block" />

          <button
            onClick={() => setView('content')}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              view === 'content' ? 'bg-[#FFF0F5] text-[#F43F7A]' : 'text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Content</span>
          </button>

          <button
            onClick={() => setView('customize')}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              view === 'customize' ? 'bg-[#FFF0F5] text-[#F43F7A]' : 'text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Customize</span>
          </button>

          <button
            onClick={() => setView('ai')}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              view === 'ai' ? 'bg-[#FFF0F5] text-[#F43F7A]' : 'text-slate-600 hover:text-[#18152B] hover:bg-slate-100/70'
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
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" />
            </button>

            {resumeMenuOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#ECE7E4] p-2 z-50">
                <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Your Resumes</div>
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
                        r.id === activeResume.id ? 'bg-[#F3F0FF] text-[#5B45FF] font-semibold' : 'hover:bg-slate-50 text-slate-700'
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
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#5B45FF] hover:bg-[#F3F0FF] flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5" /> Create New Resume
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleDownloadPdf}
            className="px-4 py-2 rounded-xl bg-[#18152B] hover:bg-[#272245] text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition"
          >
            <span className="hidden lg:inline">Download</span>
            <Download className="w-4 h-4" />
          </button>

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
                  <Copy className="w-4 h-4 text-slate-400" /> Duplicate Resume
                </button>
                <button
                  onClick={exportJSON}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                >
                  <FileDown className="w-4 h-4 text-slate-400" /> Export JSON Backup
                </button>
                <button
                  onClick={() => {
                    setMoreMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                >
                  <Upload className="w-4 h-4 text-slate-400" /> Import JSON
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
            onLogin={() => { setAccountMode('login'); setAccountOpen(true); }}
            onLogout={account.signOut}
          />
        </div>
      </header>
      )}
      <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} initialMode={accountMode} />
      <ConflictDialog
        open={conflictOpen}
        onOpenChange={setConflictOpen}
        conflicts={account.conflicts}
        resumes={resumes}
        describe={describeResume}
        onResolve={account.resolveConflict}
      />

      {/* VIEW 1: OVERVIEW DASHBOARD (Default landing view with sidebar + live miniature resume previews) */}
      {view === 'overview' && (
        <div
          className="no-print min-h-screen flex flex-col lg:flex-row bg-[#F4F1EC]"
          onClick={() => overviewMenuId && setOverviewMenuId(null)}
        >
          <AppSidebar
            active="resume"
            user={account.user}
            onLogin={() => {
              setAccountMode('login');
              setAccountOpen(true);
            }}
            onLogout={account.signOut}
            onSelectResume={() => {
              setView('overview');
              setEditingSectionId(null);
            }}
          />

          <main className="flex-1 min-w-0 px-6 sm:px-10 lg:px-14 py-8 lg:py-12">
            <div className="max-w-6xl">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-9">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#18152B]">My Resumes</h1>
                  {account.user ? (
                    <p className="text-sm sm:text-base text-slate-500 mt-1.5" data-testid="account-note">
                      Signed in as {account.user.name || account.user.email}. {ACCOUNT_STATUS_TEXT[account.status]}
                    </p>
                  ) : (
                    <p className="text-sm sm:text-base text-slate-500 mt-1.5" data-testid="account-note">
                      These resumes are stored only in this browser.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMode('login');
                          setAccountOpen(true);
                        }}
                        className="font-semibold text-[#18152B] underline underline-offset-4 hover:text-[#F43F7A] transition"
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
                    className="aspect-[210/297] w-full rounded-xl border-2 border-dashed border-[#B7B0C0] bg-transparent hover:border-[#18152B] hover:bg-white/60 transition flex flex-col items-center justify-center gap-2 text-[#6B6478] hover:text-[#18152B] cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF]"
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
                        setView('content');
                      }}
                      aria-label={`Open ${r.name}`}
                      className="relative block w-full overflow-hidden rounded-xl border border-[#E5E0DA] bg-white shadow-xs transition group-hover:-translate-y-0.5 group-hover:border-[#5B45FF]/50 group-hover:shadow-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF] text-left"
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
                            setView('content');
                          }}
                          className="block max-w-full truncate text-left text-base font-bold text-[#18152B] hover:text-[#5B45FF] transition"
                        >
                          {r.name}
                        </button>
                        <p className="text-xs text-slate-500 mt-0.5">
                          edited {formatRelativeTime(r.updatedAt)} · {r.customize.document.pageFormat}
                        </p>
                        {account.user && account.status !== 'loading' && (
                          <p className="mt-1">
                            <ResumeSyncBadge
                              state={
                                account.conflicts.some((c) => c.id === r.id)
                                  ? 'conflict'
                                  : account.waitingIds.has(r.id) || account.status === 'error'
                                    ? 'waiting'
                                    : 'saved'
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
                                setView('content');
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#18152B] hover:bg-slate-50 flex items-center gap-2"
                            >
                              <FileText className="w-3.5 h-3.5 text-slate-500" /> Open editor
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
                              <Edit3 className="w-3.5 h-3.5 text-slate-500" /> Rename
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
                              <Copy className="w-3.5 h-3.5 text-slate-500" /> Duplicate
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
      {view !== 'overview' && (
        <div className="shrink-0 flex flex-col lg:flex-row min-h-[calc(100dvh-var(--header-h-mobile))] lg:h-[calc(100dvh-4rem)] min-h-0 lg:overflow-hidden print:block print:h-auto print:overflow-visible">
          {/* CONTENT PANEL */}
          {view === 'content' && (
            <aside className="editor-panel no-print w-full lg:w-[460px] xl:w-[500px] shrink-0 flex-1 lg:flex-none lg:h-full overflow-y-auto overscroll-contain thin-scroll p-4 sm:p-5 pb-mobile-bar lg:pb-5 relative">
              {editingSectionId === null ? (
                <div className="space-y-3 pb-10">
                  <div
                    onClick={() => setEditingSectionId('personal')}
                    className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 cursor-pointer hover:border-[#5B45FF]/40 transition group"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className={`text-lg font-bold ${activeResume.personal.fullName ? 'text-[#18152B]' : 'text-slate-400'}`}>{activeResume.personal.fullName || 'Your name'}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">{activeResume.personal.title || 'Add professional title'}</p>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-[#F3F2F7] group-hover:bg-[#FFF0F5] group-hover:text-[#F43F7A] text-xs font-bold text-[#18152B] transition flex items-center gap-1.5">
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {[
                        { key: 'email', icon: Mail, empty: 'Email' },
                        { key: 'phone', icon: Phone, empty: 'Phone' },
                        { key: 'location', icon: MapPin, empty: 'Address' },
                      ].map(({ key, icon: Icon, empty }) => (
                        <span key={key} className={`flex items-center gap-1.5 ${activeResume.personal[key] ? '' : 'text-slate-400'}`}>
                          <Icon className="w-3.5 h-3.5" /> {activeResume.personal[key] || empty}
                        </span>
                      ))}
                    </div>
                  </div>

                  {(() => {
                    const populatedSections = activeResume.sections.filter((sec) => {
                      if (sec.type === 'summary') {
                        return parseInlineMarks(sec.summaryText || '').map((run) => run.text).join('').trim() !== '';
                      }
                      if (sec.type === 'skills') return (sec.skills || []).length > 0;
                      return (sec.items || []).length > 0;
                    });
                    return (
                      <>
                        {populatedSections.map((sec) => {
                          const count = sec.type === 'skills' ? (sec.skills?.length || 0) : (sec.items?.length || 0);
                          const countLabel =
                            sec.type === 'summary'
                              ? 'Professional profile'
                              : sec.type === 'skills' && (sec.kind || sec.type) === 'skills'
                                ? `${count} ${count === 1 ? 'skill group' : 'skill groups'}`
                                : `${count} ${count === 1 ? 'entry' : 'entries'}`;
                          return (
                            <button
                              key={sec.id}
                              onClick={() => setEditingSectionId(sec.id)}
                              className="w-full bg-white rounded-2xl border border-[#ECE7E4] shadow-xs px-4 py-3.5 flex items-center gap-3 text-left group hover:border-[#5B45FF]/40 transition"
                            >
                              <div className="w-9 h-9 rounded-xl bg-[#F3F2F7] text-[#18152B] flex items-center justify-center shrink-0 group-hover:bg-[#F3F0FF] group-hover:text-[#5B45FF] transition">
                                {getSectionIcon(sec.kind || sec.type, 'w-4 h-4')}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-sm text-[#18152B] truncate">{sec.title}</div>
                                <div className="text-[11px] text-slate-400">{countLabel}</div>
                              </div>
                              <ChevronRight className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-[#5B45FF]" />
                            </button>
                          );
                        })}

                        <button
                          onClick={() => setAddSectionOpen(true)}
                          className={
                            populatedSections.length === 0
                              ? 'mx-auto mt-4 px-10 py-3.5 rounded-2xl bg-linear-to-r from-[#F0149A] to-[#FF6A5B] hover:brightness-105 text-white text-base font-bold flex items-center justify-center gap-2 shadow-md transition'
                              : 'w-full py-3 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#5B45FF] hover:text-[#5B45FF] text-slate-600 text-sm font-semibold flex items-center justify-center gap-2 transition bg-white/60'
                          }
                        >
                          <Plus className="w-4 h-4" /> Add Content
                        </button>
                      </>
                    );
                  })()}
                </div>
              ) : editingSectionId === 'personal' ? (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-sm p-5 pb-20 space-y-5">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Edit Personal Details</h2>
                  <div className="flex items-start gap-4">
                    <div className="flex-1 space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#18152B] mb-1">Full name</label>
                        <input
                          type="text"
                          value={activeResume.personal.fullName}
                          onChange={(e) => updateActiveResume((r) => ({ ...r, personal: { ...r.personal, fullName: e.target.value } }))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#5B45FF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#18152B] mb-1">Professional title</label>
                        <input
                          type="text"
                          value={activeResume.personal.title}
                          onChange={(e) => updateActiveResume((r) => ({ ...r, personal: { ...r.personal, title: e.target.value } }))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#5B45FF]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold text-[#18152B]">Photo</span>
                      <div
                        onClick={() => photoInputRef.current?.click()}
                        className="w-24 h-24 rounded-full bg-[#F3F2F7] border-2 border-dashed border-slate-300 hover:border-[#5B45FF] flex items-center justify-center cursor-pointer overflow-hidden transition"
                      >
                        {activeResume.personal.photo ? (
                          <img src={activeResume.personal.photo} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                          <Camera className="w-7 h-7 text-slate-400" />
                        )}
                      </div>
                      {activeResume.personal.photo && (
                        <button
                          onClick={() => updateActiveResume((r) => ({ ...r, personal: { ...r.personal, photo: '' } }))}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    {(activeResume.personal.contactOrder || ['email', 'phone', 'location', 'linkedin', 'website']).map((fieldKey, idx, arr) => {
                      const labels = { email: 'Email', phone: 'Phone', location: 'Location', linkedin: 'LinkedIn', website: 'Website' };
                      return (
                        <div key={fieldKey}>
                          <label className="block text-xs font-bold text-[#18152B] mb-1">{labels[fieldKey]}</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={activeResume.personal[fieldKey] || ''}
                              placeholder={`Enter ${labels[fieldKey].toLowerCase()}...`}
                              onChange={(e) => updateActiveResume((r) => ({ ...r, personal: { ...r.personal, [fieldKey]: e.target.value } }))}
                              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#5B45FF]"
                            />
                            <div className="flex flex-col">
                              <button
                                disabled={idx === 0}
                                onClick={() =>
                                  updateActiveResume((r) => {
                                    const ord = [...r.personal.contactOrder];
                                    [ord[idx - 1], ord[idx]] = [ord[idx], ord[idx - 1]];
                                    return { ...r, personal: { ...r.personal, contactOrder: ord } };
                                  })
                                }
                                className="p-0.5 text-slate-400 hover:text-[#5B45FF] disabled:opacity-25"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                disabled={idx === arr.length - 1}
                                onClick={() =>
                                  updateActiveResume((r) => {
                                    const ord = [...r.personal.contactOrder];
                                    [ord[idx + 1], ord[idx]] = [ord[idx], ord[idx + 1]];
                                    return { ...r, personal: { ...r.personal, contactOrder: ord } };
                                  })
                                }
                                className="p-0.5 text-slate-400 hover:text-[#5B45FF] disabled:opacity-25"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                (() => {
                  const sec = activeResume.sections.find((s) => s.id === editingSectionId);
                  if (!sec) return null;
                  const fieldConfig = getSectionFieldConfig(sec);
                  const subheadings = sec.type === 'summary'
                    ? [{ id: SUMMARY_SUBHEADING_ID }]
                    : sec.type === 'skills'
                    ? (sec.skills || [])
                    : (sec.items || []);
                  const item = sec.items?.find((entry) => entry.id === editingSubheadingId);
                  const g = sec.skills?.find((group) => group.id === editingSubheadingId);

                  const rowContent = (child, index) => {
                    if (sec.type === 'summary') {
                      return {
                        label: 'Professional Summary',
                        description: parseInlineMarks(sec.summaryText || '').map((run) => run.text).join('') || 'Add your professional summary',
                      };
                    }
                    if (sec.type === 'skills') {
                      const plainDesc = parseInlineMarks(child.items || '').map((run) => run.text).join('').trim();
                      return {
                        label: child.group || `${fieldConfig.primaryLabel} #${index + 1}`,
                        description: plainDesc || fieldConfig.secondaryPlaceholder,
                      };
                    }
                    return {
                      label: [child.role, child.org].filter(Boolean).join(', ') || `${fieldConfig.primaryLabel} #${index + 1}`,
                      description: '',
                    };
                  };

                  const addEntry = () => {
                    const id = `item-${Date.now()}`;
                    updateActiveResume((r) => ({
                      ...r,
                      sections: r.sections.map((s) =>
                        s.id === sec.id
                          ? {
                              ...s,
                              visible: true,
                              items: [...(s.items || []), { id, role: '', org: '', location: '', startDate: '', endDate: '', present: false, description: '', visible: true }],
                            }
                          : s
                      ),
                    }));
                    setEditingSubheadingId(id);
                  };

                  const addSkillGroup = () => {
                    const id = `sk-${Date.now()}`;
                    updateActiveResume((r) => ({
                      ...r,
                      sections: r.sections.map((s) =>
                        s.id === sec.id
                          ? { ...s, visible: true, skills: [...(s.skills || []), { id, group: '', items: '', visible: true }] }
                          : s
                      ),
                    }));
                    setEditingSubheadingId(id);
                  };

                  return (
                    <div className="space-y-4 pb-20">
                      <button
                        type="button"
                        onClick={closeCurrentEditor}
                        className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#5B45FF]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        {headingEditorOpen || editingSubheadingId ? `Back to ${sec.title}` : 'Back to Content'}
                      </button>

                      {headingEditorOpen ? (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-5">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">Edit Heading</h2>
                            <p className="text-xs text-slate-500 mt-1">Change the main heading shown on your resume.</p>
                          </div>
                          <div>
                            <label htmlFor="section-heading-editor" className="block text-xs font-bold text-[#18152B] mb-1.5">Section heading</label>
                            <input
                              id="section-heading-editor"
                              type="text"
                              value={sec.title}
                              onChange={(e) =>
                                updateActiveResume((r) => ({
                                  ...r,
                                  sections: r.sections.map((s) => (s.id === sec.id ? { ...s, title: e.target.value } : s)),
                                }))
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#5B45FF]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              updateActiveResume((r) => ({ ...r, sections: r.sections.filter((s) => s.id !== sec.id) }));
                              setEditingSectionId(null);
                              showToast(`Removed ${sec.title}`);
                            }}
                            className="px-3 py-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 text-xs font-semibold flex items-center gap-2"
                          >
                            <Trash2 className="w-4 h-4" /> Delete Section
                          </button>
                        </div>
                      ) : editingSubheadingId ? (
                        <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                          <div>
                            <h2 className="text-lg font-extrabold text-[#18152B]">{fieldConfig.entryTitle}</h2>
                            <p className="text-xs text-slate-500 mt-1">{fieldConfig.entrySubtitle}</p>
                          </div>

                      {sec.type === 'summary' && (
                        <RichTextField
                          label={fieldConfig.primaryLabel}
                          value={sec.summaryText || ''}
                          minHeight={150}
                          placeholder={fieldConfig.primaryPlaceholder}
                          onChange={(next) =>
                            updateActiveResume((r) => ({
                              ...r,
                              sections: r.sections.map((s) => (s.id === sec.id ? { ...s, summaryText: next } : s)),
                            }))
                          }
                          toolbarEnd={
                            <button
                              type="button"
                              disabled={inlineAiLoadingId === `${sec.id}-summary`}
                              onClick={() => runInlinePolish(sec.id, 'summary', sec.summaryText, activeResume.personal.title || 'Summary')}
                              className="px-2.5 py-1 rounded-lg bg-[#F3F0FF] hover:bg-[#E7E0FF] text-[#5B45FF] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition"
                            >
                              {inlineAiLoadingId === `${sec.id}-summary` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                              <span>Polish with AI</span>
                            </button>
                          }
                        />
                      )}

                          {g && (
                            <div className="space-y-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-xs font-bold text-[#18152B]">{fieldConfig.primaryLabel}</label>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                    title={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                    onClick={() => {
                                      const remaining = (sec.skills || []).filter((group) => group.id !== g.id);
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
                                          sections: r.sections.map((s) => (s.id === sec.id ? { ...s, skills: remaining } : s)),
                                        }));
                                        setEditingSubheadingId(null);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
                                          ? { ...s, skills: s.skills.map((sk) => (sk.id === g.id ? { ...sk, group: e.target.value } : sk)) }
                                          : s
                                      ),
                                    }))
                                  }
                                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FA] border border-slate-200 text-sm font-semibold focus:outline-hidden focus:border-[#5B45FF]"
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-[#18152B]">{fieldConfig.secondaryLabel}</label>
                                {fieldConfig.useRichText ? (
                                  <RichTextField
                                    label={fieldConfig.secondaryLabel}
                                    value={g.items || ''}
                                    showBullet
                                    minHeight={110}
                                    placeholder={fieldConfig.secondaryPlaceholder}
                                    onChange={(next) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? { ...s, skills: s.skills.map((sk) => (sk.id === g.id ? { ...sk, items: next } : sk)) }
                                            : s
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
                                            ? { ...s, skills: s.skills.map((sk) => (sk.id === g.id ? { ...sk, items: e.target.value } : sk)) }
                                            : s
                                        ),
                                      }))
                                    }
                                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7FA] border border-slate-200 text-sm focus:outline-hidden focus:border-[#5B45FF]"
                                  />
                                )}
                              </div>
                            </div>
                          )}

                          {item && (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-[#18152B] truncate">{item.role || fieldConfig.entryTitle}</h3>
                                <button
                                  type="button"
                                  aria-label={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                  title={`Delete ${fieldConfig.primaryLabel.toLowerCase()}`}
                                  onClick={() => {
                                    const remaining = (sec.items || []).filter((entry) => entry.id !== item.id);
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
                                        sections: r.sections.map((s) => (s.id === sec.id ? { ...s, items: remaining } : s)),
                                      }));
                                      setEditingSubheadingId(null);
                                    }
                                  }}
                                  className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">{fieldConfig.primaryLabel}</span>
                                  <input
                                    type="text"
                                    placeholder={fieldConfig.primaryPlaceholder}
                                    value={item.role}
                                    onChange={(e) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, role: e.target.value } : it)) }
                                            : s
                                        ),
                                      }))
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-[#F8F7FA] border border-slate-200 text-xs focus:outline-none focus:border-[#5B45FF]"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">{fieldConfig.secondaryLabel}</span>
                                  <input
                                    type="text"
                                    placeholder={fieldConfig.secondaryPlaceholder}
                                    value={item.org}
                                    onChange={(e) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, org: e.target.value } : it)) }
                                            : s
                                        ),
                                      }))
                                    }
                                    className="w-full px-3 py-2 rounded-lg bg-[#F8F7FA] border border-slate-200 text-xs focus:outline-none focus:border-[#5B45FF]"
                                  />
                                </label>
                                <div className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">Start Date</span>
                                  <MonthPicker
                                    ariaLabel="Start Date"
                                    placeholder="Start month"
                                    value={item.startDate || ''}
                                    onChange={(next) =>
                                      updateActiveResume((r) => ({
                                        ...r,
                                        sections: r.sections.map((s) =>
                                          s.id === sec.id
                                            ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, startDate: next } : it)) }
                                            : s
                                        ),
                                      }))
                                    }
                                  />
                                </div>
                                <div className="space-y-1">
                                  <span className="block text-[11px] font-bold text-[#18152B]">End Date</span>
                                  <div className="flex items-center gap-2">
                                    <MonthPicker
                                      ariaLabel="End Date"
                                      placeholder={item.present ? 'Present' : 'End month'}
                                      disabled={item.present}
                                      value={item.present ? '' : (item.endDate || '')}
                                      onChange={(next) =>
                                        updateActiveResume((r) => ({
                                          ...r,
                                          sections: r.sections.map((s) =>
                                            s.id === sec.id
                                              ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, endDate: next } : it)) }
                                              : s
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
                                                ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, present: e.target.checked } : it)) }
                                                : s
                                            ),
                                          }))
                                        }
                                        className="accent-[#5B45FF]"
                                      />
                                      Present
                                    </label>
                                  </div>
                                </div>
                              </div>

                              <label className="block space-y-1">
                                <span className="block text-[11px] font-bold text-[#18152B]">{fieldConfig.locationLabel}</span>
                                <input
                                  type="text"
                                  placeholder={fieldConfig.locationPlaceholder}
                                  value={item.location}
                                  onChange={(e) =>
                                    updateActiveResume((r) => ({
                                      ...r,
                                      sections: r.sections.map((s) =>
                                        s.id === sec.id
                                          ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, location: e.target.value } : it)) }
                                          : s
                                      ),
                                    }))
                                  }
                                  className="w-full px-3 py-2 rounded-lg bg-[#F8F7FA] border border-slate-200 text-xs focus:outline-none focus:border-[#5B45FF]"
                                />
                              </label>

                              <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-[#18152B]">{fieldConfig.descriptionLabel}</label>
                                <RichTextField
                                  label={fieldConfig.descriptionLabel}
                                  value={item.description || ''}
                                  showBullet
                                  placeholder={fieldConfig.descriptionPlaceholder}
                                  onChange={(next) =>
                                    updateActiveResume((r) => ({
                                      ...r,
                                      sections: r.sections.map((s) =>
                                        s.id === sec.id
                                          ? { ...s, items: s.items.map((it) => (it.id === item.id ? { ...it, description: next } : it)) }
                                          : s
                                      ),
                                    }))
                                  }
                                toolbarEnd={
                                  (sec.type === 'experience' || sec.type === 'internship') ? (
                                    <button
                                      type="button"
                                      disabled={inlineAiLoadingId === `${sec.id}-${item.id}`}
                                      onClick={() => runInlinePolish(sec.id, item.id, item.description, `${item.role || 'Role'} at ${item.org || 'Company'}`)}
                                      className="px-2.5 py-1 rounded-lg bg-[#F3F0FF] hover:bg-[#E7E0FF] text-[#5B45FF] text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50 transition"
                                    >
                                      {inlineAiLoadingId === `${sec.id}-${item.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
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
                              {getSectionIcon(sec.kind || sec.type, 'w-5 h-5')}
                            </div>
                            <h2 className="min-w-0 flex-1 text-lg font-extrabold text-[#18152B] wrap-break-word">{sec.title}</h2>
                            <button
                              type="button"
                              onClick={() => setHeadingEditorOpen(true)}
                              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:border-[#5B45FF] hover:text-[#5B45FF] flex items-center gap-1.5"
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
                                  s.id === sec.id ? reorderSectionSubheadings(s, String(active.id), String(over.id)) : s
                                ),
                              }));
                            }}
                          >
                            <SortableContext items={subheadings.map((child) => child.id)} strategy={verticalListSortingStrategy}>
                              <div className="space-y-2.5">
                                {subheadings.map((child, index) => {
                                  const content = rowContent(child, index);
                                  const childVisible = sec.type === 'summary' ? sec.summaryVisible !== false : child.visible !== false;
                                  return (
                                    <SortableSubheadingRow
                                      key={child.id}
                                      id={child.id}
                                      label={content.label}
                                      description={content.description}
                                      visible={childVisible}
                                      sortable={sec.type !== 'summary' && subheadings.length > 1}
                                      onOpen={() => setEditingSubheadingId(child.id)}
                                      onMove={(direction) => {
                                        const target = subheadings[index + direction];
                                        if (!target) return;
                                        updateActiveResume((r) => ({
                                          ...r,
                                          sections: r.sections.map((s) =>
                                            s.id === sec.id ? reorderSectionSubheadings(s, child.id, target.id) : s
                                          ),
                                        }));
                                      }}
                                      onToggle={() =>
                                        updateActiveResume((r) => ({
                                          ...r,
                                          sections: r.sections.map((s) =>
                                            s.id === sec.id ? updateSubheadingVisibility(s, child.id, !childVisible) : s
                                          ),
                                        }))
                                      }
                                    />
                                  );
                                })}
                              </div>
                            </SortableContext>
                          </DndContext>

                          {sec.type !== 'summary' && (
                            <button
                              type="button"
                              onClick={sec.type === 'skills' ? addSkillGroup : addEntry}
                              className="w-full py-2.5 rounded-xl border border-dashed border-[#5B45FF]/50 text-[#5B45FF] text-xs font-semibold hover:bg-[#F3F0FF] transition"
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
                <div className="sticky bottom-3 left-0 right-0 flex justify-center pt-3 pointer-events-none">
                  <button
                    onClick={closeCurrentEditor}
                    className="pointer-events-auto px-12 py-3 rounded-2xl bg-linear-to-r from-[#F43F7A] to-[#FF5E7E] hover:brightness-105 text-white font-bold text-sm shadow-lg shadow-[#F43F7A]/30 flex items-center gap-2 transition active:scale-[0.98]"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" /> Done
                  </button>
                </div>
              )}
            </aside>
          )}

          {/* CUSTOMIZE PANEL (HORIZONTAL STRIP ON MOBILE, 14-ITEM RAIL ON DESKTOP) */}
          {view === 'customize' && (
            <div className="editor-panel no-print flex flex-col lg:flex-row w-full lg:w-[540px] xl:w-[580px] shrink-0 flex-1 lg:flex-none lg:h-full lg:overflow-hidden">
              <nav
                aria-label="Customize sections"
                className="sticky top-[var(--header-h-mobile)] lg:static z-20 w-full lg:w-36 shrink-0 bg-[#FBF8F6]/95 lg:bg-transparent backdrop-blur lg:backdrop-blur-none px-3 py-2 lg:py-4 lg:pl-2 lg:pr-1 overflow-x-auto lg:overflow-y-auto overscroll-contain no-scrollbar lg:thin-scroll border-b lg:border-b-0 lg:border-r border-[#ECE7E4]/70"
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
                              ? 'border-[#5B45FF] text-[#5B45FF] bg-[#F3F0FF] lg:bg-[#F3F0FF]/70'
                              : 'border-[#ECE7E4] lg:border-transparent bg-white lg:bg-transparent text-slate-600 hover:text-[#18152B] hover:bg-white/60'
                          }`}
                        >
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="flex-1 lg:overflow-y-auto overscroll-contain thin-scroll p-4 space-y-4 relative pb-mobile-bar lg:pb-20">
                {/* 1. DOCUMENT */}
                <div id="cust-document" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Document Settings</h2>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#18152B] mb-1">Language</label>
                      <select
                        value={c.document.language}
                        onChange={(e) => patchCustomize('document', { language: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#5B45FF]"
                      >
                        <option>English (UK)</option>
                        <option>English (US)</option>
                        <option>German</option>
                        <option>French</option>
                        <option>Spanish</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#18152B] mb-1">Date Format</label>
                      <select
                        value={c.document.dateFormat}
                        onChange={(e) => patchCustomize('document', { dateFormat: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#5B45FF]"
                      >
                        {DATE_FORMAT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#18152B] mb-1">Page Format</label>
                      <select
                        value={c.document.pageFormat}
                        onChange={(e) => patchCustomize('document', { pageFormat: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#5B45FF]"
                      >
                        <option value="A4">A4 (210 × 297 mm)</option>
                        <option value="Letter">US Letter (8.5 × 11 in)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. TEMPLATES */}
                <div id="cust-templates" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">Design Templates</h2>
                    <p className="text-xs text-slate-500">Update your entire resume design with one click (12 templates).</p>
                  </div>
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#F3F2F7] p-2.5">
                    <div className="grid grid-cols-4 gap-2 opacity-95 pointer-events-none">
                      {DESIGN_TEMPLATES.slice(0, 4).map((tpl) => (
                        <div key={tpl.id} className="rounded shadow-xs overflow-hidden border border-slate-200/80 bg-white">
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
                <div id="cust-layout" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Layout</h2>
                  <div>
                    <label className="block text-xs font-bold text-[#18152B] mb-2">Columns</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'one', label: 'One' },
                        { id: 'two', label: 'Two' },
                        { id: 'mix', label: 'Mix' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => {
                            patchCustomize('layout', { columns: opt.id });
                            if (opt.id === 'one' && (c.templateVariant === 'sidebar-dark' || c.templateVariant === 'sidebar-light')) {
                              updateActiveResume((r) => ({ ...r, customize: { ...r.customize, templateVariant: 'standard', layout: { columns: 'one' } } }));
                            }
                          }}
                          className={`py-2.5 rounded-xl border-2 text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                            c.layout.columns === opt.id
                              ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Columns className="w-3.5 h-3.5" />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#18152B] mb-2">Section Order & Column</label>
                    <SectionOrderList
                      sections={activeResume.sections}
                      showColumn={c.layout.columns === 'two' || c.layout.columns === 'mix'}
                      renderIcon={(sec) => getSectionIcon(sec.kind || sec.type, 'w-4 h-4')}
                      isShown={isSectionVisible}
                      onReorder={(ids) => updateActiveResume((r) => ({ ...r, sections: applyLayoutRowOrder(r.sections, ids) }))}
                      onToggleColumn={(id) =>
                        updateActiveResume((r) => ({
                          ...r,
                          sections: r.sections.map((s) => (s.id === id ? { ...s, column: s.column === 'sidebar' ? 'main' : 'sidebar' } : s)),
                        }))
                      }
                      onAddBreak={() => {
                        if (activeResume.sections.length === 0) {
                          showToast('Add a section first');
                          return;
                        }
                        updateActiveResume((r) => ({ ...r, sections: addPageBreak(r.sections) }));
                        showToast('Page break added at the bottom. Drag it under a section.');
                      }}
                      onRemoveBreak={(id) => updateActiveResume((r) => ({ ...r, sections: removePageBreak(r.sections, id) }))}
                    />
                  </div>
                </div>

                {/* 4. FONT SIZE */}
                <div id="cust-font-size" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Font Size</h2>
                  <PillSlider label="Base Font Size" value={c.fontSize.base} defaultValue={sliderDefaults.fontSize.base} unit="pt" min={8} max={13} step={0.5} onChange={(v) => patchCustomize('fontSize', { base: v })} />
                  <PillSlider label="Full Name" value={c.fontSize.fullNameOffset} defaultValue={sliderDefaults.fontSize.fullNameOffset} unit="pt" showPlusPrefix min={6} max={20} step={1} onChange={(v) => patchCustomize('fontSize', { fullNameOffset: v })} />
                  <PillSlider label="Professional Title" value={c.fontSize.titleOffset} defaultValue={sliderDefaults.fontSize.titleOffset} unit="pt" showPlusPrefix min={0} max={10} step={0.5} onChange={(v) => patchCustomize('fontSize', { titleOffset: v })} />
                  <PillSlider label="Section Headings" value={c.fontSize.headingOffset} defaultValue={sliderDefaults.fontSize.headingOffset} unit="pt" showPlusPrefix min={0} max={6} step={0.5} onChange={(v) => patchCustomize('fontSize', { headingOffset: v })} />
                  <PillSlider label="Entry Header" value={c.fontSize.entryHeaderOffset} defaultValue={sliderDefaults.fontSize.entryHeaderOffset} unit="pt" showPlusPrefix min={0} max={4} step={0.5} onChange={(v) => patchCustomize('fontSize', { entryHeaderOffset: v })} />
                </div>

                {/* 5. SPACING */}
                <div id="cust-spacing" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Spacing</h2>
                  <PillSlider label="Line Height" value={c.spacing.lineHeight} defaultValue={sliderDefaults.spacing.lineHeight} precision={2} min={1.05} max={1.7} step={0.05} onChange={(v) => patchCustomize('spacing', { lineHeight: v })} />
                  <PillSlider label="Space Between Elements" value={c.spacing.elementGap} defaultValue={sliderDefaults.spacing.elementGap} unit="px" min={4} max={20} step={2} onChange={(v) => patchCustomize('spacing', { elementGap: v })} />
                  <PillSlider label="Left & Right Margin" value={c.spacing.marginX} defaultValue={sliderDefaults.spacing.marginX} unit="mm" min={8} max={26} step={2} onChange={(v) => patchCustomize('spacing', { marginX: v })} />
                  <PillSlider label="Top & Bottom Margin" value={c.spacing.marginY} defaultValue={sliderDefaults.spacing.marginY} unit="mm" min={8} max={26} step={2} onChange={(v) => patchCustomize('spacing', { marginY: v })} />
                </div>

                {/* 6. ENTRIES */}
                <div id="cust-entries" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Entry Layout</h2>
                  <div>
                    <label className="block text-xs font-bold text-[#18152B] mb-2">Structure</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[{ id: 'full', label: 'Full Width' }, { id: 'columns', label: 'Columns' }].map((opt) => (
                        <button key={opt.id} onClick={() => patchCustomize('entries', { structure: opt.id })} className={`py-2.5 rounded-xl border-2 text-xs font-semibold transition ${c.entries.structure === opt.id ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#18152B] mb-2">Date & Location Position</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[{ id: 'right', label: 'Right' }, { id: 'below', label: 'Below Title' }].map((opt) => (
                        <button key={opt.id} onClick={() => patchCustomize('entries', { datePos: opt.id })} className={`py-2 rounded-xl border text-xs font-semibold transition ${c.entries.datePos === opt.id ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#18152B] mb-2">Entry Header Split</label>
                    <div className="grid grid-cols-2 gap-2">
                      {['auto', 'manual'].map((mode) => (
                        <button key={mode} onClick={() => patchCustomize('entries', { headerSplit: mode })} className={`py-2 rounded-xl border text-xs font-semibold capitalize transition ${c.entries.headerSplit === mode ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button onClick={() => setAdvancedEntryOpen((o) => !o)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs font-bold text-[#18152B] flex items-center justify-between">
                    <span>Advanced settings</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${advancedEntryOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {advancedEntryOpen && (
                    <div className="p-3 rounded-xl bg-[#F8F7FA] space-y-2.5 text-xs">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-medium text-slate-700">Italicize company / subtitle</span>
                        <input type="checkbox" checked={c.entries.italicCompany} onChange={(e) => patchCustomize('entries', { italicCompany: e.target.checked })} className="accent-[#5B45FF]" />
                      </label>
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700">Date/Location separator</span>
                        <select value={c.entries.separator} onChange={(e) => patchCustomize('entries', { separator: e.target.value })} className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs">
                          <option value=" | ">Bar (|)</option>
                          <option value=" • ">Bullet (•)</option>
                          <option value=", ">Comma (,)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* 7. HEADINGS */}
                <div id="cust-headings" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Section Headings</h2>
                  <div className="grid grid-cols-4 gap-2">
                    {['Line', 'Short', 'Accent', 'Top/Bot', 'Left Bar', 'Band', 'Plain', 'Dotted'].map((lbl, idx) => (
                      <button key={lbl} onClick={() => patchCustomize('headings', { style: idx })} className={`py-2.5 px-1 rounded-xl border-2 text-[11px] font-semibold transition ${c.headings.style === idx ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {['capitalize', 'uppercase'].map((cap) => (
                      <button key={cap} onClick={() => patchCustomize('headings', { capitalization: cap })} className={`py-2 rounded-xl border text-xs font-semibold capitalize transition ${c.headings.capitalization === cap ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {cap}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {['none', 'outline', 'filled'].map((ic) => (
                      <button key={ic} onClick={() => patchCustomize('headings', { icons: ic })} className={`py-2 rounded-xl border text-xs font-semibold capitalize transition ${c.headings.icons === ic ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {ic}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 8. FONT */}
                <div id="cust-font" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Font</h2>
                  <FontPicker
                    label="Body Font"
                    value={c.font.body}
                    onSelect={(font) => patchCustomize('font', { body: font })}
                    onPreview={(font) => setFontPreview(font ? { body: font } : null)}
                  />
                  <FontPicker
                    label="Name Font"
                    value={c.font.name}
                    sameOption={{ value: 'same', label: 'Same as body font', previewFont: c.font.body }}
                    onSelect={(font) => patchCustomize('font', { name: font })}
                    onPreview={(font) => setFontPreview(font ? { name: font } : null)}
                  />
                </div>

                {/* 9. COLORS */}
                <div id="cust-colors" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Colors</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ id: 'full', label: 'Full Page' }, { id: 'header', label: 'Header' }, { id: 'border', label: 'Border' }].map((opt) => (
                      <button key={opt.id} onClick={() => patchCustomize('colors', { applyTo: opt.id })} className={`py-2.5 rounded-xl border-2 text-xs font-semibold transition ${c.colors.applyTo === opt.id ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {PRESET_COLORS.map((sw) => (
                      <button
                        key={sw.hex}
                        onClick={() => patchCustomize('colors', { primary: sw.hex })}
                        title={sw.name}
                        className={`w-8 h-8 rounded-full transition ${c.colors.primary.toLowerCase() === sw.hex.toLowerCase() ? 'ring-2 ring-offset-2 ring-[#5B45FF]' : ''}`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                    <input type="color" value={c.colors.primary} onChange={(e) => patchCustomize('colors', { primary: e.target.value })} title="Custom color" className="w-8 h-8 rounded-full border border-slate-200 cursor-pointer p-0 overflow-hidden" />
                  </div>
                </div>

                {/* 10. HEADER */}
                <div id="cust-header" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Header</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {['left', 'center'].map((al) => (
                      <button key={al} onClick={() => patchCustomize('header', { alignment: al })} className={`py-2.5 rounded-xl border-2 text-xs font-semibold capitalize transition ${c.header.alignment === al ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {al}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ id: 'inline', label: 'Inline' }, { id: 'stacked', label: 'Stacked' }, { id: 'two-col', label: '2-Column' }].map((opt) => (
                      <button key={opt.id} onClick={() => patchCustomize('header', { arrangement: opt.id })} className={`py-2 rounded-xl border text-xs font-semibold transition ${c.header.arrangement === opt.id ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ id: 'icon', label: 'Icon' }, { id: 'bullet', label: '• Bullet' }, { id: 'bar', label: '| Bar' }].map((opt) => (
                      <button key={opt.id} onClick={() => patchCustomize('header', { separator: opt.id })} className={`py-2 rounded-xl border text-xs font-semibold transition ${c.header.separator === opt.id ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setAdvancedHeaderOpen((o) => !o)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs font-bold text-[#18152B] flex items-center justify-between">
                    <span>Advanced Settings</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${advancedHeaderOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {advancedHeaderOpen && (
                    <div className="p-3 rounded-xl bg-[#F8F7FA] text-xs">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="font-medium text-slate-700">Name & Title on same line</span>
                        <input type="checkbox" checked={c.header.sameLineTitle} onChange={(e) => patchCustomize('header', { sameLineTitle: e.target.checked })} className="accent-[#5B45FF]" />
                      </label>
                    </div>
                  )}
                </div>

                {/* 11. PHOTO */}
                <div id="cust-photo" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Photo</h2>
                  {!activeResume.personal.photo ? (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Photo design options appear once you add a photo in{' '}
                      <button onClick={() => { setView('content'); setEditingSectionId('personal'); }} className="font-bold text-[#5B45FF] underline">
                        Content → Personal Details
                      </button>.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      <PillSlider label="Photo Size" value={c.photo.size} defaultValue={sliderDefaults.photo.size} unit="px" min={48} max={112} step={8} onChange={(v) => patchCustomize('photo', { size: v })} />
                      <div className="grid grid-cols-3 gap-2">
                        {['circle', 'rounded', 'square'].map((sh) => (
                          <button key={sh} onClick={() => patchCustomize('photo', { shape: sh })} className={`py-2 rounded-xl border text-xs font-semibold capitalize ${c.photo.shape === sh ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                            {sh}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center justify-between text-xs cursor-pointer">
                        <span className="font-semibold text-slate-700">Grayscale</span>
                        <input type="checkbox" checked={c.photo.grayscale} onChange={(e) => patchCustomize('photo', { grayscale: e.target.checked })} className="accent-[#5B45FF]" />
                      </label>
                    </div>
                  )}
                </div>

                {/* 12. LINKS */}
                <div id="cust-links" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Links</h2>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="font-medium text-slate-700">Clickable PDF hyperlinks</span>
                    <input type="checkbox" checked={c.links.clickable} onChange={(e) => patchCustomize('links', { clickable: e.target.checked })} className="accent-[#5B45FF]" />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="font-medium text-slate-700">Hide https:// prefix</span>
                    <input type="checkbox" checked={c.links.hideHttps} onChange={(e) => patchCustomize('links', { hideHttps: e.target.checked })} className="accent-[#5B45FF]" />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="font-medium text-slate-700">Always show contact icons</span>
                    <input type="checkbox" checked={c.links.showIcons} onChange={(e) => patchCustomize('links', { showIcons: e.target.checked })} className="accent-[#5B45FF]" />
                  </label>
                </div>

                {/* 13. FOOTER */}
                <div id="cust-footer" className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
                  <h2 className="text-lg font-extrabold text-[#18152B]">Footer</h2>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span className="font-medium text-slate-700">Show Page Numbers</span>
                    <input type="checkbox" checked={c.footer.showPageNumbers} onChange={(e) => patchCustomize('footer', { showPageNumbers: e.target.checked })} className="accent-[#5B45FF]" />
                  </label>
                  <input
                    type="text"
                    placeholder="Optional footer text..."
                    value={c.footer.customText}
                    onChange={(e) => patchCustomize('footer', { customText: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#5B45FF]"
                  />
                </div>

                {/* 14. SECTION CUSTOMISATIONS */}
                <div id="cust-sections" className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setSectionCustomOpen((open) => !open)}
                    aria-expanded={sectionCustomOpen}
                    className="w-full bg-white rounded-2xl border border-[#ECE7E4] shadow-xs px-5 py-4 flex items-center justify-between gap-3 text-left"
                  >
                    <h2 className="text-lg font-extrabold text-[#18152B]">Section Customisations</h2>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-slate-600 transition ${sectionCustomOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {sectionCustomOpen && (
                    <>
                      {activeResume.sections.filter((sec) => hasSectionControls(sec.type)).map((sec) => {
                        const controls = sectionControls(sec.type);
                        const opts = resolveSectionOptions(sec, c.sections.skillsFormat);
                        const choice = (on) => `rounded-xl border text-xs font-semibold transition ${on ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`;
                        const check = (label, checked, key) => (
                          <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => patchSectionOptions(sec.id, { [key]: e.target.checked })}
                              className="w-4 h-4 rounded accent-[#5B45FF]"
                            />
                            <span className="font-medium text-slate-700">{label}</span>
                          </label>
                        );
                        return (
                          <div key={sec.id} role="group" aria-label={`${sec.title} customisations`} className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-3">
                            <h3 className="text-lg font-extrabold text-[#18152B] wrap-break-word">{sec.title}</h3>

                            {controls.summary && (
                              <div className="space-y-2.5">
                                {check('Display summary as part of header', opts.inHeader, 'inHeader')}
                                {check('Show summary heading', opts.showHeading, 'showHeading')}
                              </div>
                            )}

                            {controls.order && (
                              <div>
                                <span className="block text-xs font-bold text-[#18152B] mb-2">{controls.order.label}</span>
                                <div className="grid grid-cols-2 gap-2">
                                  {[{ id: 'title-first', label: controls.order.titleFirst }, { id: 'org-first', label: controls.order.orgFirst }].map((opt) => (
                                    <button key={opt.id} type="button" aria-pressed={opts.order === opt.id} onClick={() => patchSectionOptions(sec.id, { order: opt.id })} className={`py-2 px-1 ${choice(opts.order === opt.id)}`}>
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {controls.promotions && (
                              <div>
                                <span className="block text-xs font-bold text-[#18152B] mb-2">Employment History</span>
                                {check('Group promotions', opts.groupPromotions, 'groupPromotions')}
                                <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">Roles that follow each other at the same employer are shown under one employer name.</p>
                              </div>
                            )}

                            {controls.formats.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {controls.formats.map((format) => (
                                  <button key={format} type="button" aria-pressed={opts.format === format} onClick={() => patchSectionOptions(sec.id, { format })} className={`py-2 px-3 ${choice(opts.format === format)}`}>
                                    {FORMAT_LABELS[format]}
                                  </button>
                                ))}
                              </div>
                            )}

                            {(opts.format === 'grid' || opts.format === 'level') && (
                              <div className="grid grid-cols-4 gap-2">
                                {[1, 2, 3, 4].map((n) => (
                                  <button
                                    key={n}
                                    type="button"
                                    aria-pressed={opts.columns === n}
                                    aria-label={`${n} ${n === 1 ? 'column' : 'columns'}`}
                                    title={`${n} ${n === 1 ? 'column' : 'columns'}`}
                                    onClick={() => patchSectionOptions(sec.id, { columns: n })}
                                    className={`py-2.5 flex items-center justify-center gap-[2px] ${choice(opts.columns === n)}`}
                                  >
                                    {Array.from({ length: n }, (_, i) => (
                                      <span key={i} className="h-3 rounded-[1px] bg-current" style={{ width: `${Math.max(4, 18 / n - 1)}px` }} />
                                    ))}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5">
                        <span className="block text-xs font-bold text-[#18152B] mb-2">Bullet Style</span>
                        <div className="grid grid-cols-4 gap-2">
                          {['•', '▪', '–', '▸'].map((b) => (
                            <button key={b} onClick={() => patchCustomize('sections', { bulletStyle: b })} className={`py-2 rounded-xl border text-sm font-bold transition ${c.sections.bulletStyle === b ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Floating Undo / Redo Pill (Desktop; on mobile Undo/Redo lives in the editor header across all views) */}
                <div className="hidden lg:flex sticky bottom-3 left-0 right-0 justify-center pointer-events-none pt-2">
                  <div className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-full px-2 py-1.5 flex items-center gap-1">
                    <button onClick={handleUndo} disabled={history.past.length === 0} className="p-2 rounded-full hover:bg-slate-100 text-slate-700 disabled:opacity-30 transition" title="Undo (Cmd/Ctrl+Z)">
                      <Undo2 className="w-4 h-4" />
                    </button>
                    <div className="w-[1px] h-5 bg-slate-200" />
                    <button onClick={handleRedo} disabled={history.future.length === 0} className="p-2 rounded-full hover:bg-slate-100 text-slate-700 disabled:opacity-30 transition" title="Redo (Cmd/Ctrl+Shift+Z)">
                      <Redo2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AI TOOLS PANEL */}
          {view === 'ai' && (
            <aside className="editor-panel no-print w-full lg:w-[500px] xl:w-[540px] shrink-0 flex-1 lg:flex-none lg:h-full overflow-y-auto overscroll-contain thin-scroll p-4 sm:p-5 pb-mobile-bar lg:pb-5 space-y-4">
              <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs overflow-hidden">
                <button onClick={() => setByokOpen((o) => !o)} className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#18152B] hover:bg-slate-50 transition">
                  <span className="flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-[#5B45FF]" />
                    <span>Local API Settings (BYOK)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                      {byokKey ? 'Custom Key Active' : 'Built-in Ready'}
                    </span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${byokOpen ? 'rotate-180' : ''}`} />
                </button>
                {byokOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3 bg-[#FAF9FC]">
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      The AI tools work out-of-the-box here. Optionally, paste your own Gemini API key below to use it instead—it stays strictly in your browser’s <code>localStorage</code>.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#18152B] mb-1">Gemini API Key (Optional)</label>
                        <input type="password" value={byokKey} onChange={(e) => setByokKey(e.target.value)} placeholder="AIzaSy..." className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#5B45FF]" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#18152B] mb-1">Model</label>
                        <select value={byokModel} onChange={(e) => setByokModel(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#5B45FF]">
                          <option value="gemini-3-flash-preview">gemini-3-flash-preview (Default)</option>
                          <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                          <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      {byokKey && (
                        <button
                          onClick={() => {
                            setByokKey('');
                            try { localStorage.removeItem(BYOK_KEY_STORAGE); } catch {}
                            showToast('Cleared custom API key');
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Clear Key
                        </button>
                      )}
                      <button onClick={saveByokSettings} className="px-3.5 py-1.5 rounded-lg bg-[#5B45FF] text-white text-xs font-semibold hover:brightness-105">
                        Save Settings
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'jd-match', label: 'JD Matcher', icon: Target },
                  { id: 'bullets', label: 'Bullet Polisher', icon: Sparkles },
                  { id: 'summary', label: 'Summary', icon: FileText },
                  { id: 'audit', label: 'Resume Audit', icon: ClipboardCheck },
                  { id: 'cover-letter', label: 'Cover Letter', icon: MailPlus },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = aiSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setAiSubTab(tab.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border ${
                        active ? 'bg-[#18152B] text-white border-[#18152B] shadow-xs' : 'bg-white text-slate-600 border-[#ECE7E4] hover:border-slate-300 hover:text-[#18152B]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {aiSubTab === 'jd-match' && (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">JD Matcher & ATS Score</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Paste a target job description to score your resume and uncover missing keywords.</p>
                  </div>
                  <textarea rows={5} value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="Paste the Job Description here..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#5B45FF]" />
                  {jdError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {jdError}</div>}
                  <button onClick={runJdMatch} disabled={jdLoading} className="w-full py-2.5 rounded-xl bg-linear-to-r from-[#5B45FF] to-[#7C5CFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm">
                    {jdLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
                    <span>{jdLoading ? 'Analyzing Match...' : 'Analyze Match'}</span>
                  </button>
                  {jdResult && (
                    <div className="pt-3 border-t border-slate-100 space-y-4">
                      <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAF9FC] border border-slate-100">
                        <div className="relative w-20 h-20 shrink-0">
                          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                            <circle cx="40" cy="40" r="34" fill="none" stroke="#e2e8f0" strokeWidth="7" />
                            <circle
                              cx="40" cy="40" r="34" fill="none"
                              stroke={jdResult.score >= 75 ? '#10b981' : jdResult.score >= 50 ? '#f59e0b' : '#f43f5e'}
                              strokeWidth="7" strokeLinecap="round"
                              strokeDasharray={`${2 * Math.PI * 34}`}
                              strokeDashoffset={`${2 * Math.PI * 34 * (1 - Math.min(100, Math.max(0, jdResult.score)) / 100)}`}
                              className="transition-all duration-700"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-lg font-extrabold text-[#18152B]">{jdResult.score}%</span>
                            <span className="text-[9px] font-bold uppercase text-slate-400">ATS Fit</span>
                          </div>
                        </div>
                        <div className="text-xs text-slate-500 leading-relaxed">
                          <div className="font-bold text-[#18152B] text-sm mb-0.5">{jdResult.score >= 75 ? 'Strong Match' : jdResult.score >= 50 ? 'Moderate Match' : 'Needs Tailoring'}</div>
                          Click any missing keyword below to add it directly to your Skills section.
                        </div>
                      </div>
                      {jdResult.matchedKeywords?.length > 0 && (
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2">Matched Keywords ({jdResult.matchedKeywords.length})</div>
                          <div className="flex flex-wrap gap-1.5">
                            {jdResult.matchedKeywords.map((kw, i) => (
                              <span key={i} className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-800 text-[11px] font-semibold">✓ {kw}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {jdResult.missingKeywords?.length > 0 && (
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700 mb-2">Missing High-Impact Keywords</div>
                          <div className="flex flex-wrap gap-1.5">
                            {jdResult.missingKeywords.map((kw, i) => (
                              <button key={i} onClick={() => addKeywordToSkills(kw)} className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-center gap-1 transition">
                                <Plus className="w-3 h-3" /> {kw}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {jdResult.recommendations?.length > 0 && (
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Tailoring Recommendations</div>
                          <ul className="space-y-2">
                            {jdResult.recommendations.map((rec, i) => (
                              <li key={i} className="text-xs text-slate-700 bg-[#F8F7FA] p-2.5 rounded-xl border border-slate-100 flex items-start gap-2">
                                <span className="font-bold text-[#5B45FF]">{i + 1}.</span>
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

              {aiSubTab === 'bullets' && (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">Bullet Polisher</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Rewrite experience bullets with stronger verbs, quantified impact, and bolded metrics.</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#18152B] mb-1">Select Experience Entry</label>
                      <select value={selectedEntryKey} onChange={(e) => { setSelectedEntryKey(e.target.value); setBulletResult(''); }} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-[#5B45FF]">
                        {experienceEntries.length === 0 && <option value="">No experience entries found</option>}
                        {experienceEntries.map((e) => <option key={e.key} value={e.key}>{e.label}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-[#18152B] mb-1">Tone</label>
                        <select value={bulletTone} onChange={(e) => setBulletTone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#5B45FF]">
                          <option>Impact & Metrics</option>
                          <option>Concise Executive</option>
                          <option>ATS Keyword Rich</option>
                          <option>Action-Oriented</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#18152B] mb-1">Target Role (Optional)</label>
                        <input type="text" value={bulletTargetRole} onChange={(e) => setBulletTargetRole(e.target.value)} placeholder="e.g. Lead Product Manager" className="w-full px-3 py-2 rounded-xl bg-[#F3F2F7] text-xs focus:outline-none focus:ring-2 focus:ring-[#5B45FF]" />
                      </div>
                    </div>
                  </div>
                  {bulletError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {bulletError}</div>}
                  <button onClick={runBulletPolisher} disabled={bulletLoading || experienceEntries.length === 0} className="w-full py-2.5 rounded-xl bg-linear-to-r from-[#5B45FF] to-[#7C5CFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm">
                    {bulletLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{bulletLoading ? 'Rewriting Bullets...' : 'Rewrite Bullets'}</span>
                  </button>
                  {bulletResult && (
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <div className="p-3.5 rounded-xl bg-[#F3F0FF]/60 border border-[#5B45FF]/20 text-xs text-slate-800 space-y-1.5 leading-relaxed">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#5B45FF]">AI-Improved Bullets</div>
                        {bulletResult.split('\n').filter(Boolean).map((line, i) => <div key={i}>{renderInlineRichText(line)}</div>)}
                      </div>
                      <button onClick={applyPolishedBullets} className="w-full py-2.5 rounded-xl bg-[#F43F7A] hover:bg-[#e12e68] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition">
                        <Check className="w-4 h-4" /> Apply to Resume
                      </button>
                    </div>
                  )}
                </div>
              )}

              {aiSubTab === 'summary' && (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">Summary Generator</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Generate 3 tailored professional summary variations from your actual resume experience.</p>
                  </div>
                  <input type="text" value={summaryFocus} onChange={(e) => setSummaryFocus(e.target.value)} placeholder="Optional target role or focus..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs focus:outline-none focus:ring-2 focus:ring-[#5B45FF]" />
                  {summaryError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {summaryError}</div>}
                  <button onClick={runSummaryGenerator} disabled={summaryLoading} className="w-full py-2.5 rounded-xl bg-linear-to-r from-[#5B45FF] to-[#7C5CFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm">
                    {summaryLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                    <span>{summaryLoading ? 'Generating Variations...' : 'Generate 3 Variations'}</span>
                  </button>
                  {summaryResults.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {summaryResults.map((item, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-[#F8F7FA] border border-slate-200/80 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 rounded-md bg-[#F3F0FF] text-[#5B45FF] text-[10px] font-bold uppercase">{item.style}</span>
                            <button onClick={() => applySummaryText(item.text)} className="px-3 py-1 rounded-lg bg-[#18152B] hover:bg-[#2c274f] text-white text-[11px] font-semibold transition">
                              Apply Summary
                            </button>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">{renderInlineRichText(item.text)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {aiSubTab === 'audit' && (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">Full Resume Audit</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Get an instant hiring-manager grade, strengths, and actionable fixes.</p>
                  </div>
                  {auditError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {auditError}</div>}
                  <button onClick={runResumeAudit} disabled={auditLoading} className="w-full py-2.5 rounded-xl bg-linear-to-r from-[#5B45FF] to-[#7C5CFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm">
                    {auditLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
                    <span>{auditLoading ? 'Auditing Resume...' : 'Run Full Resume Audit'}</span>
                  </button>
                  {auditResult && (
                    <div className="pt-3 border-t border-slate-100 space-y-4">
                      <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAF9FC] border border-slate-100">
                        <div className="w-14 h-14 rounded-2xl bg-[#18152B] text-white font-extrabold text-2xl flex items-center justify-center shrink-0">{auditResult.grade}</div>
                        <p className="text-xs text-slate-700 leading-relaxed">{auditResult.verdict}</p>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2">Strengths</div>
                        <ul className="space-y-1.5">
                          {(auditResult.strengths || []).map((st, i) => (
                            <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{st}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-2">Actionable Fixes</div>
                        <ul className="space-y-1.5">
                          {(auditResult.fixes || []).map((fx, i) => (
                            <li key={i} className="text-xs text-slate-700 bg-amber-50/70 border border-amber-200/60 p-2.5 rounded-xl">{fx}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {aiSubTab === 'cover-letter' && (
                <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#18152B]">Cover Letter & Outreach</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Generate a tailored cover letter or a short LinkedIn/email note matched to your resume.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[{ id: 'full', label: 'Full Cover Letter' }, { id: 'short', label: 'LinkedIn / Email Note' }].map((m) => (
                      <button key={m.id} onClick={() => setCoverMode(m.id)} className={`py-2 rounded-xl border-2 text-xs font-semibold transition ${coverMode === m.id ? 'border-[#5B45FF] bg-[#F3F0FF] text-[#5B45FF]' : 'border-slate-200 text-slate-600'}`}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <input type="text" value={coverCompany} onChange={(e) => setCoverCompany(e.target.value)} placeholder="Target Company Name (e.g. Stripe)" className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs focus:outline-none focus:ring-2 focus:ring-[#5B45FF]" />
                  <textarea rows={4} value={coverJd} onChange={(e) => setCoverJd(e.target.value)} placeholder="Paste Job Description or role details..." className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F2F7] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#5B45FF]" />
                  {coverError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {coverError}</div>}
                  <button onClick={runCoverLetter} disabled={coverLoading} className="w-full py-2.5 rounded-xl bg-linear-to-r from-[#5B45FF] to-[#7C5CFF] hover:brightness-105 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition shadow-sm">
                    {coverLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MailPlus className="w-4 h-4" />}
                    <span>{coverLoading ? 'Writing...' : coverMode === 'full' ? 'Generate Cover Letter' : 'Generate Outreach Note'}</span>
                  </button>
                  {coverResult && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Generated Copy</span>
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(coverResult);
                            setCopiedCover(true);
                            showToast('Copied to clipboard!');
                            setTimeout(() => setCopiedCover(false), 2000);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#18152B] text-white text-[11px] font-semibold flex items-center gap-1.5"
                        >
                          {copiedCover ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedCover ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <textarea rows={8} value={coverResult} onChange={(e) => setCoverResult(e.target.value)} className="w-full p-3.5 rounded-xl bg-[#F8F7FA] border border-slate-200 text-xs leading-relaxed text-slate-800 focus:outline-none focus:border-[#5B45FF]" />
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}

          {/* STICKY LIVE RESUME PREVIEW (Desktop lg+ only; mobile uses MobilePreviewModal on demand) */}
          <main id="print-container" className="hidden lg:flex flex-1 min-h-0 min-w-0 bg-[#F3EFEA] overflow-auto overscroll-contain thin-scroll p-4 sm:p-6 flex-col items-center relative print:block print:bg-white">
            <div className="no-print sticky top-0 z-20 mb-4 bg-white/95 backdrop-blur border border-slate-200 shadow-xs rounded-full px-3 py-1.5 flex items-center gap-2 text-xs font-semibold text-slate-700">
              <button onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.08).toFixed(2)))} className="p-1 rounded-full hover:bg-slate-100" title="Zoom Out">
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(1.2, +(z + 0.08).toFixed(2)))} className="p-1 rounded-full hover:bg-slate-100" title="Zoom In">
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <div className="w-[1px] h-4 bg-slate-200" />
              <button onClick={() => setZoom(0.76)} className="px-2 py-0.5 rounded hover:bg-slate-100 text-slate-600">
                Fit
              </button>
            </div>
            <div className="pb-20 flex justify-center w-full print:block print:pb-0">
              {isDesktop && <ResumePreview resume={shownResume} zoom={zoom} />}
            </div>
          </main>
        </div>
      )}

      {/* MOBILE FULL-SCREEN RESUME PREVIEW MODAL (mounts ResumePreview only while open) */}
      {!isDesktop && view !== 'overview' && mobilePreviewOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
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
              { id: 'All Templates', icon: null },
              { id: 'Popular', icon: Star },
              { id: 'Simple', icon: Briefcase },
              { id: 'Modern', icon: Layers },
              { id: 'Creative', icon: Palette },
            ].map((cat) => {
              const Icon = cat.icon;
              const active = templateFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTemplateFilter(cat.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition border cursor-pointer ${
                    active ? 'bg-white border-[#5B45FF] text-[#18152B] shadow-xs ring-2 ring-[#5B45FF]/15' : 'bg-white/70 border-slate-200/90 text-slate-600 hover:bg-white hover:text-[#18152B]'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5 text-slate-500" />}
                  <span>{cat.id}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain thin-scroll p-4 sm:p-6 lg:p-8 pb-safe">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {DESIGN_TEMPLATES.filter((t) => templateFilter === 'All Templates' || t.categories.includes(templateFilter)).map((tpl) => {
              const isSelected = c.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    updateActiveResume((r) => ({
                      ...r,
                      customize: {
                        ...r.customize,
                        ...tpl.patch,
                        layout: { ...r.customize.layout, ...tpl.patch.layout },
                        font: { ...r.customize.font, ...tpl.patch.font },
                        fontSize: { ...r.customize.fontSize, ...tpl.patch.fontSize },
                        spacing: { ...r.customize.spacing, ...tpl.patch.spacing },
                        colors: { ...r.customize.colors, ...tpl.patch.colors },
                        headings: { ...r.customize.headings, ...tpl.patch.headings },
                        entries: { ...r.customize.entries, ...tpl.patch.entries },
                        header: { ...r.customize.header, ...tpl.patch.header },
                        photo: { ...r.customize.photo, ...tpl.patch.photo },
                      },
                    }));
                    setTemplateModalOpen(false);
                    showToast(`Applied ${tpl.name} template (Cmd/Ctrl+Z to undo)`);
                  }}
                  className="group text-left flex flex-col gap-2 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#5B45FF] rounded-xl cursor-pointer"
                >
                  <div
                    className={`relative w-full rounded-xl overflow-hidden bg-white shadow-sm group-hover:shadow-xl group-hover:-translate-y-0.5 transition duration-200 border-2 ${
                      isSelected ? 'border-[#5B45FF] ring-4 ring-[#5B45FF]/15' : 'border-slate-200/80 group-hover:border-[#5B45FF]/50'
                    }`}
                  >
                    <TemplateMiniPreview template={tpl} />
                    {isSelected && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#5B45FF] text-white text-[10px] font-bold shadow-sm flex items-center gap-1">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>
                  <span className={`text-xs font-extrabold tracking-wide uppercase px-0.5 ${isSelected ? 'text-[#5B45FF]' : 'text-[#18152B] dark:text-foreground'}`}>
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
            if (e.key === 'Enter' && renameDraft.trim()) {
              setResumes((prev) => prev.map((r) => (r.id === renamingId ? { ...r, name: renameDraft.trim(), updatedAt: new Date().toISOString() } : r)));
              setRenamingId(null);
              showToast('Resume renamed');
            }
          }}
          className="w-full px-3.5 py-3 rounded-xl bg-[#F3F2F7] dark:bg-muted text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#5B45FF]"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setRenamingId(null)} className="touch-target px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
          <button
            type="button"
            onClick={() => {
              if (!renameDraft.trim()) return;
              setResumes((prev) => prev.map((r) => (r.id === renamingId ? { ...r, name: renameDraft.trim(), updatedAt: new Date().toISOString() } : r)));
              setRenamingId(null);
              showToast('Resume renamed');
            }}
            className="touch-target px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#5B45FF] text-white hover:brightness-105 cursor-pointer"
          >
            Save
          </button>
        </div>
      </ResponsiveModal>

      {/* CONFIRMATION MODAL (Shared accessible dialog) */}
      <ResponsiveModal
        open={Boolean(confirmState)}
        onOpenChange={(next) => !next && setConfirmState(null)}
        title={confirmState?.title || 'Confirm action'}
        variant="dialog"
        contentClassName="p-5 space-y-5"
      >
        <p className="text-sm text-muted-foreground">{confirmState?.message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setConfirmState(null)} className="touch-target px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
          <button type="button" onClick={() => confirmState?.onConfirm?.()} className="touch-target px-4 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer">Confirm</button>
        </div>
      </ResponsiveModal>

      {/* TOAST */}
      {toast && (
        <div role="status" className="no-print fixed bottom-5 right-5 z-[60] max-w-sm bg-[#18152B] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg">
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