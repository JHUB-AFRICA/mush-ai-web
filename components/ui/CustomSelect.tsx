"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

interface CustomSelectProps {
  id?: string;
  name?: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  variant?: "light" | "glass";
  className?: string;
  ariaLabel?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

export default function CustomSelect({
  id,
  name,
  value,
  options,
  placeholder = "Select an option",
  disabled = false,
  invalid = false,
  variant = "light",
  className = "",
  ariaLabel,
  onChange,
  onBlur,
}: CustomSelectProps) {
  const autoId = useId();
  const controlId = id ?? autoId;
  const listboxId = `${controlId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const selected = options.find((opt) => opt.value === value);
  const displayLabel = selected ? selected.label : placeholder;
  const isPlaceholder = !selected || (selected.disabled && selected.value === "");

  function openMenu() {
    if (disabled) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = Math.min(options.length * 38 + 16, 260);
    const openUp =
      window.innerHeight - rect.bottom < estimatedHeight &&
      rect.top > estimatedHeight;
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      openUp,
    });
    setOpen(true);
  }

  function closeMenu(notifyBlur = false) {
    setOpen(false);
    if (notifyBlur) onBlur?.();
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
      onBlur?.();
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    const handleScroll = (event: Event) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        menuRef.current.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleResize = () => setOpen(false);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open, onBlur]);

  const isGlass = variant === "glass";

  const triggerStyles = isGlass
    ? `flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white/10 px-4 py-3 text-left text-sm outline-none backdrop-blur-xs transition focus:bg-white/15 focus:ring-2 disabled:cursor-not-allowed disabled:opacity-55 ${
        invalid
          ? "border-error-container focus:border-error-container focus:ring-error-container/30"
          : open
            ? "border-secondary-fixed bg-white/15 ring-2 ring-secondary-fixed/25"
            : "border-white/20 hover:border-white/35 focus:border-secondary-fixed focus:ring-secondary-fixed/25"
      } ${isPlaceholder ? "text-white/55" : "text-white"}`
    : `flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-surface-container-lowest px-3 text-left text-body-sm outline-none transition-all disabled:cursor-not-allowed disabled:opacity-55 ${
        invalid
          ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-200"
          : open
            ? "border-primary ring-1 ring-primary"
            : "border-outline-variant hover:border-primary/60 focus:border-primary focus:ring-1 focus:ring-primary"
      } ${isPlaceholder ? "text-outline" : "text-on-surface"}`;

  const menuStyles = isGlass
    ? "border border-white/20 bg-primary/95 text-white shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
    : "border border-outline-variant/60 bg-surface-container-lowest text-on-surface shadow-[0_14px_38px_rgba(5,45,22,0.14)]";

  return (
    <>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? closeMenu(true) : openMenu())}
        className={`${triggerStyles} ${className}`}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          } ${isGlass ? "text-white/75" : "text-outline"}`}
        />
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              style={{
                top: coords.top,
                left: coords.left,
                minWidth: coords.width,
              }}
              className={`fixed z-[120] max-h-72 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl p-1.5 ${menuStyles} ${
                coords.openUp ? "-translate-y-full" : ""
              }`}
            >
              {options
                .filter((opt) => !(opt.disabled && opt.value === ""))
                .map((opt) => {
                  const isActive = opt.value === value;
                  const optionClass = isGlass
                    ? isActive
                      ? "bg-secondary-container/25 text-secondary-fixed font-semibold"
                      : "text-white/90 hover:bg-white/10"
                    : isActive
                      ? "bg-primary-fixed/60 text-primary font-semibold"
                      : "text-on-surface hover:bg-surface-container-low";

                  return (
                    <button
                      key={`${opt.value}-${opt.label}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      disabled={opt.disabled}
                      onClick={() => {
                        onChange(opt.value);
                        closeMenu(false);
                        triggerRef.current?.focus();
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${optionClass}`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isActive ? (
                        <Check
                          size={14}
                          aria-hidden="true"
                          className={`shrink-0 ${
                            isGlass ? "text-secondary-fixed" : "text-primary"
                          }`}
                        />
                      ) : null}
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
