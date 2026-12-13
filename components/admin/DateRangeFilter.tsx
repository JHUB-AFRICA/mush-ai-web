"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

export type DateRangeValue =
  | { mode: "all" }
  | { mode: "today" }
  | { mode: "week" }
  | { mode: "month" }
  | { mode: "custom"; from: string; to: string }; // YYYY-MM-DD in local/EAT calendar

const PRESETS: Array<{ mode: "all" | "today" | "week" | "month"; label: string }> = [
  { mode: "all", label: "All dates" },
  { mode: "today", label: "Today" },
  { mode: "week", label: "Past 7 days" },
  { mode: "month", label: "Past 30 days" },
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function parseDateKey(key: string): { year: number; month: number; day: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function formatShortDate(key: string): string {
  const { year, month, day } = parseDateKey(key);
  const date = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function todayEatKey(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Africa/Nairobi",
  }).format(new Date());
  return parts; // YYYY-MM-DD
}

/**
 * Returns the YYYY-MM-DD date string in East Africa Time (Africa/Nairobi)
 * for an ISO timestamp, for accurate inclusive range filtering.
 */
export function isoToEatDateKey(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Africa/Nairobi",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );

  const initialToday = useMemo(() => todayEatKey(), []);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const parsed = parseDateKey(initialToday);
    return { year: parsed.year, month: parsed.month };
  });

  // Draft custom selection inside popover
  const [draftFrom, setDraftFrom] = useState<string | null>(
    value.mode === "custom" ? value.from : null,
  );
  const [draftTo, setDraftTo] = useState<string | null>(
    value.mode === "custom" ? value.to : null,
  );
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  function openPopover() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = Math.min(460, window.innerWidth - 24);
    const left = Math.min(
      Math.max(12, rect.right - popoverWidth),
      window.innerWidth - popoverWidth - 12,
    );
    const estimatedHeight = 360;
    const openUp =
      window.innerHeight - rect.bottom < estimatedHeight &&
      rect.top > estimatedHeight;
    setCoords({
      top: openUp ? rect.top - estimatedHeight - 6 : rect.bottom + 6,
      left,
      width: popoverWidth,
    });
    if (value.mode === "custom") {
      setDraftFrom(value.from);
      setDraftTo(value.to);
      const parsed = parseDateKey(value.from);
      setViewMonth({ year: parsed.year, month: parsed.month });
    } else {
      setDraftFrom(null);
      setDraftTo(null);
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    const handleViewportChange = () => setOpen(false);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open]);

  function handleDayClick(dayKey: string) {
    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(dayKey);
      setDraftTo(null);
      return;
    }
    if (dayKey < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(dayKey);
    } else {
      setDraftTo(dayKey);
    }
  }

  function applyCustomRange() {
    if (!draftFrom) return;
    const endKey = draftTo ?? draftFrom;
    onChange({ mode: "custom", from: draftFrom, to: endKey });
    setOpen(false);
  }

  function shiftMonth(delta: number) {
    setViewMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(
      Date.UTC(viewMonth.year, viewMonth.month, 1),
    ).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(viewMonth.year, viewMonth.month + 1, 0),
    ).getUTCDate();

    const cells: Array<{ key: string; day: number } | null> = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        key: toDateKey(viewMonth.year, viewMonth.month, d),
        day: d,
      });
    }
    return cells;
  }, [viewMonth.year, viewMonth.month]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat("en-KE", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(viewMonth.year, viewMonth.month, 1)));
  }, [viewMonth.year, viewMonth.month]);

  const triggerLabel = useMemo(() => {
    if (value.mode === "custom") {
      if (value.from === value.to) return formatShortDate(value.from);
      return `${formatShortDate(value.from)} – ${formatShortDate(value.to)}`;
    }
    return PRESETS.find((p) => p.mode === value.mode)?.label ?? "All dates";
  }, [value]);

  // Preview range while hovering second endpoint
  const previewStart =
    draftFrom && !draftTo && hoveredKey && hoveredKey < draftFrom
      ? hoveredKey
      : draftFrom;
  const previewEnd =
    draftFrom && !draftTo && hoveredKey
      ? hoveredKey >= draftFrom
        ? hoveredKey
        : draftFrom
      : draftTo ?? draftFrom;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => (open ? setOpen(false) : openPopover())}
        className={`flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-surface-container-lowest px-3 text-body-sm text-on-surface transition-all ${
          open
            ? "border-primary ring-1 ring-primary"
            : "border-outline-variant hover:border-primary/50"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar size={15} className="shrink-0 text-outline" />
          <span className="truncate font-medium">{triggerLabel}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {value.mode !== "all" ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date filter"
              onClick={(event) => {
                event.stopPropagation();
                onChange({ mode: "all" });
                setDraftFrom(null);
                setDraftTo(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onChange({ mode: "all" });
                }
              }}
              className="grid size-5 place-items-center rounded-md text-outline transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <X size={13} />
            </span>
          ) : null}
          <ChevronDown
            size={16}
            className={`text-outline transition-transform duration-150 ${
              open ? "rotate-180 text-primary" : ""
            }`}
          />
        </span>
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Select order date range"
              style={{ top: coords.top, left: coords.left, width: coords.width }}
              className="fixed z-[110] overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-[0_16px_44px_rgba(5,45,22,0.16)]"
            >
              <div className="grid sm:grid-cols-[140px_1fr]">
                {/* Quick Presets */}
                <div className="border-b border-outline-variant/40 bg-surface-container-low/45 p-2.5 sm:border-b-0 sm:border-r">
                  <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-outline">
                    Quick ranges
                  </p>
                  <div className="flex flex-wrap gap-1 sm:flex-col">
                    {PRESETS.map((preset) => {
                      const active = value.mode === preset.mode && !draftFrom;
                      return (
                        <button
                          key={preset.mode}
                          type="button"
                          onClick={() => {
                            onChange({ mode: preset.mode });
                            setDraftFrom(null);
                            setDraftTo(null);
                            setOpen(false);
                          }}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                            active
                              ? "bg-primary-fixed text-on-primary-fixed"
                              : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                          }`}
                        >
                          <span>{preset.label}</span>
                          {active ? <Check size={13} className="text-primary" /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Calendar Range Grid */}
                <div className="p-3.5">
                  <div className="mb-3 flex items-center justify-between">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() => shiftMonth(-1)}
                      className="grid size-7 cursor-pointer place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <p className="font-headline text-sm font-bold text-on-surface">
                      {monthLabel}
                    </p>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() => shiftMonth(1)}
                      className="grid size-7 cursor-pointer place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-outline">
                    {WEEKDAYS.map((day) => (
                      <span key={day} className="py-1">
                        {day}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-y-0.5 text-center">
                    {calendarCells.map((cell, index) => {
                      if (!cell) {
                        return <span key={`empty-${index}`} className="h-8" />;
                      }

                      const isStart = previewStart === cell.key;
                      const isEnd = previewEnd === cell.key;
                      const inRange =
                        Boolean(previewStart && previewEnd) &&
                        cell.key > (previewStart ?? "") &&
                        cell.key < (previewEnd ?? "");
                      const isToday = cell.key === initialToday;

                      return (
                        <button
                          key={cell.key}
                          type="button"
                          onClick={() => handleDayClick(cell.key)}
                          onMouseEnter={() => setHoveredKey(cell.key)}
                          onMouseLeave={() => setHoveredKey(null)}
                          className={`mx-auto grid h-8 w-full cursor-pointer place-items-center text-xs font-medium tabular-nums transition-colors ${
                            isStart || isEnd
                              ? "rounded-lg bg-primary font-bold text-on-primary shadow-2xs"
                              : inRange
                                ? "bg-primary-fixed/65 font-semibold text-on-primary-fixed"
                                : isToday
                                  ? "rounded-lg font-bold text-primary ring-1 ring-primary/35 hover:bg-surface-container-low"
                                  : "rounded-lg text-on-surface hover:bg-surface-container-low"
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  {/* Range Summary & Apply */}
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-outline-variant/40 pt-3">
                    <p className="truncate text-[11px] text-outline">
                      {draftFrom ? (
                        <>
                          <span className="font-semibold text-on-surface">
                            {formatShortDate(draftFrom)}
                          </span>
                          {draftTo && draftTo !== draftFrom ? (
                            <>
                              {" – "}
                              <span className="font-semibold text-on-surface">
                                {formatShortDate(draftTo)}
                              </span>
                            </>
                          ) : (
                            " (pick end day or apply)"
                          )}
                        </>
                      ) : (
                        "Select start and end day"
                      )}
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {draftFrom ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftFrom(null);
                            setDraftTo(null);
                          }}
                          className="cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-outline transition-colors hover:bg-surface-container-low hover:text-on-surface"
                        >
                          Clear
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={!draftFrom}
                        onClick={applyCustomRange}
                        className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
