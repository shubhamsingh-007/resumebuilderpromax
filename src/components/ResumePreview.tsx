import React, { useEffect, useMemo, useRef } from "react";
import { ExternalLink, Globe, Link2, Linkedin, Mail, MapPin, Phone } from "lucide-react";
import { ContactIconBadge } from "@/components/HeaderCustomizer";
import { DarkSectionIcon } from "@/components/DarkSectionIcon";
import { sanitizeResumePhotoUrl } from "@/lib/resume-photo";
import { resolveResumeColors } from "@/lib/resume-colors";
import { normalizeFooterConfig, normalizeLinksConfig } from "@/lib/link-footer-style";
import {
  parseInlineMarks,
  runsToMarkdown,
  textParagraphs,
  toSafeContactHref,
} from "@/lib/rich-text";
import { looksLikeUrl, normalizeCustomLinks, resolveContactLink } from "@/lib/contact-links";
import { usePagedLayout } from "@/lib/resume-pagination";
import {
  buildMixBands,
  clampLeftWidth,
  isSectionVisible,
  isSubheadingVisible,
  normalizeLayoutConfig,
  resolveSectionColumn,
  sectionsStartingNewPage,
} from "@/lib/resume-content";
import {
  groupByEmployer,
  resolveSectionOptions,
  splitSkillLevel,
  type SectionOptions,
} from "@/lib/resume-section-options";
import { fontStack } from "@/lib/resume-fonts";
import { normalizeHeadingStyle } from "@/lib/section-heading-styles";
import { normalizeHeaderConfig } from "@/lib/header-style";
import { formatDateRange } from "@/lib/resume-dates";
import {
  DEFAULT_COLUMNS_LEFT_LEFT,
  DEFAULT_COLUMNS_RIGHT_LEFT,
  DEFAULT_COLUMNS_SPLIT_WIDTHS,
  entryListGlyph,
  entryTextStyleClasses,
  entryTextStyleInline,
  hasNarrowResumeColumn,
  isColumnNarrow,
  normalizeEntryLayoutConfig,
} from "@/lib/entry-layout";
import {
  MM_TO_PX,
  PAGE_GAP_PX,
  type ContactFieldKey,
  type ResumeData,
  type ResumeEntryItem,
  type ResumeSection,
  type ResumeSkillGroup,
} from "@/lib/resume-templates";
import { renderInlineRichText, type InlineLinkStyleOptions } from "@/lib/resume-rich-text-render";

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
          <DarkSectionIcon type={sec.kind || sec.type} className="w-3.5 h-3.5" />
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
