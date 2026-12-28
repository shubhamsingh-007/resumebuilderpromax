import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { MobileEditorBars } from "@/components/MobileEditorBars";
import { MobilePreviewModal } from "@/components/MobilePreviewModal";
import { DownloadMenu } from "@/components/DownloadMenu";
import {
  buildResumeFileName,
  generateResumeDocxBytes,
  triggerBlobDownload,
} from "@/lib/resume-docx";
import { tryServerPdfDownload } from "@/lib/client-pdf-export";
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
  BYOK_AUTH_INVALID_EVENT,
  BYOK_FALLBACK_EVENT,
  BYOK_STORAGE_KEY,
  IMPORT_RESUME_AI_SYSTEM_PROMPT,
  callByokAI,
  defaultByokConfig,
  isByokVerified,
  loadByokConfig,
  markByokVerified,
  saveByokConfig,
  testByokConnection,
  type ByokConfig,
  type ByokFallbackEventDetail,
} from "@/lib/byok-ai";
import { ByokSettingsCard } from "@/components/ByokSettingsCard";
import { FreeAtsCheckerCard } from "@/components/FreeAtsCheckerCard";
import { replaceWeakPhraseInDescription } from "@/lib/free-ats-checker";
import {
  AiToolsHub,
  AiToolHeaderBar,
  type AiToolId,
  type AiToolBadgeInfo,
} from "@/components/AiToolsHub";
import { usePagedLayout } from "@/lib/resume-pagination";
import { consumePendingDownload, readAuthRedirectError } from "@/lib/pending-download";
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

import {
  PAGE_GAP_PX,
  MM_TO_PX,
  STORAGE_KEY,
  PRESET_COLORS,
  CUSTOMIZE_NAV,
  DESIGN_TEMPLATES,
  DEFAULT_CUSTOMIZE,
  createSampleResume,
  applyTemplatePatch,
  createBlankResume,
  templateSampleCache,
  templateSample,
  deepMergeResume,
  type ContactFieldKey,
  type ResumePersonal,
  type ResumeSkillGroup,
  type ResumeEntryItem,
  type ResumeSection,
  type ResumeCustomize,
  type ResumeData,
  type DesignTemplate,
  type TemplatePatch,
  type ByokTestStatus,
  type LastImportedSource,
  type JdMatchResult,
  type SummaryVariation,
  type AuditResult,
  type ConfirmState,
  type FontPreviewState,
  type ExperienceEntryOption,
} from "@/lib/resume-templates";

export type { ResumeData } from "@/lib/resume-templates";
import { ResumePreview } from "@/components/ResumePreview";
import { renderInlineRichText } from "@/lib/resume-rich-text-render";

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
  const [inlinePolishDraft, setInlinePolishDraft] = useState<{
    secId: string;
    itemId: string;
    isSummary: boolean;
    contextLabel: string;
    before: string;
    after: string;
  } | null>(null);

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
    const handleByokAuthInvalid = () => {
      const nextByok = loadByokConfig();
      setByokConfig(nextByok);
      setByokDraft(nextByok);
      setAiHubScreen("home");
      setByokOpen(true);
      setByokTestStatus({
        type: "error",
        message: "Your API key was rejected by the provider. Please verify or update it.",
      });
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(BYOK_FALLBACK_EVENT, handleByokFallback);
    window.addEventListener(BYOK_AUTH_INVALID_EVENT, handleByokAuthInvalid);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(BYOK_FALLBACK_EVENT, handleByokFallback);
      window.removeEventListener(BYOK_AUTH_INVALID_EVENT, handleByokAuthInvalid);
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

  const [postDownloadFormat, setPostDownloadFormat] = useState<"pdf" | "docx" | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  const handleDownloadPdf = useCallback(async () => {
    const pageFormat: "A4" | "Letter" =
      activeResume?.customize?.document?.pageFormat === "Letter" ? "Letter" : "A4";
    const fileName = buildResumeFileName(
      activeResume?.personal?.fullName,
      activeResume?.name,
      "pdf",
    );

    // 1. Try 1-tap server-side PDF via Cloudflare Browser Run (when configured & print DOM is mounted).
    if (!pdfDownloading && typeof document !== "undefined" && document.getElementById("resume-print-area")) {
      setPdfDownloading(true);
      try {
        const downloaded = await tryServerPdfDownload({ fileName, pageFormat });
        if (downloaded) {
          trackEvent("export_completed", {
            format: "pdf",
            page_format: pageFormat,
            mode: "server",
          });
          showToast(`Downloaded ${fileName}`);
          setPostDownloadFormat("pdf");
          return;
        }
      } finally {
        setPdfDownloading(false);
      }
    }

    // 2. Automatic graceful fallback to browser print dialog.
    trackEvent("export_completed", {
      format: "pdf",
      page_format: pageFormat,
      mode: "print",
    });
    const onAfterPrint = () => {
      window.removeEventListener("afterprint", onAfterPrint);
      setPostDownloadFormat("pdf");
    };
    window.addEventListener("afterprint", onAfterPrint, { once: true });
    if (isDesktop || mobilePreviewOpen) {
      window.print();
      return;
    }
    setMobilePrintPending(true);
  }, [
    isDesktop,
    mobilePreviewOpen,
    pdfDownloading,
    activeResume?.personal?.fullName,
    activeResume?.name,
    activeResume?.customize?.document?.pageFormat,
    showToast,
  ]);

  const handleDownloadDocx = useCallback(() => {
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
      showToast(`Downloaded ${fileName} (ATS Single-Column)`);
      setPostDownloadFormat("docx");
    } catch (err) {
      console.error("DOCX export failed:", err);
      showToast("Could not generate Word file. Please try again.");
    }
  }, [activeResume, showToast]);

  // Surface any OAuth redirect cancellation/error cleanly and strip error params from the URL.
  useEffect(() => {
    const authError = readAuthRedirectError(window.location.search, window.location.hash);
    if (!authError) return;
    showToast(authError);
    const url = new URL(window.location.href);
    url.searchParams.delete("error");
    url.searchParams.delete("error_code");
    url.searchParams.delete("error_description");
    const nextHash = url.hash.includes("error=") ? "" : url.hash;
    window.history.replaceState(window.history.state, "", url.pathname + url.search + nextHash);
  }, [showToast]);

  // Auto-resume a download that was gated behind login (works across both in-modal auth and OAuth redirects).
  useEffect(() => {
    if (!account.user || account.status === "loading") return;
    const pending = consumePendingDownload();
    if (!pending) return;
    const timer = window.setTimeout(() => {
      if (pending.format === "pdf") handleDownloadPdf();
      else handleDownloadDocx();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [account.user, account.status, handleDownloadPdf, handleDownloadDocx]);

  // Landing hero page: shown on a fresh visit to / until the visitor enters the studio.
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("template")) return false;
    }
    return !hasEnteredStudio();
  });
  const handleOpenLanding = useCallback(() => {
    clearEnteredStudio();
    setStartOpen(false);
    setEditingSectionId(null);
    setShowLanding(true);
  }, []);

  // Deep-link handoff from SEO pages (/?template=<slug>): enter studio directly with that template.
  const deepLinkedTemplateRef = useRef(false);
  useEffect(() => {
    if (deepLinkedTemplateRef.current || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const tplSlug = url.searchParams.get("template");
    if (!tplSlug) return;
    deepLinkedTemplateRef.current = true;
    const matched = DESIGN_TEMPLATES.find((t) => t.id === tplSlug);
    markEnteredStudio();
    setShowLanding(false);
    if (matched) {
      const id = createUniqueId("resume");
      setResumes((prev) => {
        const kept = prev.filter((r) => !(r.id === "resume-new" && isUntouchedBlank(r)));
        return [createBlankResume(id, `Resume ${kept.length + 1}`, true, matched), ...kept];
      });
      setActiveId(id);
      setHistory({ past: [], future: [] });
      setView("content");
      setEditingSectionId(null);
      setStartOpen(false);
      trackEvent("resume_started", { method: "template", template_id: matched.id });
      showToast(`Started a blank resume with ${matched.name}`);
    }
    url.searchParams.delete("template");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [showToast]);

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
      if (isLocalParseWeak(parsed) && isByokVerified(byokConfig)) {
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
    if (!isByokVerified(byokConfig)) {
      setView("ai");
      setByokOpen(true);
      showToast("Test and verify your API key in API Settings (BYOK) to re-parse with AI.");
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
      const verified = markByokVerified(byokDraft);
      saveByokConfig(verified);
      setByokConfig(verified);
      setByokDraft(verified);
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

  const commitKeywordToSkills = (keyword: string) => {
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

  const addKeywordToSkills = (keyword: string) => {
    setConfirmState({
      title: `Add "${keyword}" to your Skills?`,
      message: `Only add skills you actually have and can back up in an interview. This will add "${keyword}" to your Skills section.`,
      confirmLabel: "Yes, I have this skill",
      onConfirm: () => {
        commitKeywordToSkills(keyword);
        setConfirmState(null);
      },
    });
  };

  const handleJumpToSection = (secId: string) => {
    setView("content");
    setEditingSectionId(secId);
  };

  const handleSwapWeakPhrase = (
    secId: string,
    itemId: string,
    bulletIndex: number,
    weakPhrase: string,
    replacementVerb: string,
  ) => {
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) => {
        if (s.id !== secId || !s.items) return s;
        return {
          ...s,
          items: s.items.map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              description: replaceWeakPhraseInDescription(
                item.description || "",
                bulletIndex,
                weakPhrase,
                replacementVerb,
              ),
            };
          }),
        };
      }),
    }));
    showToast(`Swapped "${weakPhrase}" → "${replacementVerb}"`);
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
          'You are an executive resume writer. Rewrite resume bullets using strong action verbs and clear impact, using **bold** markdown around existing metrics. STRICT TRUTHFULNESS RULE: NEVER invent, estimate, or fabricate numbers, percentages, dollar/rupee amounts, tools, technologies, titles, or dates that are not in the original text. If a bullet would benefit from a metric not provided by the user, use an explicit placeholder like [X%] or [$Y] so they can fill in their real figure. Return ONLY bullet lines starting with "• ".',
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
      const truthfulnessRule =
        "STRICT TRUTHFULNESS RULE: NEVER invent, estimate, or fabricate numbers, percentages, currency amounts, tools, titles, or dates not present in the original text. If a metric is missing, use an explicit placeholder like [X%] so the user can fill in their real figure.";
      const polished = String(
        await callGeminiAPI({
          systemPrompt: isSummary
            ? `Tighten and elevate this professional summary for clarity and impact, using **bold** around existing metrics. ${truthfulnessRule} Return ONLY the improved paragraph.`
            : `Improve these resume bullets with strong action verbs and **bold** around existing metrics. ${truthfulnessRule} Return ONLY bullet lines starting with "• ".`,
          prompt: `Context: ${contextLabel}\n\nOriginal:\n${sourceText}`,
          byokConfig,
          tool: "inline_polish",
        }),
      ).trim();
      setInlinePolishDraft({
        secId,
        itemId,
        isSummary,
        contextLabel,
        before: sourceText,
        after: polished,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "AI polish failed");
    } finally {
      setInlineAiLoadingId(null);
    }
  };

  const acceptInlinePolishDraft = () => {
    if (!inlinePolishDraft) return;
    const { secId, itemId, isSummary, after } = inlinePolishDraft;
    updateActiveResume((r) => ({
      ...r,
      sections: r.sections.map((s) => {
        if (s.id !== secId) return s;
        if (isSummary) return { ...s, summaryText: after, visible: true, summaryVisible: true };
        return {
          ...s,
          items: (s.items || []).map((it) => (it.id === itemId ? { ...it, description: after } : it)),
        };
      }),
    }));
    setInlinePolishDraft(null);
    showToast("Applied AI polish (Cmd/Ctrl+Z to undo)");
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
                          {isByokVerified(byokConfig)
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
                {/* 1. TEMPLATES */}
                <div
                  id="cust-templates"
                  className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-[#18152B]">Design Templates</h2>
                      <p className="text-xs text-slate-600">Update your entire resume design with one click.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTemplateModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white font-bold text-xs shadow-xs transition cursor-pointer shrink-0"
                    >
                      All {DESIGN_TEMPLATES.length} templates
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {DESIGN_TEMPLATES.slice(0, 4).map((tpl) => {
                      const active = c.template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            updateActiveResume((r) => ({
                              ...r,
                              customize: applyTemplatePatch(r.customize, tpl.patch),
                            }));
                            showToast(`Applied ${tpl.name} template`);
                          }}
                          className={`rounded-lg overflow-hidden border-2 transition cursor-pointer bg-white ${
                            active
                              ? "border-brand-primary ring-2 ring-brand-primary/15"
                              : "border-slate-200/80 hover:border-brand-primary/50"
                          }`}
                          title={`Use ${tpl.name} template`}
                        >
                          <TemplateMiniPreview template={tpl} />
                        </button>
                      );
                    })}
                  </div>

                </div>

                {/* 2. DOCUMENT */}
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
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[#18152B]">Density Preset</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          id: "compact",
                          label: "Compact",
                          patch: { lineHeight: 1.2, elementGap: 6, marginX: 12, marginY: 12 },
                        },
                        {
                          id: "balanced",
                          label: "Balanced",
                          patch: { lineHeight: 1.35, elementGap: 10, marginX: 16, marginY: 16 },
                        },
                        {
                          id: "spacious",
                          label: "Spacious",
                          patch: { lineHeight: 1.5, elementGap: 14, marginX: 20, marginY: 20 },
                        },
                      ].map((preset) => {
                        const active =
                          Math.abs(c.spacing.lineHeight - preset.patch.lineHeight) < 0.06 &&
                          Math.abs(c.spacing.marginX - preset.patch.marginX) <= 2;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => patchCustomize("spacing", preset.patch)}
                            className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              active
                                ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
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
              const byokReady = isByokVerified(byokConfig);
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
                  <FreeAtsCheckerCard
                    resume={activeResume}
                    onAddKeyword={addKeywordToSkills}
                    onJumpToSection={handleJumpToSection}
                    onSwapWeakPhrase={handleSwapWeakPhrase}
                  />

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
          onDownloadDocx={handleDownloadDocx}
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

      {/* AI INLINE POLISH REVIEW MODAL (Compare / Accept / Discard) */}
      <ResponsiveModal
        open={Boolean(inlinePolishDraft)}
        onOpenChange={(next) => !next && setInlinePolishDraft(null)}
        title="Review AI suggestion"
        description={inlinePolishDraft?.contextLabel || ""}
        variant="dialog"
        contentClassName="p-5 space-y-4 max-w-2xl"
      >
        <p className="text-xs text-muted-foreground">
          Verify every detail before accepting—never keep metrics or skills you cannot back up in an
          interview.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Original
            </div>
            <div className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
              {inlinePolishDraft?.before}
            </div>
          </div>
          <div className="rounded-xl border border-brand-primary/30 bg-brand-selected-bg/40 p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              Suggested
            </div>
            <div className="text-xs text-[#18152B] whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
              {inlinePolishDraft?.after}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid="inline-polish-discard"
            onClick={() => setInlinePolishDraft(null)}
            className="touch-target px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Discard
          </button>
          <button
            type="button"
            data-testid="inline-polish-accept"
            onClick={acceptInlinePolishDraft}
            className="touch-target px-4 py-2 rounded-xl text-xs font-bold bg-[#292524] text-white hover:bg-[#1C1917] cursor-pointer"
          >
            Accept changes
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

      {/* POST-DOWNLOAD NEXT STEPS MODAL (non-blocking save, track & share) */}
      <ResponsiveModal
        open={Boolean(postDownloadFormat)}
        onOpenChange={(next) => !next && setPostDownloadFormat(null)}
        title={postDownloadFormat === "docx" ? "Word file downloaded" : "Your resume is ready"}
        variant="dialog"
        contentClassName="p-5 space-y-4"
      >
        <p className="text-sm text-muted-foreground leading-relaxed">
          {postDownloadFormat === "docx"
            ? "Your single-column ATS-safe Word (.docx) resume has been saved to your device."
            : "Tip: in the print dialog, choose 'Save as PDF' and turn off headers & footers for a clean page."}
        </p>

        {!account.user && (
          <div className="rounded-2xl border border-[#ECE7E4] bg-[#FBF8F6] p-4 space-y-2.5">
            <div className="text-sm font-bold text-[#18152B]">
              Keep this resume synced across devices
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Right now this resume lives only in this browser. Create a free account to back it up,
              edit from your phone, or attach snapshots in the Job Tracker.
            </p>
            <button
              type="button"
              data-testid="post-download-save-cta"
              onClick={() => {
                setPostDownloadFormat(null);
                setAccountMode("signup");
                setAccountPrompt("Create a free account to back up your resumes to the cloud.");
                setAccountOpen(true);
              }}
              className="w-full h-10 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-bold transition cursor-pointer"
            >
              Save to Free Account
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <Link
            to="/jobs"
            onClick={() => setPostDownloadFormat(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:underline"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Track this application</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const shareUrl = window.location.origin;
                if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
                  navigator
                    .share({
                      title: "Resume Typeset",
                      text: "Free resume builder with zero watermarks and no sign-up required.",
                      url: shareUrl,
                    })
                    .catch(() => {});
                  return;
                }
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                showToast("Link copied to clipboard");
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#18152B] transition cursor-pointer"
            >
              Share / Copy link
            </button>
          </div>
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
