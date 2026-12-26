import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useIsDesktopLayout } from "@/hooks/use-media-query";

export interface PillSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** Unit shown beside the editable numeric field (e.g. "pt", "px", "mm", or "" for unitless). */
  unit?: string;
  /** Prefix positive values with "+" (for relative offset sliders like "+1.5pt"). */
  showPlusPrefix?: boolean;
  /** Fixed decimal precision for display (auto-inferred from step if omitted). */
  precision?: number;
  /** Human-readable unit label for screen readers (defaults to unit). */
  ariaUnit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

const TICK_COUNT = 11;
const THUMB_WIDTH_PX = 28;
const TRACK_PADDING_PX = 5;

export function inferPrecision(step: number): number {
  const s = String(step);
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

export function clampAndSnap(raw: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(raw)) return min;
  const clamped = Math.min(max, Math.max(min, raw));
  const snapped = min + Math.round((clamped - min) / step) * step;
  const bounded = Math.min(max, Math.max(min, snapped));
  const prec = inferPrecision(step);
  return Number(bounded.toFixed(prec));
}

export function formatSliderNumber(
  value: number,
  {
    showPlusPrefix = false,
    precision,
    step = 1,
  }: {
    showPlusPrefix?: boolean | undefined;
    precision?: number | undefined;
    step?: number | undefined;
  } = {},
): string {
  const prec = precision ?? inferPrecision(step);
  const rounded = Number(value.toFixed(prec));
  const base =
    prec > 0
      ? precision !== undefined
        ? rounded.toFixed(prec)
        : String(rounded)
      : String(rounded);
  if (showPlusPrefix && rounded > 0) return `+${base}`;
  if (showPlusPrefix && rounded === 0) return `+0`;
  return base;
}

export function PillSlider({
  label,
  value,
  min,
  max,
  step,
  defaultValue,
  unit = "",
  showPlusPrefix = false,
  precision,
  ariaUnit,
  onChange,
  disabled = false,
}: PillSliderProps) {
  const inputId = useId();
  const labelId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktopLayout();
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const safeValue = clampAndSnap(value, min, max, step);
  const safeDefault = clampAndSnap(defaultValue, min, max, step);
  const isModified = Math.abs(safeValue - safeDefault) > 1e-6;
  const ratio = max > min ? Math.min(1, Math.max(0, (safeValue - min) / (max - min))) : 0;

  const formattedNum = formatSliderNumber(safeValue, { showPlusPrefix, precision, step });
  const defaultFormatted = `${formatSliderNumber(safeDefault, { showPlusPrefix, precision, step })}${unit}`;
  const valueText = `${formattedNum}${ariaUnit ? ` ${ariaUnit}` : unit ? ` ${unit}` : ""}`.trim();

  useEffect(() => {
    if (!editing) {
      setDraft(formattedNum);
    }
  }, [formattedNum, editing]);

  const valueFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return safeValue;
      const rect = track.getBoundingClientRect();
      const usableWidth = Math.max(1, rect.width - TRACK_PADDING_PX * 2 - THUMB_WIDTH_PX);
      const startX = rect.left + TRACK_PADDING_PX + THUMB_WIDTH_PX / 2;
      const pct = Math.min(1, Math.max(0, (clientX - startX) / usableWidth));
      return clampAndSnap(min + pct * (max - min), min, max, step);
    },
    [min, max, step, safeValue],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0 || e.pointerType === "touch" || !isDesktop) return;
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);
    target.focus({ preventScroll: true });
    setDragging(true);
    const next = valueFromClientX(e.clientX);
    if (next !== safeValue) onChange(next);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled || e.pointerType === "touch" || !isDesktop) return;
    const next = valueFromClientX(e.clientX);
    if (next !== safeValue) onChange(next);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore if capture was already released
    }
  };

  const handleTrackKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      next = clampAndSnap(safeValue + step, min, max, step);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      next = clampAndSnap(safeValue - step, min, max, step);
    } else if (e.key === "PageUp") {
      next = clampAndSnap(safeValue + step * 5, min, max, step);
    } else if (e.key === "PageDown") {
      next = clampAndSnap(safeValue - step * 5, min, max, step);
    } else if (e.key === "Home") {
      next = min;
    } else if (e.key === "End") {
      next = max;
    }
    if (next !== null) {
      e.preventDefault();
      if (next !== safeValue) onChange(next);
    }
  };

  const commitDraft = () => {
    setEditing(false);
    const cleaned = draft.trim().replace(/^\+/, "");
    if (cleaned === "") {
      setDraft(formattedNum);
      return;
    }
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) {
      setDraft(formattedNum);
      return;
    }
    const next = clampAndSnap(parsed, min, max, step);
    onChange(next);
    setDraft(formatSliderNumber(next, { showPlusPrefix, precision, step }));
  };

  const dec = () => {
    if (disabled) return;
    const next = clampAndSnap(safeValue - step, min, max, step);
    if (next !== safeValue) onChange(next);
  };

  const inc = () => {
    if (disabled) return;
    const next = clampAndSnap(safeValue + step, min, max, step);
    if (next !== safeValue) onChange(next);
  };

  const thumbLeft = `calc(${TRACK_PADDING_PX}px + ${ratio} * (100% - ${TRACK_PADDING_PX * 2 + THUMB_WIDTH_PX}px))`;

  const thumbShadow = dragging
    ? "0 0 0 9px rgba(var(--brand-primary-rgb), 0.22), 0 2px 6px rgba(var(--brand-primary-rgb), 0.35)"
    : focused
      ? "0 0 0 2px #ffffff, 0 0 0 4px var(--brand-primary), 0 1px 3px rgba(var(--brand-primary-rgb), 0.3)"
      : hovered
        ? "0 0 0 5px rgba(var(--brand-primary-rgb), 0.14), 0 1px 4px rgba(var(--brand-primary-rgb), 0.35)"
        : "0 1px 3px rgba(var(--brand-primary-rgb), 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.22)";

  return (
    <div className={`space-y-1.5 ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
      <div className="flex items-center justify-between gap-2 min-h-[24px]">
        <label
          id={labelId}
          htmlFor={inputId}
          className="text-xs font-bold text-[#18152B] select-none truncate"
        >
          {label}
        </label>

        <div className="flex items-center gap-1 shrink-0">
          {isModified && (
            <button
              type="button"
              onClick={() => onChange(safeDefault)}
              aria-label={`Reset ${label} to default (${defaultFormatted})`}
              title={`Reset to default (${defaultFormatted})`}
              className="w-9 h-9 lg:w-6 lg:h-6 rounded-[7px] inline-flex items-center justify-center text-slate-600 hover:text-brand-primary hover:bg-brand-selected-bg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <RotateCcw className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
            </button>
          )}

          <div className="inline-flex items-center rounded-[7px] border border-transparent hover:border-slate-300 focus-within:border-brand-primary focus-within:ring-2 focus-within:ring-brand-primary/15 bg-transparent focus-within:bg-white px-1.5 h-9 lg:h-6 transition-colors">
            <input
              id={inputId}
              type="text"
              inputMode="decimal"
              aria-label={`${label} value${unit ? ` (${unit})` : ""}`}
              value={editing ? draft : formattedNum}
              onFocus={(e) => {
                setEditing(true);
                setDraft(formattedNum);
                e.currentTarget.select();
              }}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitDraft();
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setEditing(false);
                  setDraft(formattedNum);
                  e.currentTarget.blur();
                }
              }}
              style={{ width: `${Math.max(3, (editing ? draft : formattedNum).length) + 0.6}ch` }}
              className="bg-transparent text-right text-xs font-semibold text-[#18152B] tabular-nums focus:outline-none"
            />
            {unit && (
              <span className="text-[11px] font-medium text-slate-600 ml-0.5 select-none">
                {unit}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={dec}
          disabled={disabled || safeValue <= min}
          aria-label={`Decrease ${label}`}
          className="touch-target w-11 h-11 lg:w-7 lg:h-7 rounded-[10px] lg:rounded-[8px] inline-flex items-center justify-center text-slate-600 lg:text-slate-600 bg-slate-50 lg:bg-transparent hover:text-[#18152B] hover:bg-slate-100 active:scale-95 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <Minus className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
        </button>

        <div
          ref={trackRef}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={labelId}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={safeValue}
          aria-valuetext={valueText}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={handleTrackKeyDown}
          className="relative flex-1 h-11 lg:h-[34px] rounded-[10px] bg-[#F3F2F7] border border-[#E7E5F0] select-none touch-pan-y lg:touch-none cursor-default lg:cursor-pointer focus:outline-none"
        >
          {/* Fixed 11 evenly-spaced decorative ticks behind thumb */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-[14px] right-[14px] flex items-center justify-between"
          >
            {Array.from({ length: TICK_COUNT }).map((_, i) => (
              <span key={i} className="w-[1.5px] h-2.5 rounded-full bg-[#18152B]/15" />
            ))}
          </div>

          {/* Fixed-size indigo pill thumb */}
          <span
            aria-hidden="true"
            style={{
              left: thumbLeft,
              width: `${THUMB_WIDTH_PX}px`,
              boxShadow: thumbShadow,
              transition: dragging
                ? "box-shadow 120ms ease-out"
                : "left 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 120ms ease-out",
            }}
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-6 rounded-[7px] bg-brand-primary motion-reduce:transition-none"
          />
        </div>

        <button
          type="button"
          onClick={inc}
          disabled={disabled || safeValue >= max}
          aria-label={`Increase ${label}`}
          className="touch-target w-11 h-11 lg:w-7 lg:h-7 rounded-[10px] lg:rounded-[8px] inline-flex items-center justify-center text-slate-600 lg:text-slate-600 bg-slate-50 lg:bg-transparent hover:text-[#18152B] hover:bg-slate-100 active:scale-95 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <Plus className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
        </button>
      </div>
    </div>
  );
}
