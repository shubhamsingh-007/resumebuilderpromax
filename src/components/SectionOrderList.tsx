import type { ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, SeparatorHorizontal, X } from "lucide-react";

import { sectionLayoutRows, type LayoutRow, type LayoutSection } from "@/lib/resume-content";

interface OrderSection extends LayoutSection {
  title: string;
}

interface SectionOrderListProps<T extends OrderSection> {
  sections: T[];
  showColumn: boolean;
  renderIcon: (section: T) => ReactNode;
  isShown: (section: T) => boolean;
  onReorder: (orderedIds: string[]) => void;
  onToggleColumn: (sectionId: string) => void;
  onAddBreak: () => void;
  onRemoveBreak: (sectionId: string) => void;
}

function Row({ row, label, children }: { row: LayoutRow; label: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });
  const isBreak = row.kind === "break";
  return (
    <div
      ref={setNodeRef}
      data-testid={isBreak ? "page-break-row" : "section-order-row"}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-xl text-xs ${
        isBreak ? "border border-dashed border-brand-primary/50 bg-brand-selected-bg/60" : "bg-[#F3F2F7]"
      } ${isDragging ? "relative z-10 shadow-lg ring-1 ring-brand-primary" : ""}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${label}`}
        title="Hold and drag, or press Space and use the arrow keys"
        className="p-1.5 text-slate-600 cursor-grab active:cursor-grabbing touch-none hover:text-brand-primary rounded-lg focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <div className="min-w-0 flex items-center justify-between gap-2">{children}</div>
    </div>
  );
}

export function SectionOrderList<T extends OrderSection>({
  sections,
  showColumn,
  renderIcon,
  isShown,
  onReorder,
  onToggleColumn,
  onAddBreak,
  onRemoveBreak,
}: SectionOrderListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const rows = sectionLayoutRows(sections);
  const ids = rows.map((row) => row.id);
  const byId = new Map(sections.map((section) => [section.id, section]));

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(ids, from, to));
  };

  return (
    <div className="space-y-1.5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {rows.map((row) => {
            const section = byId.get(row.sectionId);
            if (!section) return null;
            if (row.kind === "break") {
              return (
                <Row key={row.id} row={row} label="page break">
                  <span className="min-w-0 flex items-center gap-2 font-semibold text-brand-primary">
                    <SeparatorHorizontal className="w-4 h-4 shrink-0" />
                    <span className="truncate">Page break</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveBreak(row.sectionId)}
                    aria-label={`Remove page break under ${section.title}`}
                    title="Remove page break"
                    className="p-1 shrink-0 rounded-lg text-slate-600 hover:bg-white hover:text-[#18152B]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </Row>
              );
            }
            return (
              <Row key={row.id} row={row} label={section.title}>
                <span
                  className={`min-w-0 flex items-center gap-2 font-semibold text-[#18152B] ${
                    isShown(section) ? "" : "opacity-45"
                  }`}
                >
                  <span className="shrink-0">{renderIcon(section)}</span>
                  <span className="truncate">{section.title}</span>
                </span>
                {showColumn && (
                  <button
                    type="button"
                    onClick={() => onToggleColumn(section.id)}
                    aria-label={`${section.title} column: ${section.column === "sidebar" ? "side" : "main"}`}
                    className={`px-2 py-0.5 shrink-0 rounded text-[10px] font-bold uppercase ${
                      section.column === "sidebar"
                        ? "bg-brand-primary text-white"
                        : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    {section.column === "sidebar" ? "Side" : "Main"}
                  </button>
                )}
              </Row>
            );
          })}
        </SortableContext>
      </DndContext>
      <button
        type="button"
        onClick={onAddBreak}
        className="w-full mt-1 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-brand-primary hover:text-brand-primary flex items-center justify-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5" />
        Add page break
      </button>
      <p className="text-[11px] text-slate-600 leading-snug">
        {showColumn
          ? "Drag a page break under a section: the next section in the same column (Main or Side) starts on a new page."
          : "Drag a page break under a section: everything after it starts on a new page."}
      </p>
    </div>
  );
}
