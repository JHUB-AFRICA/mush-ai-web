"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  MoreHorizontal,
  X,
} from "lucide-react";
import { formatNumber } from "@/lib/format";
import CustomSelect, { type SelectOption } from "@/components/ui/CustomSelect";

/**
 * Tooltip: Smooth portal-rendered tooltip styled in SmartMushroom's forest palette.
 * Never clips inside overflow-hidden containers or scrollable tables.
 */
export function Tooltip({
  content,
  side = "top",
  className = "inline-flex items-center",
  children,
}: {
  content?: string | null;
  side?: "top" | "bottom" | "right" | "left";
  className?: string;
  children: React.ReactNode;
}) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: "top" | "bottom" | "right" | "left";
  } | null>(null);

  function computePosition() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    let placement = side;

    if (placement === "top" && rect.top < 72) {
      placement = "bottom";
    } else if (
      placement === "bottom" &&
      window.innerHeight - rect.bottom < 72
    ) {
      placement = "top";
    }

    const horizontalMargin = 140;
    const clampedCenterX = Math.min(
      Math.max(rect.left + rect.width / 2, horizontalMargin),
      Math.max(horizontalMargin, window.innerWidth - horizontalMargin),
    );

    if (placement === "top") {
      setCoords({
        top: rect.top - gap,
        left: clampedCenterX,
        placement,
      });
    } else if (placement === "bottom") {
      setCoords({
        top: rect.bottom + gap,
        left: clampedCenterX,
        placement,
      });
    } else if (placement === "right") {
      setCoords({
        top: rect.top + rect.height / 2,
        left: rect.right + gap,
        placement,
      });
    } else {
      setCoords({
        top: rect.top + rect.height / 2,
        left: rect.left - gap,
        placement,
      });
    }
  }

  function show() {
    if (!content) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      computePosition();
      setOpen(true);
    }, 110);
  }

  function hide() {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!content) return <>{children}</>;

  const transformClass =
    coords?.placement === "top"
      ? "-translate-x-1/2 -translate-y-full"
      : coords?.placement === "bottom"
        ? "-translate-x-1/2"
        : coords?.placement === "right"
          ? "-translate-y-1/2"
          : "-translate-x-full -translate-y-1/2";

  const arrowClass =
    coords?.placement === "top"
      ? "left-1/2 -bottom-1 -translate-x-1/2 rotate-45"
      : coords?.placement === "bottom"
        ? "left-1/2 -top-1 -translate-x-1/2 rotate-45"
        : coords?.placement === "right"
          ? "-left-1 top-1/2 -translate-y-1/2 rotate-45"
          : "-right-1 top-1/2 -translate-y-1/2 rotate-45";

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onMouseDown={hide}
        aria-describedby={open ? tooltipId : undefined}
        className={className}
      >
        {children}
      </span>
      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              id={tooltipId}
              role="tooltip"
              style={{ top: coords.top, left: coords.left }}
              className={`pointer-events-none fixed z-[110] ${transformClass}`}
            >
              <div className="relative max-w-[260px] rounded-xl border border-white/10 bg-primary px-3 py-2 text-center text-xs font-medium leading-snug text-on-primary shadow-[0_10px_28px_rgba(5,45,22,0.26)]">
                <span className="relative z-10">{content}</span>
                <span
                  aria-hidden="true"
                  className={`absolute size-2 bg-primary ${arrowClass}`}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/**
 * PageHeader: Top-level view header matching the blueprint spatial hierarchy:
 * prominent h1 heading, descriptive subtitle, and top-right primary action button.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-label-sm uppercase tracking-widest text-outline">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-headline text-headline-lg font-bold tracking-tight text-on-surface sm:text-headline-xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-body-sm text-on-surface-variant">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div> : null}
    </header>
  );
}

/**
 * DataTableContainer: Clean surface wrapper for structured data tables matching the blueprint
 */
export function DataTableContainer({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)] ${className}`}
    >
      <div className="admin-sticky-table">{children}</div>
    </div>
  );
}

/**
 * FilterInputWrapper: Standardized input container with lower helper caption
 */
export function FilterInputWrapper({
  children,
  caption,
  className = "",
}: {
  children: React.ReactNode;
  caption?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {children}
      {caption ? (
        <p className="mt-1 text-label-sm text-outline">{caption}</p>
      ) : null}
    </div>
  );
}

/**
 * Standard Card surface using SmartMushroom's surface tokens & soft border styling
 */
export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.05)] ${className}`}
    >
      {children}
    </section>
  );
}

/**
 * FilterCard: Reusable blueprint component for list/management views.
 * Features:
 * - Top title ("Filters") & subcaption ("Refine results")
 * - Top-right compact sort toggle pill (`↑ / ↓`)
 * - Responsive filter grid for search, dropdowns, and date/status selectors
 * - Helper captions beneath input fields
 */
export function FilterCard({
  title = "Filters",
  subtitle = "Refine results",
  sortAsc,
  onToggleSort,
  sortTitle = "Toggle sort direction",
  viewMode,
  onViewModeChange,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  sortAsc?: boolean;
  onToggleSort?: () => void;
  sortTitle?: string;
  viewMode?: "list" | "grid";
  onViewModeChange?: (mode: "list" | "grid") => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mb-6 rounded-2xl bg-surface-container-lowest p-5 sm:p-6 shadow-[0_4px_24px_rgba(5,45,22,0.05)] ${className}`}
    >
      <div className="flex items-center justify-between gap-3 pb-3">
        <div>
          <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
            {title}
          </h2>
          {subtitle ? (
            <p className="text-body-sm text-outline">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {onToggleSort !== undefined && sortAsc !== undefined ? (
            <Tooltip content={sortTitle} side="top">
              <button
                type="button"
                onClick={onToggleSort}
                aria-label={sortTitle}
                className="flex cursor-pointer items-center rounded-xl border border-outline-variant/60 bg-surface-container-low p-1 text-on-surface-variant hover:bg-surface-container"
              >
                <span
                  className={`rounded-lg px-2 py-1 text-label-sm font-semibold transition-all ${!sortAsc ? "bg-primary text-on-primary shadow-xs" : "text-outline"
                    }`}
                >
                  <ArrowDown size={14} className="inline mr-0.5" />
                </span>
                <span
                  className={`rounded-lg px-2 py-1 text-label-sm font-semibold transition-all ${sortAsc ? "bg-primary text-on-primary shadow-xs" : "text-outline"
                    }`}
                >
                  <ArrowUp size={14} className="inline mr-0.5" />
                </span>
              </button>
            </Tooltip>
          ) : null}

          {viewMode !== undefined && onViewModeChange !== undefined ? (
            <div className="inline-flex items-center rounded-xl border border-outline-variant/60 bg-surface-container-low p-1">
              <Tooltip content="Row view" side="top">
                <button
                  type="button"
                  aria-label="Row view"
                  onClick={() => onViewModeChange("list")}
                  className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-all ${
                    viewMode === "list"
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <List size={15} />
                </button>
              </Tooltip>
              <Tooltip content="Grid view" side="top">
                <button
                  type="button"
                  aria-label="Grid view"
                  onClick={() => onViewModeChange("grid")}
                  className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-all ${
                    viewMode === "grid"
                      ? "bg-primary text-on-primary shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <LayoutGrid size={15} />
                </button>
              </Tooltip>
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-3 pt-1">{children}</div>
    </div>
  );
}

/**
 * Metric summary card for overview dashboards
 */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "forest",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  tone?: "forest" | "ember" | "neutral" | "warning" | "danger";
}) {
  return (
    <Card className="p-5 sm:p-6 transition-all hover:shadow-[0_6px_28px_rgba(5,45,22,0.07)]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-label-sm font-semibold uppercase tracking-wider text-outline">{label}</p>
          <p className="mt-2 font-headline text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-on-surface">
            {value}
          </p>
          {hint ? (
            <p className="mt-1.5 text-xs text-on-surface-variant/80 font-medium">{hint}</p>
          ) : null}
        </div>
        {Icon ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-container-low text-primary">
            <Icon size={18} strokeWidth={2} />
          </span>
        ) : null}
      </div>
    </Card>
  );
}

type Tone = "forest" | "ember" | "neutral" | "warning" | "danger";

const toneClasses: Record<Tone, string> = {
  forest: "text-primary",
  ember: "text-secondary",
  neutral: "text-on-surface-variant",
  warning: "text-secondary",
  danger: "text-on-secondary-fixed-variant",
};

export function Pill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-label-sm font-semibold capitalize ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}) {
  const variants = {
    primary:
      "bg-primary text-on-primary hover:bg-primary-container shadow-xs active:scale-[0.98]",
    secondary:
      "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low shadow-2xs active:scale-[0.98]",
    ghost: "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
    danger: "bg-secondary text-on-secondary hover:bg-on-secondary-fixed-variant shadow-2xs active:scale-[0.98]",
  };
  const sizes = {
    sm: "h-8 px-3 text-label-sm",
    md: "h-10 px-4 text-label-md",
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-label-md transition-all disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`h-10 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-sm text-on-surface outline-none transition-all placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary ${className}`}
    />
  );
}

function extractSelectOptions(children: React.ReactNode): SelectOption[] {
  const options: SelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragmentProps = child.props as { children?: React.ReactNode };
      options.push(...extractSelectOptions(fragmentProps.children));
      return;
    }
    if (child.type === "option") {
      const optProps = child.props as {
        value?: string | number;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      const label =
        typeof optProps.children === "string" ||
        typeof optProps.children === "number"
          ? String(optProps.children)
          : Array.isArray(optProps.children)
            ? optProps.children.join("")
            : String(optProps.value ?? "");
      options.push({
        value: String(optProps.value ?? label),
        label,
        disabled: Boolean(optProps.disabled),
      });
    }
  });
  return options;
}

export function Select({
  className = "",
  children,
  value,
  defaultValue,
  onChange,
  onBlur,
  disabled,
  id,
  name,
  "aria-label": ariaLabel,
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const options = extractSelectOptions(children);
  const currentValue = String(value ?? defaultValue ?? options[0]?.value ?? "");

  return (
    <CustomSelect
      id={id}
      name={name}
      value={currentValue}
      options={options}
      disabled={disabled}
      ariaLabel={ariaLabel}
      className={className}
      onChange={(nextValue) => {
        if (!onChange) return;
        const synthetic = {
          target: { value: nextValue, name: name ?? "" },
          currentTarget: { value: nextValue, name: name ?? "" },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(synthetic);
      }}
      onBlur={
        onBlur
          ? () => {
              const synthetic = {
                target: { value: currentValue, name: name ?? "" },
              } as unknown as React.FocusEvent<HTMLSelectElement>;
              onBlur(synthetic);
            }
          : undefined
      }
    />
  );
}

export function Label({
  children,
  htmlFor,
}: {
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-label-md text-on-surface-variant">
      {children}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
      <span>
        <span className="block text-label-md text-on-surface">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-body-sm text-on-surface-variant">
            {description}
          </span>
        ) : null}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-outline-variant transition-colors peer-checked:bg-primary after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-inverse-surface/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        className={`w-full ${width} max-h-[92vh] overflow-y-auto rounded-t-3xl border border-outline-variant/60 bg-surface-container-lowest shadow-2xl sm:rounded-3xl`}
      >
        <div className="flex items-center justify-between border-b border-outline-variant/60 px-6 py-4">
          <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-full bg-surface-container-low text-outline">
        <Icon size={20} />
      </span>
      <p className="font-headline text-headline-sm text-on-surface">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-body-sm text-on-surface-variant">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-outline-variant/60 px-5 py-4">
      <div>
        <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>
        {subtitle ? (
          <p className="mt-0.5 text-body-sm text-on-surface-variant">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/**
 * ConfirmDialog: Reusable confirmation modal for destructive operations across admin views.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning";
  busy?: boolean;
}) {
  if (!open) return null;
  const isDanger = tone === "danger";

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title={title} width="max-w-md">
      <div className="space-y-4">
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 text-on-surface ${
            isDanger
              ? "border-secondary/25 bg-secondary-fixed/40"
              : "border-tertiary/20 bg-tertiary-fixed/45"
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 size-5 shrink-0 ${
              isDanger ? "text-secondary" : "text-tertiary"
            }`}
          />
          <div className="text-body-sm leading-relaxed text-on-surface-variant">
            {description}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-outline-variant/60 pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={busy}
            className="cursor-pointer"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDanger ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={busy}
            className="cursor-pointer"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export type RowActionItem = {
  label: string;
  icon?: LucideIcon;
  onClick: () => void;
  tone?: "default" | "warning" | "danger";
  disabled?: boolean;
};

/**
 * RowActionsMenu: Compact portal-rendered "..." dropdown so table rows never
 * stretch wide or require horizontal scrolling to reach row actions.
 */
export function RowActionsMenu({
  items,
  label = "Row actions",
}: {
  items: RowActionItem[];
  label?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean } | null>(
    null,
  );

  function toggleMenu(event: React.MouseEvent) {
    event.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = items.length * 40 + 16;
    const openUp = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.right,
      openUp,
    });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    const handleScroll = () => setOpen(false);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={toggleMenu}
        className={`inline-grid size-8 cursor-pointer place-items-center rounded-lg transition-colors ${
          open
            ? "bg-primary text-on-primary"
            : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
        }`}
      >
        <MoreHorizontal size={16} />
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              style={{ top: coords.top, left: coords.left }}
              className={`fixed z-[105] w-48 -translate-x-full overflow-hidden rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-1.5 shadow-[0_14px_38px_rgba(5,45,22,0.16)] ${
                coords.openUp ? "-translate-y-full" : ""
              }`}
            >
              {items.map((item) => {
                const Icon = item.icon;
                const toneStyle =
                  item.tone === "danger"
                    ? "text-secondary hover:bg-secondary/10"
                    : item.tone === "warning"
                      ? "text-tertiary hover:bg-tertiary-fixed/70"
                      : "text-on-surface hover:bg-surface-container-low";
                return (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={(event) => {
                      event.stopPropagation();
                      setOpen(false);
                      item.onClick();
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${toneStyle}`}
                  >
                    {Icon ? <Icon size={14} className="shrink-0" /> : null}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/**
 * Pagination: Clean, responsive pagination footer for admin tables & dashboard cards.
 */
export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  itemLabel = "items",
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0 || totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pageNumbers: Array<number | "ellipsis"> = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i += 1) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (safePage > 3) pageNumbers.push("ellipsis");
    const windowStart = Math.max(2, safePage - 1);
    const windowEnd = Math.min(totalPages - 1, safePage + 1);
    for (let i = windowStart; i <= windowEnd; i += 1) pageNumbers.push(i);
    if (safePage < totalPages - 2) pageNumbers.push("ellipsis");
    pageNumbers.push(totalPages);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/40 bg-surface-container-low/35 px-5 py-3.5 text-xs">
      <p className="tabular-nums text-outline">
        Showing{" "}
        <span className="font-semibold text-on-surface">
          {formatNumber(start)}–{formatNumber(end)}
        </span>{" "}
        of{" "}
        <span className="font-semibold text-on-surface">
          {formatNumber(totalItems)}
        </span>{" "}
        {itemLabel}
      </p>

      <nav
        aria-label="Pagination"
        className="flex items-center gap-1"
      >
        <button
          type="button"
          aria-label="Previous page"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={14} />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {pageNumbers.map((entry, idx) =>
          entry === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-1.5 text-outline select-none"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              aria-current={entry === safePage ? "page" : undefined}
              onClick={() => onPageChange(entry)}
              className={`grid h-8 min-w-8 cursor-pointer place-items-center rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors ${
                entry === safePage
                  ? "bg-primary text-on-primary shadow-2xs"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              }`}
            >
              {entry}
            </button>
          ),
        )}

        <button
          type="button"
          aria-label="Next page"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={14} />
        </button>
      </nav>
    </div>
  );
}
