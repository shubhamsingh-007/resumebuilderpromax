import React, { useState } from "react";
import { ChevronDown, Info, Plus, RotateCcw } from "lucide-react";

import {
  DEFAULT_COLUMNS_LEFT_LEFT,
  DEFAULT_COLUMNS_RIGHT_LEFT,
  DEFAULT_COLUMNS_SPLIT_WIDTHS,
  DEFAULT_HEADER_SPLIT_LEFT,
  MAX_COLUMNS_LEFT_LEFT,
  MAX_COLUMNS_RIGHT_LEFT,
  MAX_HEADER_SPLIT_LEFT,
  MAX_SPLIT_MIDDLE,
  MAX_SPLIT_SIDE,
  MIN_COLUMNS_LEFT_LEFT,
  MIN_COLUMNS_RIGHT_LEFT,
  MIN_HEADER_SPLIT_LEFT,
  MIN_SPLIT_MIDDLE,
  MIN_SPLIT_SIDE,
  adjustThreeWaySplit,
  adjustTwoWaySplit,
  entryTextStyleInline,
  type ColumnsDatePosition,
  type EntryLayoutConfig,
  type EntryStructure,
  type EntryTextStyle,
  type FullDatePosition,
} from "@/lib/entry-layout";

interface EntryLayoutEditorProps {
  entries: EntryLayoutConfig;
  hasNarrowColumn: boolean;
  onPatchEntries: (patch: Partial<EntryLayoutConfig>) => void;
  onSyncBulletStyle?: (glyph: string) => void;
  onJumpToColumnWidth: () => void;
}

function StructureTileGraphic({ mode, active }: { mode: EntryStructure; active: boolean }) {
  const fill = active ? "bg-brand-primary" : "bg-[#C2C0CC]";
  if (mode === "full") {
    return (
      <div className="w-10 h-6 flex flex-col justify-between py-0.5">
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      </div>
    );
  }
  return (
    <div className="w-10 h-6 grid grid-cols-[1fr_2.4fr] gap-1.5 py-0.5">
      <div className="flex flex-col justify-between">
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      </div>
      <div className="flex flex-col justify-between">
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      </div>
    </div>
  );
}

const TEXT_STYLE_OPTIONS: { id: EntryTextStyle; title: string; className: string }[] = [
  { id: "regular", title: "Regular", className: "font-normal not-italic" },
  { id: "bold", title: "Bold", className: "font-bold not-italic" },
  { id: "italic", title: "Italic", className: "font-normal italic" },
  { id: "bold-italic", title: "Bold & Italic", className: "font-bold italic" },
];

const SEPARATOR_OPTIONS: { value: string; label: string; preview: string }[] = [
  { value: " | ", label: "Bar", preview: "|" },
  { value: " • ", label: "Bullet", preview: "•" },
  { value: ", ", label: "Comma", preview: "," },
  { value: " – ", label: "Dash", preview: "–" },
];

function TextStyleSelector({
  label,
  value,
  onChange,
  testIdPrefix,
}: {
  label: string;
  value: EntryTextStyle;
  onChange: (next: EntryTextStyle) => void;
  testIdPrefix: string;
}) {
  return (
    <div>
      <label className="block text-xs font-bold text-[#18152B] mb-2">{label}</label>
      <div className="flex items-center gap-2">
        {TEXT_STYLE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              aria-label={`${label} ${opt.title}`}
              title={opt.title}
              data-testid={`${testIdPrefix}-${opt.id}`}
              style={entryTextStyleInline(opt.id)}
              className={`w-9 h-9 rounded-xl border text-xs transition flex items-center justify-center ${
                opt.className
              } ${
                active
                  ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
                  : "border-slate-200 bg-white text-[#18152B] hover:border-slate-300"
              }`}
            >
              Aa
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PillButton({
  active,
  onClick,
  children,
  testId,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition ${
        active
          ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
          : "border-slate-200 bg-white text-[#18152B] hover:border-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

export function EntryLayoutEditor({
  entries,
  hasNarrowColumn,
  onPatchEntries,
  onSyncBulletStyle,
  onJumpToColumnWidth,
}: EntryLayoutEditorProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [showLocationTooltip, setShowLocationTooltip] = useState(false);

  const isFull = entries.structure === "full";
  const isColumns = entries.structure === "columns";
  const showNarrowNotice = hasNarrowColumn && (isColumns || entries.datePos === "right");

  const headerSplitRight = 100 - entries.headerSplitLeft;

  const isColsRight = entries.columnsDatePos === "right";
  const isColsLeft = entries.columnsDatePos === "left";
  const isColsSplit = entries.columnsDatePos === "split";

  const twoColLeft = isColsLeft ? entries.columnsLeftLeft : entries.columnsRightLeft;
  const twoColRight = 100 - twoColLeft;
  const twoColMin = isColsLeft ? MIN_COLUMNS_LEFT_LEFT : MIN_COLUMNS_RIGHT_LEFT;
  const twoColMax = isColsLeft ? MAX_COLUMNS_LEFT_LEFT : MAX_COLUMNS_RIGHT_LEFT;
  const twoColDefault = isColsLeft ? DEFAULT_COLUMNS_LEFT_LEFT : DEFAULT_COLUMNS_RIGHT_LEFT;

  const splitWidths = entries.columnsSplitWidths;
  const splitIsDefault =
    splitWidths.left === DEFAULT_COLUMNS_SPLIT_WIDTHS.left &&
    splitWidths.middle === DEFAULT_COLUMNS_SPLIT_WIDTHS.middle &&
    splitWidths.right === DEFAULT_COLUMNS_SPLIT_WIDTHS.right;

  const renderSubtitlePlacement = () => (
    <div>
      <label className="block text-xs font-bold text-[#18152B] mb-2">Subtitle Placement</label>
      <div className="grid grid-cols-2 gap-2">
        <PillButton
          active={entries.subtitlePlacement === "same-line"}
          onClick={() => onPatchEntries({ subtitlePlacement: "same-line" })}
          testId="entry-subtitle-same-line"
        >
          Try Same Line
        </PillButton>
        <PillButton
          active={entries.subtitlePlacement === "below"}
          onClick={() => onPatchEntries({ subtitlePlacement: "below" })}
          testId="entry-subtitle-below"
        >
          Below Title
        </PillButton>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* 1. Structure */}
      <div>
        <label className="block text-xs font-bold text-[#18152B] mb-2">Structure</label>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              { id: "full", label: "Full Width" },
              { id: "columns", label: "Columns" },
            ] as const
          ).map((opt) => {
            const active = entries.structure === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onPatchEntries({ structure: opt.id })}
                aria-pressed={active}
                data-testid={`entry-structure-${opt.id}`}
                className="flex flex-col items-center gap-1.5 group focus:outline-hidden"
              >
                <div
                  className={`w-full py-3.5 rounded-xl border-2 flex items-center justify-center transition ${
                    active
                      ? "border-brand-primary bg-brand-selected-bg"
                      : "border-slate-200 bg-white group-hover:border-slate-300"
                  }`}
                >
                  <StructureTileGraphic mode={opt.id} active={active} />
                </div>
                <span
                  className={`text-xs font-semibold ${active ? "text-[#18152B]" : "text-slate-600"}`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Date & Location Position */}
      <div>
        <label className="block text-xs font-bold text-[#18152B] mb-2">
          Date &amp; Location Position
        </label>
        {isFull ? (
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "right", label: "Right" },
                { id: "below", label: "Below Title" },
              ] as { id: FullDatePosition; label: string }[]
            ).map((opt) => (
              <PillButton
                key={opt.id}
                active={entries.datePos === opt.id}
                onClick={() => onPatchEntries({ datePos: opt.id })}
                testId={`entry-date-pos-${opt.id}`}
              >
                {opt.label}
              </PillButton>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "right", label: "Right" },
                { id: "left", label: "Left" },
                { id: "split", label: "Split" },
              ] as { id: ColumnsDatePosition; label: string }[]
            ).map((opt) => (
              <PillButton
                key={opt.id}
                active={entries.columnsDatePos === opt.id}
                onClick={() => onPatchEntries({ columnsDatePos: opt.id })}
                testId={`entry-cols-date-pos-${opt.id}`}
              >
                {opt.label}
              </PillButton>
            ))}
          </div>
        )}
      </div>

      {/* Narrow-column (< 60%) info banner */}
      {showNarrowNotice && (
        <div
          data-testid="narrow-column-notice"
          className="rounded-xl bg-[#F4F3F8] border border-[#E8E6EF] p-3 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed"
        >
          <Info className="w-4 h-4 shrink-0 text-[#18152B] mt-0.5" />
          <p>
            {isColumns
              ? "In narrow columns, entries switch to a stacked layout to keep text readable. Set "
              : "In narrow columns, Date & Location move below the title to keep entries readable. Set "}
            <button
              type="button"
              onClick={onJumpToColumnWidth}
              className="underline font-semibold text-[#18152B] hover:text-brand-primary transition"
            >
              column width
            </button>{" "}
            {isColumns
              ? "to at least 60% to keep the column layout."
              : "to at least 60% to keep them on the right."}
          </p>
        </div>
      )}

      {/* 3a. Full Width + Right: Entry Header Split */}
      {isFull && entries.datePos === "right" && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#18152B] mb-2">
              Entry Header Split
            </label>
            <div className="grid grid-cols-2 gap-2">
              <PillButton
                active={entries.headerSplit === "auto"}
                onClick={() => onPatchEntries({ headerSplit: "auto" })}
                testId="entry-header-split-auto"
              >
                Auto
              </PillButton>
              <PillButton
                active={entries.headerSplit === "manual"}
                onClick={() => onPatchEntries({ headerSplit: "manual" })}
                testId="entry-header-split-manual"
              >
                Manual
              </PillButton>
            </div>
          </div>

          {entries.headerSplit === "manual" && (
            <div className="border-l-2 border-slate-200 pl-3.5 space-y-4 pt-1">
              {/* Proportional split % controls */}
              <div>
                <div className="flex items-center justify-end mb-1">
                  {entries.headerSplitLeft !== DEFAULT_HEADER_SPLIT_LEFT && (
                    <button
                      type="button"
                      onClick={() => onPatchEntries({ headerSplitLeft: DEFAULT_HEADER_SPLIT_LEFT })}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-primary transition"
                      title={`Reset split to ${DEFAULT_HEADER_SPLIT_LEFT}% / ${100 - DEFAULT_HEADER_SPLIT_LEFT}%`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex items-end gap-2">
                  <div style={{ flexGrow: entries.headerSplitLeft, flexBasis: 0, minWidth: 0 }}>
                    <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                      Title &amp; Subtitle {entries.headerSplitLeft}%
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onPatchEntries({
                          headerSplitLeft: adjustTwoWaySplit(
                            entries.headerSplitLeft,
                            1,
                            MIN_HEADER_SPLIT_LEFT,
                            MAX_HEADER_SPLIT_LEFT,
                          ),
                        })
                      }
                      disabled={entries.headerSplitLeft >= MAX_HEADER_SPLIT_LEFT}
                      aria-label="Increase Title & Subtitle width by 1%"
                      data-testid="inc-header-split-left"
                      className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div style={{ flexGrow: headerSplitRight, flexBasis: 0, minWidth: 0 }}>
                    <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                      Date &amp; Location {headerSplitRight}%
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onPatchEntries({
                          headerSplitLeft: adjustTwoWaySplit(
                            entries.headerSplitLeft,
                            -1,
                            MIN_HEADER_SPLIT_LEFT,
                            MAX_HEADER_SPLIT_LEFT,
                          ),
                        })
                      }
                      disabled={entries.headerSplitLeft <= MIN_HEADER_SPLIT_LEFT}
                      aria-label="Increase Date & Location width by 1%"
                      data-testid="inc-header-split-right"
                      className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {renderSubtitlePlacement()}

              {/* Location Placement with (i) tooltip */}
              <div>
                <div className="flex items-center gap-1.5 mb-2 relative">
                  <label className="text-xs font-bold text-[#18152B]">Location Placement</label>
                  <button
                    type="button"
                    onClick={() => setShowLocationTooltip((v) => !v)}
                    onMouseEnter={() => setShowLocationTooltip(true)}
                    onMouseLeave={() => setShowLocationTooltip(false)}
                    aria-label="About Location Placement"
                    className="text-slate-600 hover:text-[#18152B] transition"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                  {showLocationTooltip && (
                    <div className="absolute left-0 top-6 z-20 w-64 rounded-xl bg-[#18152B] text-white text-[11px] leading-relaxed p-2.5 shadow-lg">
                      Controls whether Location stays on the same line as Date (when space permits)
                      or stacks directly below Date. When stacked, the inline separator is hidden
                      automatically.
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <PillButton
                    active={entries.locationPlacement === "same-line"}
                    onClick={() => onPatchEntries({ locationPlacement: "same-line" })}
                    testId="entry-location-same-line"
                  >
                    Try Same Line
                  </PillButton>
                  <PillButton
                    active={entries.locationPlacement === "below"}
                    onClick={() => onPatchEntries({ locationPlacement: "below" })}
                    testId="entry-location-below"
                  >
                    Below Date
                  </PillButton>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3b. Columns: Subtitle Placement sits at top level */}
      {isColumns && renderSubtitlePlacement()}

      {/* 4. Advanced settings (collapsed by default) */}
      <div className="rounded-2xl bg-[#F8F7FA] border border-[#ECEAF3] overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((o) => !o)}
          aria-expanded={advancedOpen}
          data-testid="entry-advanced-toggle"
          className="w-full px-4 py-3 text-xs font-bold text-[#18152B] flex items-center justify-between hover:bg-[#F3F2F7] transition"
        >
          <span>Advanced settings</span>
          <ChevronDown
            className={`w-4 h-4 text-slate-600 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
          />
        </button>

        {advancedOpen && (
          <div className="px-4 pb-4 pt-1 space-y-4">
            {/* Columns structure: Column Width Auto / Manual */}
            {isColumns && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#18152B] mb-2">
                    Column Width
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <PillButton
                      active={entries.columnWidthMode === "auto"}
                      onClick={() => onPatchEntries({ columnWidthMode: "auto" })}
                      testId="entry-col-width-auto"
                    >
                      Auto
                    </PillButton>
                    <PillButton
                      active={entries.columnWidthMode === "manual"}
                      onClick={() => onPatchEntries({ columnWidthMode: "manual" })}
                      testId="entry-col-width-manual"
                    >
                      Manual
                    </PillButton>
                  </div>
                </div>

                {entries.columnWidthMode === "manual" && !isColsSplit && (
                  <div>
                    {twoColLeft !== twoColDefault && (
                      <div className="flex justify-end mb-1">
                        <button
                          type="button"
                          onClick={() =>
                            onPatchEntries(
                              isColsLeft
                                ? { columnsLeftLeft: DEFAULT_COLUMNS_LEFT_LEFT }
                                : { columnsRightLeft: DEFAULT_COLUMNS_RIGHT_LEFT },
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-primary transition"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset
                        </button>
                      </div>
                    )}
                    <div className="flex items-end gap-2">
                      <div style={{ flexGrow: twoColLeft, flexBasis: 0, minWidth: 52 }}>
                        <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                          Left {twoColLeft}%
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = adjustTwoWaySplit(twoColLeft, 1, twoColMin, twoColMax);
                            onPatchEntries(
                              isColsLeft ? { columnsLeftLeft: next } : { columnsRightLeft: next },
                            );
                          }}
                          disabled={twoColLeft >= twoColMax}
                          aria-label="Increase Left column width by 1%"
                          data-testid="inc-entry-col-left"
                          className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div style={{ flexGrow: twoColRight, flexBasis: 0, minWidth: 52 }}>
                        <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                          Right {twoColRight}%
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = adjustTwoWaySplit(twoColLeft, -1, twoColMin, twoColMax);
                            onPatchEntries(
                              isColsLeft ? { columnsLeftLeft: next } : { columnsRightLeft: next },
                            );
                          }}
                          disabled={twoColLeft <= twoColMin}
                          aria-label="Increase Right column width by 1%"
                          data-testid="inc-entry-col-right"
                          className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {entries.columnWidthMode === "manual" && isColsSplit && (
                  <div>
                    {!splitIsDefault && (
                      <div className="flex justify-end mb-1">
                        <button
                          type="button"
                          onClick={() =>
                            onPatchEntries({
                              columnsSplitWidths: { ...DEFAULT_COLUMNS_SPLIT_WIDTHS },
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-primary transition"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset
                        </button>
                      </div>
                    )}
                    <div className="flex items-end gap-1.5">
                      <div style={{ flexGrow: splitWidths.left, flexBasis: 0, minWidth: 46 }}>
                        <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                          Left {splitWidths.left}%
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onPatchEntries({
                              columnsSplitWidths: adjustThreeWaySplit(splitWidths, "left"),
                            })
                          }
                          disabled={
                            splitWidths.left >= MAX_SPLIT_SIDE ||
                            splitWidths.middle <= MIN_SPLIT_MIDDLE
                          }
                          aria-label="Increase Left column width by 1%"
                          data-testid="inc-entry-split-left"
                          className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div style={{ flexGrow: splitWidths.middle, flexBasis: 0, minWidth: 68 }}>
                        <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                          Middle {splitWidths.middle}%
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onPatchEntries({
                              columnsSplitWidths: adjustThreeWaySplit(splitWidths, "middle"),
                            })
                          }
                          disabled={
                            splitWidths.middle >= MAX_SPLIT_MIDDLE ||
                            (splitWidths.left <= MIN_SPLIT_SIDE &&
                              splitWidths.right <= MIN_SPLIT_SIDE)
                          }
                          aria-label="Increase Middle column width by 1%"
                          data-testid="inc-entry-split-middle"
                          className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div style={{ flexGrow: splitWidths.right, flexBasis: 0, minWidth: 46 }}>
                        <div className="text-[11px] font-medium text-slate-600 mb-1 truncate">
                          Right {splitWidths.right}%
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onPatchEntries({
                              columnsSplitWidths: adjustThreeWaySplit(splitWidths, "right"),
                            })
                          }
                          disabled={
                            splitWidths.right >= MAX_SPLIT_SIDE ||
                            splitWidths.middle <= MIN_SPLIT_MIDDLE
                          }
                          aria-label="Increase Right column width by 1%"
                          data-testid="inc-entry-split-right"
                          className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 text-[#18152B] flex items-center justify-center transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Full Width + Below Title: Subtitle Placement lives inside Advanced settings */}
            {isFull && entries.datePos === "below" && renderSubtitlePlacement()}

            {/* Typography controls: Regular / Bold / Italic / Bold & Italic */}
            <TextStyleSelector
              label="Subtitle"
              value={entries.subtitleStyle}
              onChange={(subtitleStyle) =>
                onPatchEntries({
                  subtitleStyle,
                  italicCompany: subtitleStyle === "italic" || subtitleStyle === "bold-italic",
                })
              }
              testIdPrefix="entry-subtitle-style"
            />

            <TextStyleSelector
              label="Date"
              value={entries.dateStyle}
              onChange={(dateStyle) => onPatchEntries({ dateStyle })}
              testIdPrefix="entry-date-style"
            />

            <TextStyleSelector
              label="Location"
              value={entries.locationStyle}
              onChange={(locationStyle) => onPatchEntries({ locationStyle })}
              testIdPrefix="entry-location-style"
            />

            {/* Description Indentation */}
            <div>
              <label className="block text-xs font-bold text-[#18152B] mb-2">
                Description Indentation
              </label>
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={entries.indentBody}
                  onChange={(e) => onPatchEntries({ indentBody: e.target.checked })}
                  data-testid="entry-indent-body"
                  className="w-4 h-4 rounded border-slate-300 accent-brand-primary cursor-pointer"
                />
                <span className="text-xs font-medium text-[#18152B]">Indent body</span>
              </label>
            </div>

            {/* List Style */}
            <div>
              <label className="block text-xs font-bold text-[#18152B] mb-2">List Style</label>
              <div className="grid grid-cols-2 gap-2">
                <PillButton
                  active={entries.listStyle === "bullet"}
                  onClick={() => {
                    onPatchEntries({ listStyle: "bullet" });
                    onSyncBulletStyle?.("•");
                  }}
                  testId="entry-list-bullet"
                >
                  • Bullet
                </PillButton>
                <PillButton
                  active={entries.listStyle === "hyphen"}
                  onClick={() => {
                    onPatchEntries({ listStyle: "hyphen" });
                    onSyncBulletStyle?.("–");
                  }}
                  testId="entry-list-hyphen"
                >
                  – Hyphen
                </PillButton>
              </div>
            </div>

            {/* Date & Location Order */}
            <div>
              <label className="block text-xs font-bold text-[#18152B] mb-2">
                Date &amp; Location Order
              </label>
              <div className="grid grid-cols-2 gap-2">
                <PillButton
                  active={entries.dateLocationOrder === "date-location"}
                  onClick={() => onPatchEntries({ dateLocationOrder: "date-location" })}
                  testId="entry-order-date-location"
                >
                  Date - Location
                </PillButton>
                <PillButton
                  active={entries.dateLocationOrder === "location-date"}
                  onClick={() => onPatchEntries({ dateLocationOrder: "location-date" })}
                  testId="entry-order-location-date"
                >
                  Location - Date
                </PillButton>
              </div>
            </div>

            {/* Date & Location Separator (directly below Date & Location Order) */}
            <div>
              <label className="block text-xs font-bold text-[#18152B] mb-2">
                Date &amp; Location Separator
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {SEPARATOR_OPTIONS.map((opt) => (
                  <PillButton
                    key={opt.value}
                    active={entries.separator === opt.value}
                    onClick={() => onPatchEntries({ separator: opt.value })}
                    testId={`entry-sep-${opt.label.toLowerCase()}`}
                  >
                    {opt.preview}
                  </PillButton>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
