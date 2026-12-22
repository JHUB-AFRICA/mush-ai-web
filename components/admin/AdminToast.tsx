"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Undo2,
  X,
} from "lucide-react";

export type AdminToastTone = "success" | "error" | "warning" | "info";

export type AdminToastAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export type AdminToastPosition = "top-right" | "bottom-left";

export type AdminToastInput = {
  title: string;
  description?: string;
  tone?: AdminToastTone;
  duration?: number;
  position?: AdminToastPosition;
  action?: AdminToastAction;
};

type AdminToastItem = {
  id: string;
  title: string;
  description?: string;
  tone: AdminToastTone;
  duration: number;
  position: AdminToastPosition;
  action?: AdminToastAction;
};

type AdminToastContextValue = {
  toast: (input: AdminToastInput | string) => string;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
  undoable: (
    title: string,
    options: {
      description?: string;
      tone?: AdminToastTone;
      duration?: number;
      onUndo: () => void | Promise<void>;
    },
  ) => string;
  dismiss: (id: string) => void;
  clear: () => void;
};

const AdminToastContext = createContext<AdminToastContextValue | null>(null);

const DEFAULT_DURATION_MS = 4500;
const ERROR_DURATION_MS = 6000;
const MAX_TOASTS = 5;

const TONE_STYLES: Record<
  AdminToastTone,
  {
    border: string;
    iconWrap: string;
    bar: string;
    icon: typeof CheckCircle2;
  }
> = {
  success: {
    border: "border-primary/20",
    iconWrap: "bg-primary-fixed text-primary",
    bar: "bg-primary",
    icon: CheckCircle2,
  },
  error: {
    border: "border-secondary/30",
    iconWrap: "bg-secondary-fixed text-secondary",
    bar: "bg-secondary",
    icon: AlertCircle,
  },
  warning: {
    border: "border-tertiary/30",
    iconWrap: "bg-tertiary-fixed text-tertiary",
    bar: "bg-tertiary",
    icon: AlertTriangle,
  },
  info: {
    border: "border-outline-variant/60",
    iconWrap: "bg-surface-container-high text-primary",
    bar: "bg-primary/70",
    icon: Info,
  },
};

function ToastCard({
  item,
  onDismiss,
}: {
  item: AdminToastItem;
  onDismiss: (id: string) => void;
}) {
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(item.duration);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (paused || item.duration <= 0) return;

    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      onDismiss(item.id);
    }, remainingRef.current);

    return () => {
      window.clearTimeout(timer);
      if (startedAtRef.current !== null) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = null;
      }
    };
  }, [item.id, item.duration, paused, onDismiss]);

  const style = TONE_STYLES[item.tone];
  const Icon = style.icon;

  const isBottomLeft = item.position === "bottom-left";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: isBottomLeft ? -32 : 32, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: isBottomLeft ? -28 : 28, scale: 0.96 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      role={item.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto relative w-full overflow-hidden rounded-2xl border ${style.border} bg-surface-container-lowest/98 p-4 shadow-[0_12px_36px_rgba(5,45,22,0.14)] backdrop-blur-md`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl ${style.iconWrap}`}
        >
          <Icon size={17} strokeWidth={2.1} />
        </span>

        <div className="min-w-0 flex-1 pr-1">
          <p className="text-sm font-semibold leading-snug text-on-surface">
            {item.title}
          </p>
          {item.description ? (
            <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
              {item.description}
            </p>
          ) : null}

          {item.action ? (
            <div className="mt-2.5">
              {item.action.href ? (
                <Link
                  href={item.action.href}
                  onClick={() => {
                    item.action?.onClick?.();
                    onDismiss(item.id);
                  }}
                  className="inline-flex items-center rounded-lg bg-surface-container-low px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
                >
                  {item.action.label}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    item.action?.onClick?.();
                    onDismiss(item.id);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
                >
                  {item.action.label.toLowerCase() === "undo" ? (
                    <Undo2 size={12} />
                  ) : null}
                  {item.action.label}
                </button>
              )}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => onDismiss(item.id)}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-outline transition-colors hover:bg-surface-container-low hover:text-on-surface"
        >
          <X size={15} />
        </button>
      </div>

      {item.duration > 0 ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-outline-variant/20"
        >
          <span
            className={`block h-full w-full origin-left ${style.bar}`}
            style={{
              animationName: "toast-progress",
              animationDuration: `${item.duration}ms`,
              animationTimingFunction: "linear",
              animationFillMode: "forwards",
              animationPlayState: paused ? "paused" : "running",
            }}
          />
        </span>
      ) : null}
    </motion.div>
  );
}

export function AdminToastProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => {
    setToasts([]);
  }, []);

  const toast = useCallback((input: AdminToastInput | string): string => {
    const normalized: AdminToastInput =
      typeof input === "string" ? { title: input } : input;
    const tone = normalized.tone ?? "info";
    const duration =
      normalized.duration ??
      (tone === "error" ? ERROR_DURATION_MS : DEFAULT_DURATION_MS);
    const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

    const next: AdminToastItem = {
      id,
      title: normalized.title,
      description: normalized.description,
      tone,
      duration,
      position: normalized.position ?? "top-right",
      action: normalized.action,
    };

    setToasts((prev) => [next, ...prev].slice(0, MAX_TOASTS));
    return id;
  }, []);

  const success = useCallback(
    (title: string, description?: string) =>
      toast({ title, description, tone: "success" }),
    [toast],
  );

  const error = useCallback(
    (title: string, description?: string) =>
      toast({ title, description, tone: "error" }),
    [toast],
  );

  const warning = useCallback(
    (title: string, description?: string) =>
      toast({ title, description, tone: "warning" }),
    [toast],
  );

  const info = useCallback(
    (title: string, description?: string) =>
      toast({ title, description, tone: "info" }),
    [toast],
  );

  const undoable = useCallback(
    (
      title: string,
      options: {
        description?: string;
        tone?: AdminToastTone;
        duration?: number;
        onUndo: () => void | Promise<void>;
      },
    ) =>
      toast({
        title,
        description: options.description,
        tone: options.tone ?? "warning",
        duration: options.duration ?? 6000,
        position: "bottom-left",
        action: {
          label: "Undo",
          onClick: () => {
            void options.onUndo();
          },
        },
      }),
    [toast],
  );

  const value = useMemo<AdminToastContextValue>(
    () => ({ toast, success, error, warning, info, undoable, dismiss, clear }),
    [toast, success, error, warning, info, undoable, dismiss, clear],
  );

  const topRightToasts = toasts.filter((t) => t.position !== "bottom-left");
  const bottomLeftToasts = toasts.filter((t) => t.position === "bottom-left");

  return (
    <AdminToastContext.Provider value={value}>
      {children}
      {/* Standard Notifications (Top-Right) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 top-4 z-[150] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:top-6"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {topRightToasts.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>

      {/* Undoable Destructive & Update Notifications (Bottom-Left) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 left-4 z-[150] flex w-[calc(100vw-2rem)] max-w-sm flex-col-reverse gap-2.5 sm:bottom-6 sm:left-6"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {bottomLeftToasts.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </AdminToastContext.Provider>
  );
}

export function useAdminToast(): AdminToastContextValue {
  const ctx = useContext(AdminToastContext);
  if (!ctx) {
    throw new Error("useAdminToast must be used within AdminToastProvider");
  }
  return ctx;
}
