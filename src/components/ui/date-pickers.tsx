import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AppSelect } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseYMD(value: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return undefined;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return undefined;
  return dt;
}

function formatYMD(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatDisplayDate(value: string): string {
  const dt = parseYMD(value);
  if (!dt) return "";
  return `${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

function parseYM(value: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

function formatDisplayMonth(value: string): string {
  const parsed = parseYM(value);
  if (!parsed) return "";
  return `${MONTHS_SHORT[parsed.month - 1]} ${parsed.year}`;
}

function parseDateTimeLocal(value: string): { date: Date; hour24: number; minute: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const hour24 = Number(m[4]);
  const minute = Number(m[5]);
  const date = new Date(y, mo, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) return null;
  return { date, hour24, minute };
}

function formatDisplayDateTime(value: string): string {
  const parsed = parseDateTimeLocal(value);
  if (!parsed) return "";
  const ampm = parsed.hour24 >= 12 ? "PM" : "AM";
  const h12 = parsed.hour24 % 12 || 12;
  return `${MONTHS_SHORT[parsed.date.getMonth()]} ${parsed.date.getDate()}, ${parsed.date.getFullYear()} · ${h12}:${pad2(parsed.minute)} ${ampm}`;
}

export function MonthPicker({
  value,
  onChange,
  placeholder = "Select month",
  disabled = false,
  id,
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseYM(value), [value]);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const [viewYear, setViewYear] = useState<number>(parsed?.year ?? currentYear);

  const handleOpenChange = (nextOpen: boolean) => {
    if (disabled) return;
    if (nextOpen) {
      setViewYear(parsed?.year ?? currentYear);
    }
    setOpen(nextOpen);
  };

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear + 8; y >= 1970; y--) list.push(y);
    return list;
  }, [currentYear]);

  const display = formatDisplayMonth(value);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <div className={cn("relative flex items-center w-full", className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel || placeholder}
            className={cn(
              "w-full h-9 px-3 rounded-[10px] bg-white border border-slate-200 text-xs flex items-center gap-2 text-left transition-colors focus:outline-hidden focus-visible:border-brand-primary focus-visible:ring-[3px] focus-visible:ring-brand-primary/15",
              display ? "text-[#18152B] font-semibold pr-7" : "text-slate-600 font-normal",
              disabled
                ? "opacity-45 cursor-not-allowed"
                : "hover:border-[var(--text-muted)]/60 cursor-pointer",
            )}
          >
            <CalendarIcon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span className="truncate">{display || placeholder}</span>
          </button>
        </PopoverTrigger>
        {display && !disabled && (
          <button
            type="button"
            aria-label="Clear month"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="absolute right-2 p-0.5 rounded-[6px] text-slate-600 hover:text-[#18152B] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      <PopoverContent
        align="start"
        className="z-[70] w-64 rounded-[14px] border border-[#ECE7E4] bg-white text-[#18152B] p-3.5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-1.5 mb-3">
          <button
            type="button"
            aria-label="Previous year"
            onClick={() => setViewYear((y) => y - 1)}
            className="h-8 w-8 rounded-[9px] border border-[#ECE7E4] hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <AppSelect
            ariaLabel="Select year"
            value={String(viewYear)}
            onValueChange={(next) => setViewYear(Number(next))}
            className="h-8 w-auto min-w-[92px] rounded-[9px] bg-[#F3F2F7] py-0 pl-2.5 pr-3 text-sm font-semibold tabular-nums"
            itemClassName="text-xs tabular-nums"
            iconClassName="h-3.5 w-3.5"
            options={years.map((y) => ({ value: String(y), label: String(y) }))}
          />
          <button
            type="button"
            aria-label="Next year"
            onClick={() => setViewYear((y) => y + 1)}
            className="h-8 w-8 rounded-[9px] border border-[#ECE7E4] hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {MONTHS_SHORT.map((label, idx) => {
            const monthNum = idx + 1;
            const isSelected = parsed?.year === viewYear && parsed?.month === monthNum;
            const isCurrent = currentYear === viewYear && currentMonth === monthNum;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  onChange(`${viewYear}-${pad2(monthNum)}`);
                  setOpen(false);
                }}
                className={cn(
                  "h-9 rounded-[9px] text-xs font-semibold transition-colors cursor-pointer",
                  isSelected
                    ? "bg-brand-primary text-white shadow-xs"
                    : isCurrent
                      ? "bg-brand-selected-bg text-brand-primary ring-1 ring-brand-primary/30"
                      : "text-[#18152B] hover:bg-slate-100",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 pt-2.5 border-t border-[#ECE7E4] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(`${currentYear}-${pad2(currentMonth)}`);
              setOpen(false);
            }}
            className="text-[11px] font-semibold text-brand-primary hover:underline cursor-pointer"
          >
            This month
          </button>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Select date",
  disabled = false,
  compact = false,
  id,
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  id?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => parseYMD(value), [value]);
  const display = formatDisplayDate(value);

  return (
    <Popover open={open} onOpenChange={(next) => !disabled && setOpen(next)}>
      <div className={cn("relative flex items-center", compact ? "w-auto" : "w-full", className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel || placeholder}
            className={cn(
              "flex items-center gap-1.5 border border-slate-200 bg-white text-left transition-colors focus:outline-hidden focus-visible:border-brand-primary focus-visible:ring-[3px] focus-visible:ring-brand-primary/15",
              compact
                ? "h-8 px-2.5 rounded-[9px] text-xs min-w-[126px]"
                : "w-full h-9 px-3 rounded-[10px] text-xs",
              display
                ? cn("text-[#18152B] font-semibold", compact ? "pr-6" : "pr-7")
                : "text-slate-600 font-normal",
              disabled
                ? "opacity-45 cursor-not-allowed"
                : "hover:border-[var(--text-muted)]/60 cursor-pointer",
            )}
          >
            <CalendarIcon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span className="truncate">{display || placeholder}</span>
          </button>
        </PopoverTrigger>
        {display && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="absolute right-1.5 p-0.5 rounded-[6px] text-slate-600 hover:text-[#18152B] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      <PopoverContent
        align="start"
        className="z-[70] w-auto rounded-[14px] border border-[#ECE7E4] bg-white text-[#18152B] p-2 shadow-xl"
      >
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? new Date()}
          captionLayout="dropdown"
          startMonth={new Date(2000, 0)}
          endMonth={new Date(new Date().getFullYear() + 5, 11)}
          onSelect={(date) => {
            if (date) {
              onChange(formatYMD(date));
              setOpen(false);
            }
          }}
          className="rounded-xl p-1.5"
        />
        <div className="px-2.5 pt-2 pb-1.5 border-t border-[#ECE7E4] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(formatYMD(new Date()));
              setOpen(false);
            }}
            className="text-[11px] font-semibold text-brand-primary hover:underline cursor-pointer"
          >
            Today
          </button>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = "Select date & time",
  disabled = false,
  id,
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseDateTimeLocal(value), [value]);
  const display = formatDisplayDateTime(value);

  const hour24 = parsed?.hour24 ?? 10;
  const minute = parsed?.minute ?? 0;
  const isPM = hour24 >= 12;
  const hour12 = hour24 % 12 || 12;

  const commit = (date: Date, nextHour24: number, nextMinute: number) => {
    onChange(`${formatYMD(date)}T${pad2(nextHour24)}:${pad2(nextMinute)}`);
  };

  const handleTimeChange = (nextHour12: number, nextMinute: number, nextIsPM: boolean) => {
    const baseDate = parsed?.date ?? new Date();
    const h24 = (nextHour12 % 12) + (nextIsPM ? 12 : 0);
    commit(baseDate, h24, nextMinute);
  };

  return (
    <Popover open={open} onOpenChange={(next) => !disabled && setOpen(next)}>
      <div className={cn("relative flex items-center w-full", className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel || placeholder}
            className={cn(
              "w-full h-9 px-3 rounded-[10px] bg-white border border-slate-200 text-xs flex items-center gap-2 text-left transition-colors focus:outline-hidden focus-visible:border-brand-primary focus-visible:ring-[3px] focus-visible:ring-brand-primary/15",
              display ? "text-[#18152B] font-semibold pr-7" : "text-slate-600 font-normal",
              disabled
                ? "opacity-45 cursor-not-allowed"
                : "hover:border-[var(--text-muted)]/60 cursor-pointer",
            )}
          >
            <CalendarIcon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span className="truncate">{display || placeholder}</span>
          </button>
        </PopoverTrigger>
        {display && !disabled && (
          <button
            type="button"
            aria-label="Clear date and time"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            className="absolute right-2 p-0.5 rounded-[6px] text-slate-600 hover:text-[#18152B] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      <PopoverContent
        align="start"
        className="z-[70] w-auto rounded-[14px] border border-[#ECE7E4] bg-white text-[#18152B] p-2.5 shadow-xl"
      >
        <Calendar
          mode="single"
          selected={parsed?.date}
          defaultMonth={parsed?.date ?? new Date()}
          captionLayout="dropdown"
          startMonth={new Date(2020, 0)}
          endMonth={new Date(new Date().getFullYear() + 5, 11)}
          onSelect={(date) => {
            if (date) commit(date, hour24, minute);
          }}
          className="rounded-xl p-1"
        />

        <div className="mt-2 pt-2.5 px-1.5 border-t border-[#ECE7E4] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Clock className="w-3.5 h-3.5 text-slate-600" />
            <span>Time</span>
          </div>
          <div className="flex items-center gap-1">
            <AppSelect
              ariaLabel="Hour"
              value={String(hour12)}
              onValueChange={(next) => handleTimeChange(Number(next), minute, isPM)}
              className="h-8 w-auto min-w-[60px] rounded-[8px] bg-[#F3F2F7] py-0 pl-2 pr-2.5 gap-1 text-xs font-semibold tabular-nums"
              contentClassName="min-w-[68px]"
              itemClassName="text-xs tabular-nums"
              iconClassName="h-3.5 w-3.5"
              options={[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => ({
                value: String(h),
                label: pad2(h),
              }))}
            />
            <span className="text-xs font-bold text-slate-600">:</span>
            <AppSelect
              ariaLabel="Minute"
              value={String(minute)}
              onValueChange={(next) => handleTimeChange(hour12, Number(next), isPM)}
              className="h-8 w-auto min-w-[60px] rounded-[8px] bg-[#F3F2F7] py-0 pl-2 pr-2.5 gap-1 text-xs font-semibold tabular-nums"
              contentClassName="min-w-[68px]"
              itemClassName="text-xs tabular-nums"
              iconClassName="h-3.5 w-3.5"
              options={[
                ...[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => ({
                  value: String(m),
                  label: pad2(m),
                })),
                ...(minute % 5 !== 0 ? [{ value: String(minute), label: pad2(minute) }] : []),
              ]}
            />
            <div className="inline-flex rounded-[8px] border border-[#ECE7E4] bg-[#F3F2F7] p-0.5">
              {(["AM", "PM"] as const).map((period) => {
                const active = (period === "PM") === isPM;
                return (
                  <button
                    key={period}
                    type="button"
                    onClick={() => handleTimeChange(hour12, minute, period === "PM")}
                    className={cn(
                      "px-2 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer",
                      active
                        ? "bg-brand-primary text-white shadow-2xs"
                        : "text-slate-600 hover:text-[#18152B]",
                    )}
                  >
                    {period}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-2.5 pt-2 px-1.5 border-t border-[#ECE7E4] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              const roundedMin = Math.round(now.getMinutes() / 5) * 5;
              commit(now, now.getHours(), roundedMin >= 60 ? 55 : roundedMin);
            }}
            className="text-[11px] font-semibold text-brand-primary hover:underline cursor-pointer"
          >
            Now
          </button>
          <div className="flex items-center gap-3">
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-2.5 py-1 rounded-[8px] bg-[#18152B] text-white text-[11px] font-semibold hover:bg-[#272245] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
