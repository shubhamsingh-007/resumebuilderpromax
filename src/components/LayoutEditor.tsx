import React, { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, RotateCcw, SeparatorHorizontal, X } from "lucide-react";

import { PersonalDetailsIcon } from "@/components/DarkSectionIcon";
import {
  DEFAULT_LEFT_WIDTH,
  MAX_LEFT_WIDTH,
  MIN_LEFT_WIDTH,
  applyLayoutRowOrder,
  applyTwoColumnOrder,
  buildMixBands,
  isPageBreakRowId,
  moveItemToMixSlot,
  resolveSectionColumn,
  sectionLayoutRows,
  type ColumnMode,
  type HeaderPosition,
  type LayoutConfig,
  type LayoutRow,
  type LayoutSection,
  type SectionColumn,
} from "@/lib/resume-content";

export interface LayoutEditorSection extends LayoutSection {
  title: string;
}

interface LayoutEditorProps<T extends LayoutEditorSection> {
  layout: LayoutConfig;
  sections: T[];
  renderIcon: (section: T) => ReactNode;
  isShown: (section: T) => boolean;
  onChangeColumns: (columns: ColumnMode) => void;
  onChangeHeaderPosition: (pos: HeaderPosition) => void;
  onChangeLeftWidth: (leftWidth: number) => void;
  onChangeSections: (nextSections: T[]) => void;
  onAddBreak: () => void;
  onRemoveBreak: (sectionId: string) => void;
}

// ---------------------------------------------------------------------------
// Visual selector icons for Columns (One / Two / Mix) & Header Position
// ---------------------------------------------------------------------------

function ColumnsTileGraphic({ mode, active }: { mode: ColumnMode; active: boolean }) {
  const fill = active ? "bg-brand-primary" : "bg-[#C2C0CC]";
  if (mode === "one") {
    return (
      <div className="w-10 h-6 flex flex-col justify-between py-0.5">
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      </div>
    );
  }
  if (mode === "two") {
    return (
      <div className="w-10 h-6 grid grid-cols-2 gap-1 py-0.5">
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
  return (
    <div className="w-10 h-6 flex flex-col justify-between py-0.5">
      <div className="grid grid-cols-2 gap-1">
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      </div>
      <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      <div className="grid grid-cols-2 gap-1">
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
        <span className={`h-1.5 w-full rounded-[2px] ${fill}`} />
      </div>
    </div>
  );
}

function HeaderPositionTile({
  position,
  active,
  onClick,
}: {
  position: HeaderPosition;
  active: boolean;
  onClick: () => void;
}) {
  const fill = active ? "bg-brand-primary" : "bg-[#C2C0CC]";
  const label = position === "top" ? "Top" : position === "left" ? "Left" : "Right";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={`header-pos-${position}`}
      className="flex flex-col items-center gap-1.5 group focus:outline-hidden"
    >
      <div
        className={`w-full aspect-4/5 max-w-[68px] rounded-xl border-2 overflow-hidden bg-white transition flex ${
          position === "top" ? "flex-col" : position === "right" ? "flex-row-reverse" : "flex-row"
        } ${
          active
            ? "border-brand-primary ring-2 ring-brand-primary/15"
            : "border-slate-200 group-hover:border-slate-300"
        }`}
      >
        <div className={`${fill} ${position === "top" ? "w-full h-[42%]" : "w-[46%] h-full"}`} />
        <div className="flex-1 bg-white" />
      </div>
      <span className={`text-xs font-semibold ${active ? "text-[#18152B]" : "text-slate-600"}`}>
        {label}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Locked Personal Details block & draggable section/page-break pills
// ---------------------------------------------------------------------------

function PersonalDetailsLockedCard({ compact = false }: { compact?: boolean }) {
  return (
    <div
      data-testid="locked-personal-details"
      className={`rounded-xl bg-[#F3F2F7] border border-[#E8E6EF] flex flex-col items-center justify-center gap-1.5 text-center select-none ${
        compact ? "py-5 px-3 min-h-[82px]" : "py-4 px-3 min-h-[68px]"
      }`}
    >
      <PersonalDetailsIcon className="w-5 h-5 text-[#18152B]" />
      <span className="text-xs font-bold text-[#18152B]">Personal Details</span>
    </div>
  );
}

function PillContent<T extends LayoutEditorSection>({
  row,
  section,
  renderIcon,
  isShown,
  onRemoveBreak,
  dragHandleProps,
}: {
  row: LayoutRow;
  section: T;
  renderIcon: (section: T) => ReactNode;
  isShown: (section: T) => boolean;
  onRemoveBreak: (sectionId: string) => void;
  dragHandleProps?: Record<string, unknown>;
}) {
  if (row.kind === "break") {
    return (
      <>
        <button
          type="button"
          {...dragHandleProps}
          aria-label="Reorder page break"
          title="Drag to move page break"
          className="p-1 text-slate-600 cursor-grab active:cursor-grabbing touch-none hover:text-brand-primary rounded-md focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
        <span className="min-w-0 flex-1 flex items-center gap-1.5 font-bold text-[#18152B] truncate">
          <SeparatorHorizontal className="w-3.5 h-3.5 shrink-0 text-[#18152B]" />
          <span className="truncate">Page break</span>
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemoveBreak(row.sectionId);
          }}
          aria-label={`Remove page break under ${section.title}`}
          title="Remove page break"
          className="p-1 shrink-0 rounded-md text-slate-600 hover:bg-white hover:text-[#18152B]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </>
    );
  }

  const visible = isShown(section);
  return (
    <>
      <button
        type="button"
        {...dragHandleProps}
        aria-label={`Reorder ${section.title}`}
        title="Hold and drag, or press Space and use arrow keys"
        className="p-1 text-slate-600 cursor-grab active:cursor-grabbing touch-none hover:text-brand-primary rounded-md focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>
      <span
        className={`min-w-0 flex-1 flex items-center gap-2 font-bold text-[#18152B] ${
          visible ? "" : "opacity-40"
        }`}
      >
        <span className="shrink-0 text-[#18152B]">{renderIcon(section)}</span>
        <span className="truncate">{section.title}</span>
      </span>
    </>
  );
}

function SortablePill<T extends LayoutEditorSection>({
  row,
  section,
  renderIcon,
  isShown,
  onRemoveBreak,
}: {
  row: LayoutRow;
  section: T;
  renderIcon: (section: T) => ReactNode;
  isShown: (section: T) => boolean;
  onRemoveBreak: (sectionId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });
  const isBreak = row.kind === "break";
  return (
    <div
      ref={setNodeRef}
      data-testid={isBreak ? "page-break-row" : "section-order-row"}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-1 pl-1.5 pr-2.5 py-2 rounded-xl text-xs transition-shadow ${
        isBreak
          ? "border border-dashed border-slate-300 bg-white"
          : "bg-[#F3F2F7] hover:bg-[#ECEAF3]"
      } ${isDragging ? "opacity-35 ring-1 ring-brand-primary" : ""}`}
    >
      <PillContent
        row={row}
        section={section}
        renderIcon={renderIcon}
        isShown={isShown}
        onRemoveBreak={onRemoveBreak}
        dragHandleProps={{ ...attributes, ...listeners }}
      />
    </div>
  );
}

function DroppableColumnContainer({
  id,
  children,
  isEmpty,
}: {
  id: string;
  children: ReactNode;
  isEmpty: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      data-testid={`drop-${id}`}
      className={`space-y-1.5 min-h-[60px] rounded-xl transition ${
        isOver ? "bg-brand-selected-bg/70 ring-2 ring-brand-primary/40 p-1 -m-1" : ""
      }`}
    >
      {children}
      {isEmpty && (
        <div className="h-9 rounded-xl border border-dashed border-slate-300 bg-white/60 flex items-center justify-center text-[11px] text-slate-600">
          Drop here
        </div>
      )}
    </div>
  );
}

function MixEmptyDropSlot({
  id,
  label,
  fullWidth = false,
}: {
  id: string;
  label?: string;
  fullWidth?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      data-testid={`mix-slot-${id}`}
      className={`${fullWidth ? "col-span-2 h-6" : "h-9"} rounded-xl border border-dashed transition flex items-center justify-center text-[10px] font-medium ${
        isOver
          ? "border-brand-primary bg-brand-selected-bg text-brand-primary"
          : "border-slate-300/90 bg-white/70 text-transparent hover:border-slate-400"
      }`}
    >
      {isOver ? label || "Drop here" : ""}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main LayoutEditor component
// ---------------------------------------------------------------------------

export function LayoutEditor<T extends LayoutEditorSection>({
  layout,
  sections,
  renderIcon,
  isShown,
  onChangeColumns,
  onChangeHeaderPosition,
  onChangeLeftWidth,
  onChangeSections,
  onAddBreak,
  onRemoveBreak,
}: LayoutEditorProps<T>) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const byId = new Map(sections.map((section) => [section.id, section]));
  const allRows = sectionLayoutRows(sections);
  const rowById = new Map(allRows.map((row) => [row.id, row]));

  // Two-column split
  const leftSections = sections.filter((s) => resolveSectionColumn(s.column, "two") === "left");
  const rightSections = sections.filter((s) => resolveSectionColumn(s.column, "two") === "right");
  const leftRows = sectionLayoutRows(leftSections);
  const rightRows = sectionLayoutRows(rightSections);
  const leftIds = leftRows.map((r) => r.id);
  const rightIds = rightRows.map((r) => r.id);

  // Mix mode bands & leading header-side sections
  const mixHeaderSide: "left" | "right" | null =
    layout.columns === "mix" && layout.headerPosition === "left"
      ? "right"
      : layout.columns === "mix" && layout.headerPosition === "right"
        ? "left"
        : null;

  let headerSideCount = 0;
  if (mixHeaderSide) {
    for (const sec of sections) {
      if (resolveSectionColumn(sec.column, "mix") === mixHeaderSide) {
        headerSideCount += 1;
      } else {
        break;
      }
    }
  }
  const headerSideSections = sections.slice(0, headerSideCount);
  const bodyMixSections = sections.slice(headerSideCount);
  const mixBands = buildMixBands(bodyMixSections);

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    if (!over) return;
    const activeKey = String(active.id);
    const overKey = String(over.id);
    if (activeKey === overKey) return;

    if (layout.columns === "one") {
      const ids = allRows.map((r) => r.id);
      const from = ids.indexOf(activeKey);
      const to = ids.indexOf(overKey);
      if (from < 0 || to < 0) return;
      onChangeSections(applyLayoutRowOrder(sections, arrayMove(ids, from, to)));
      return;
    }

    if (layout.columns === "two") {
      const activeInLeft = leftIds.includes(activeKey);
      const sourceCol = activeInLeft ? "left" : "right";
      let targetCol: "left" | "right";
      if (overKey === "col:left") targetCol = "left";
      else if (overKey === "col:right") targetCol = "right";
      else targetCol = leftIds.includes(overKey) ? "left" : "right";

      if (sourceCol === targetCol) {
        const list = sourceCol === "left" ? leftIds : rightIds;
        const from = list.indexOf(activeKey);
        const to = overKey.startsWith("col:") ? list.length - 1 : list.indexOf(overKey);
        if (from < 0 || to < 0 || from === to) return;
        const moved = arrayMove(list, from, to);
        onChangeSections(
          applyTwoColumnOrder(
            sections,
            sourceCol === "left" ? moved : leftIds,
            sourceCol === "right" ? moved : rightIds,
          ),
        );
      } else {
        const nextLeft = leftIds.filter((id) => id !== activeKey);
        const nextRight = rightIds.filter((id) => id !== activeKey);
        const targetList = targetCol === "left" ? nextLeft : nextRight;
        const overIndex = overKey.startsWith("col:")
          ? targetList.length
          : targetList.indexOf(overKey);
        const insertAt = overIndex < 0 ? targetList.length : overIndex;
        targetList.splice(insertAt, 0, activeKey);
        onChangeSections(applyTwoColumnOrder(sections, nextLeft, nextRight));
      }
      return;
    }

    // Mix mode
    if (overKey.startsWith("mix:")) {
      const parts = overKey.split(":");
      const targetColumn = parts[1] as SectionColumn;
      const insertIndex = Number(parts[2]);
      if (
        (targetColumn === "left" || targetColumn === "right" || targetColumn === "full") &&
        Number.isFinite(insertIndex)
      ) {
        onChangeSections(moveItemToMixSlot(sections, activeKey, targetColumn, insertIndex));
      }
      return;
    }

    // Dropped onto another section/break pill in Mix mode: adopt its column and reorder
    const overRow = rowById.get(overKey);
    const overSec = overRow ? byId.get(overRow.sectionId) : undefined;
    if (!overSec) return;
    if (isPageBreakRowId(activeKey)) {
      const ids = allRows.map((r) => r.id);
      const from = ids.indexOf(activeKey);
      const to = ids.indexOf(overKey);
      if (from >= 0 && to >= 0) {
        onChangeSections(applyLayoutRowOrder(sections, arrayMove(ids, from, to)));
      }
      return;
    }
    const targetCol = resolveSectionColumn(overSec.column, "mix");
    const targetIdx = sections.findIndex((s) => s.id === overSec.id);
    if (targetIdx < 0) return;
    onChangeSections(moveItemToMixSlot(sections, activeKey, targetCol, targetIdx));
  };

  const activeRow = activeId ? rowById.get(activeId) : undefined;
  const activeSection = activeRow ? byId.get(activeRow.sectionId) : undefined;

  const showMultiColumnControls = layout.columns === "two" || layout.columns === "mix";
  const rightWidth = 100 - layout.leftWidth;

  return (
    <div className="space-y-5">
      {/* 1. Columns */}
      <div>
        <label className="block text-xs font-bold text-[#18152B] mb-2">Columns</label>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { id: "one", label: "One" },
              { id: "two", label: "Two" },
              { id: "mix", label: "Mix" },
            ] as const
          ).map((opt) => {
            const active = layout.columns === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeColumns(opt.id)}
                aria-pressed={active}
                data-testid={`columns-opt-${opt.id}`}
                className="flex flex-col items-center gap-1.5 group focus:outline-hidden"
              >
                <div
                  className={`w-full py-3 rounded-xl border-2 flex items-center justify-center transition ${
                    active
                      ? "border-brand-primary bg-brand-selected-bg"
                      : "border-slate-200 bg-white group-hover:border-slate-300"
                  }`}
                >
                  <ColumnsTileGraphic mode={opt.id} active={active} />
                </div>
                <span
                  className={`text-xs font-semibold ${
                    active ? "text-[#18152B]" : "text-slate-600"
                  }`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Header Position (Two & Mix) */}
      {showMultiColumnControls && (
        <div>
          <label className="block text-xs font-bold text-[#18152B] mb-2">Header Position</label>
          <div className="grid grid-cols-3 gap-2.5">
            {(["top", "left", "right"] as const).map((pos) => (
              <HeaderPositionTile
                key={pos}
                position={pos}
                active={layout.headerPosition === pos}
                onClick={() => onChangeHeaderPosition(pos)}
              />
            ))}
          </div>
        </div>
      )}

      {/* 3. Change Section Layout */}
      <div>
        <label className="block text-xs font-bold text-[#18152B] mb-2">Change Section Layout</label>

        <DndContext
          sensors={sensors}
          collisionDetection={
            ((args) => {
              const pointerHits = pointerWithin(args);
              return pointerHits.length > 0 ? pointerHits : closestCorners(args);
            }) as CollisionDetection
          }
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          {/* ONE COLUMN */}
          {layout.columns === "one" && (
            <div className="space-y-1.5">
              <PersonalDetailsLockedCard />
              <SortableContext
                items={allRows.map((r) => r.id)}
                strategy={verticalListSortingStrategy}
              >
                {allRows.map((row) => {
                  const sec = byId.get(row.sectionId);
                  if (!sec) return null;
                  return (
                    <SortablePill
                      key={row.id}
                      row={row}
                      section={sec}
                      renderIcon={renderIcon}
                      isShown={isShown}
                      onRemoveBreak={onRemoveBreak}
                    />
                  );
                })}
              </SortableContext>
            </div>
          )}

          {/* TWO COLUMNS */}
          {layout.columns === "two" && (
            <div className="space-y-2">
              {layout.headerPosition === "top" && <PersonalDetailsLockedCard />}
              <div className="grid grid-cols-2 gap-2 items-start">
                <DroppableColumnContainer id="col:left" isEmpty={leftRows.length === 0}>
                  {layout.headerPosition === "left" && <PersonalDetailsLockedCard compact />}
                  <SortableContext items={leftIds} strategy={verticalListSortingStrategy}>
                    {leftRows.map((row) => {
                      const sec = byId.get(row.sectionId);
                      if (!sec) return null;
                      return (
                        <SortablePill
                          key={row.id}
                          row={row}
                          section={sec}
                          renderIcon={renderIcon}
                          isShown={isShown}
                          onRemoveBreak={onRemoveBreak}
                        />
                      );
                    })}
                  </SortableContext>
                </DroppableColumnContainer>

                <DroppableColumnContainer id="col:right" isEmpty={rightRows.length === 0}>
                  {layout.headerPosition === "right" && <PersonalDetailsLockedCard compact />}
                  <SortableContext items={rightIds} strategy={verticalListSortingStrategy}>
                    {rightRows.map((row) => {
                      const sec = byId.get(row.sectionId);
                      if (!sec) return null;
                      return (
                        <SortablePill
                          key={row.id}
                          row={row}
                          section={sec}
                          renderIcon={renderIcon}
                          isShown={isShown}
                          onRemoveBreak={onRemoveBreak}
                        />
                      );
                    })}
                  </SortableContext>
                </DroppableColumnContainer>
              </div>
            </div>
          )}

          {/* MIX COLUMNS */}
          {layout.columns === "mix" && (
            <SortableContext
              items={allRows.map((r) => r.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {/* Header row in Mix mode */}
                {layout.headerPosition === "top" ? (
                  <PersonalDetailsLockedCard />
                ) : (
                  <div className="grid grid-cols-2 gap-2 items-stretch">
                    {layout.headerPosition === "left" ? (
                      <>
                        <PersonalDetailsLockedCard compact />
                        <div className="space-y-1.5 flex flex-col justify-between">
                          {sectionLayoutRows(headerSideSections).map((row) => {
                            const sec = byId.get(row.sectionId);
                            if (!sec) return null;
                            return (
                              <SortablePill
                                key={row.id}
                                row={row}
                                section={sec}
                                renderIcon={renderIcon}
                                isShown={isShown}
                                onRemoveBreak={onRemoveBreak}
                              />
                            );
                          })}
                          <MixEmptyDropSlot id={`mix:right:${headerSideCount}`} label="Right" />
                          {headerSideSections.length === 0 && (
                            <MixEmptyDropSlot id="mix:right:0:b" label="Right" />
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-1.5 flex flex-col justify-between">
                          {sectionLayoutRows(headerSideSections).map((row) => {
                            const sec = byId.get(row.sectionId);
                            if (!sec) return null;
                            return (
                              <SortablePill
                                key={row.id}
                                row={row}
                                section={sec}
                                renderIcon={renderIcon}
                                isShown={isShown}
                                onRemoveBreak={onRemoveBreak}
                              />
                            );
                          })}
                          <MixEmptyDropSlot id={`mix:left:${headerSideCount}`} label="Left" />
                          {headerSideSections.length === 0 && (
                            <MixEmptyDropSlot id="mix:left:0:b" label="Left" />
                          )}
                        </div>
                        <PersonalDetailsLockedCard compact />
                      </>
                    )}
                  </div>
                )}

                {/* Body Mix bands */}
                {(() => {
                  let cursor = headerSideCount;
                  return mixBands.map((band, bandIdx) => {
                    if (band.kind === "full") {
                      const secIndex = cursor;
                      cursor += 1;
                      const rows = sectionLayoutRows([band.section]);
                      return (
                        <div key={band.section.id} className="space-y-1.5">
                          {rows.map((row) => (
                            <SortablePill
                              key={row.id}
                              row={row}
                              section={band.section}
                              renderIcon={renderIcon}
                              isShown={isShown}
                              onRemoveBreak={onRemoveBreak}
                            />
                          ))}
                          {/* Dashed Left/Right drop pair underneath each full-width section */}
                          <div className="grid grid-cols-2 gap-2">
                            <MixEmptyDropSlot id={`mix:left:${secIndex + 1}`} label="Left" />
                            <MixEmptyDropSlot id={`mix:right:${secIndex + 1}`} label="Right" />
                          </div>
                        </div>
                      );
                    }

                    const bandStart = cursor;
                    const bandCount = band.left.length + band.right.length;
                    cursor += bandCount;
                    const leftBandRows = sectionLayoutRows(band.left);
                    const rightBandRows = sectionLayoutRows(band.right);
                    return (
                      <div key={`pair-${bandIdx}-${bandStart}`} className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-2 items-start">
                          <div className="space-y-1.5">
                            {leftBandRows.map((row) => {
                              const sec = byId.get(row.sectionId);
                              if (!sec) return null;
                              return (
                                <SortablePill
                                  key={row.id}
                                  row={row}
                                  section={sec}
                                  renderIcon={renderIcon}
                                  isShown={isShown}
                                  onRemoveBreak={onRemoveBreak}
                                />
                              );
                            })}
                            {band.left.length === 0 && (
                              <MixEmptyDropSlot id={`mix:left:${bandStart}`} label="Left" />
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {rightBandRows.map((row) => {
                              const sec = byId.get(row.sectionId);
                              if (!sec) return null;
                              return (
                                <SortablePill
                                  key={row.id}
                                  row={row}
                                  section={sec}
                                  renderIcon={renderIcon}
                                  isShown={isShown}
                                  onRemoveBreak={onRemoveBreak}
                                />
                              );
                            })}
                            {band.right.length === 0 && (
                              <MixEmptyDropSlot
                                id={`mix:right:${bandStart + band.left.length}`}
                                label="Right"
                              />
                            )}
                          </div>
                        </div>
                        {/* Subtle full-width drop target to expand any dragged item back to full width */}
                        <MixEmptyDropSlot
                          id={`mix:full:${cursor}`}
                          label="Drop for full width"
                          fullWidth
                        />
                      </div>
                    );
                  });
                })()}
              </div>
            </SortableContext>
          )}

          {typeof document !== "undefined"
            ? createPortal(
                <DragOverlay zIndex={1000}>
                  {activeRow && activeSection ? (
                    <div className="flex items-center gap-1 pl-1.5 pr-2.5 py-2 rounded-xl text-xs bg-white shadow-lg ring-2 ring-brand-primary cursor-grabbing">
                      <PillContent
                        row={activeRow}
                        section={activeSection}
                        renderIcon={renderIcon}
                        isShown={isShown}
                        onRemoveBreak={onRemoveBreak}
                      />
                    </div>
                  ) : null}
                </DragOverlay>,
                document.body,
              )
            : null}
        </DndContext>

        <button
          type="button"
          onClick={onAddBreak}
          className="w-full mt-2.5 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-brand-primary hover:text-brand-primary flex items-center justify-center gap-1.5 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add page break
        </button>
      </div>

      {/* 4. Column Width (Two & Mix) */}
      {showMultiColumnControls && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-[#18152B]">Column Width</label>
            <button
              type="button"
              onClick={() => onChangeLeftWidth(DEFAULT_LEFT_WIDTH)}
              disabled={layout.leftWidth === DEFAULT_LEFT_WIDTH}
              data-testid="reset-column-width"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-primary disabled:opacity-40 disabled:hover:text-slate-600 transition"
              title="Reset columns to 50% / 50%"
            >
              <RotateCcw className="w-3 h-3" />
              Reset 50%
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div
                className="text-[11px] font-semibold text-slate-600 mb-1"
                data-testid="left-width-label"
              >
                Left {layout.leftWidth}%
              </div>
              <button
                type="button"
                onClick={() => onChangeLeftWidth(Math.min(MAX_LEFT_WIDTH, layout.leftWidth + 1))}
                disabled={layout.leftWidth >= MAX_LEFT_WIDTH}
                aria-label="Increase left column width by 1%"
                data-testid="inc-left-width"
                className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 disabled:hover:border-slate-300 disabled:hover:bg-white text-[#18152B] flex items-center justify-center transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div>
              <div
                className="text-[11px] font-semibold text-slate-600 mb-1"
                data-testid="right-width-label"
              >
                Right {rightWidth}%
              </div>
              <button
                type="button"
                onClick={() => onChangeLeftWidth(Math.max(MIN_LEFT_WIDTH, layout.leftWidth - 1))}
                disabled={layout.leftWidth <= MIN_LEFT_WIDTH}
                aria-label="Increase right column width by 1%"
                data-testid="inc-right-width"
                className="w-full py-2 rounded-xl border border-slate-300 bg-white hover:border-brand-primary hover:bg-brand-selected-bg/50 disabled:opacity-40 disabled:hover:border-slate-300 disabled:hover:bg-white text-[#18152B] flex items-center justify-center transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
