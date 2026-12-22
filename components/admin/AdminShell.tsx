"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShoppingBag,
  ShoppingCartMinus,
  Star,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { capBadgeCount, relativeDate } from "@/lib/admin/format";
import type { AdminNotification } from "@/lib/admin/types";
import { useAdminToast } from "./AdminToast";
import { ConfirmDialog, Tooltip } from "./ui";
import { useLiveNow } from "./useLiveNow";

const SEEN_NOTIFICATIONS_KEY = "smartmush_admin_toasted_notifs";
const MAX_NOTIFICATION_BADGE = 9;
const MAX_SIDEBAR_BADGE = 99;
const MAX_VISIBLE_NOTIFICATIONS = 4;

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
};

type NavSection = {
  heading?: string;
  items: NavItem[];
};

const NAV_SECTIONS: NavSection[] = [
  {
    items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    heading: "Sales",
    items: [
      { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
      {
        label: "Abandoned Carts",
        href: "/admin/abandoned-carts",
        icon: ShoppingCartMinus,
      },
    ],
  },
  {
    heading: "Catalog",
    items: [{ label: "Products", href: "/admin/products", icon: Package }],
  },
  {
    heading: "Audience",
    items: [
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Customer Reviews", href: "/admin/reviews", icon: Star },
      { label: "Newsletter", href: "/admin/newsletter", icon: Mail },
    ],
  },
  {
    heading: "Communication",
    items: [
      {
        label: "Contact Messages",
        href: "/admin/contact-messages",
        icon: MessageSquare,
      },
      { label: "Outbox", href: "/admin/emails", icon: Send },
      { label: "Email Previews", href: "/admin/messages", icon: Eye },
    ],
  },
  {
    heading: "System",
    items: [
      { label: "Notifications", href: "/admin/notifications", icon: Bell },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

const EXTRA_BREADCRUMB_LABELS: Record<string, string> = {
  "/admin/notifications": "Notifications",
};

const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

function isActivePath(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

type NotificationFilter = "all" | AdminNotification["category"];

const NOTIFICATION_META: Record<
  AdminNotification["category"],
  { label: string; icon: LucideIcon; tone: string }
> = {
  order: {
    label: "Orders",
    icon: ShoppingBag,
    tone: "bg-tertiary-fixed/70 text-tertiary",
  },
  message: {
    label: "Messages",
    icon: MessageSquare,
    tone: "bg-primary-fixed text-primary",
  },
  stock: {
    label: "Stock",
    icon: Package,
    tone: "bg-secondary-fixed/80 text-secondary",
  },
  cart: {
    label: "Carts",
    icon: ShoppingCartMinus,
    tone: "bg-surface-container-high text-on-surface",
  },
};

export default function AdminShell({
  adminEmail,
  unreadMessages,
  notifications = [],
  children,
}: {
  adminEmail: string;
  unreadMessages: number;
  notifications?: AdminNotification[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useAdminToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationFilter, setNotificationFilter] =
    useState<NotificationFilter>("all");
  const [readIds, setReadIds] = useState<string[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [busyNotifId, setBusyNotifId] = useState<string | null>(null);
  const [refreshingNotifs, setRefreshingNotifs] = useState(false);
  const [cancelOrderNotif, setCancelOrderNotif] =
    useState<AdminNotification | null>(null);
  const [signingOut, startSigningOut] = useTransition();
  const liveNow = useLiveNow(30_000);
  const notifLoaderTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (notifLoaderTimerRef.current) {
        window.clearTimeout(notifLoaderTimerRef.current);
      }
    };
  }, []);

  function syncNotifications() {
    if (notifLoaderTimerRef.current) {
      window.clearTimeout(notifLoaderTimerRef.current);
    }
    setRefreshingNotifs(true);
    router.refresh();
    notifLoaderTimerRef.current = window.setTimeout(() => {
      setRefreshingNotifs(false);
    }, 450);
  }

  const headerActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        headerActionsRef.current &&
        !headerActionsRef.current.contains(event.target as Node)
      ) {
        setNotificationsOpen(false);
        setUserDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const activeNotifications = useMemo(
    () => notifications.filter((item) => !dismissedIds.includes(item.id)),
    [notifications, dismissedIds],
  );

  const unreadNotificationCount = useMemo(
    () => activeNotifications.filter((item) => !readIds.includes(item.id)).length,
    [activeNotifications, readIds],
  );

  const filteredNotifications = useMemo(() => {
    if (notificationFilter === "all") return activeNotifications;
    return activeNotifications.filter(
      (item) => item.category === notificationFilter,
    );
  }, [activeNotifications, notificationFilter]);

  const visibleNotifications = useMemo(
    () => filteredNotifications.slice(0, MAX_VISIBLE_NOTIFICATIONS),
    [filteredNotifications],
  );

  function markAsRead(id: string) {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  function dismissNotification(id: string) {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  function markAllAsRead() {
    setReadIds(activeNotifications.map((item) => item.id));
    toast.success("All notifications marked as read.");
  }

  async function handleOrderNotificationAction(
    notification: AdminNotification,
    nextStatus: "paid" | "cancelled",
  ) {
    setBusyNotifId(notification.id);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(notification.targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not update order status.");
        return;
      }
      dismissNotification(notification.id);
      toast.success(
        nextStatus === "paid"
          ? `${notification.meta?.reference ?? "Order"} marked as paid.`
          : `${notification.meta?.reference ?? "Order"} cancelled.`,
      );
      router.refresh();
    } finally {
      setBusyNotifId(null);
      setCancelOrderNotif(null);
    }
  }

  async function handleMessageMarkRead(notification: AdminNotification) {
    setBusyNotifId(notification.id);
    try {
      const res = await fetch(
        `/api/admin/messages/${encodeURIComponent(notification.targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "read" }),
        },
      );
      if (!res.ok) {
        toast.error("Could not mark message as read.");
        return;
      }
      dismissNotification(notification.id);
      toast.success("Message marked as read.");
      router.refresh();
    } finally {
      setBusyNotifId(null);
    }
  }

  async function handleQuickRestock(notification: AdminNotification) {
    setBusyNotifId(notification.id);
    const nextStock = (notification.meta?.stock ?? 0) + 10;
    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(notification.targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stock: nextStock }),
        },
      );
      if (!res.ok) {
        toast.error("Could not restock product.");
        return;
      }
      dismissNotification(notification.id);
      toast.success(`Added 10 units (now ${nextStock} in stock).`);
      router.refresh();
    } finally {
      setBusyNotifId(null);
    }
  }

  // Surface unseen system notifications via toast once per session
  useEffect(() => {
    if (notifications.length === 0) return;

    let seenIds: string[] = [];
    try {
      const raw = window.sessionStorage.getItem(SEEN_NOTIFICATIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          seenIds = parsed.filter((id): id is string => typeof id === "string");
        }
      }
    } catch {
      seenIds = [];
    }

    const seenSet = new Set(seenIds);
    const unseen = notifications.filter(
      (item) => !seenSet.has(item.id) && !readIds.includes(item.id),
    );
    if (unseen.length === 0) return;

    try {
      const nextSeen = Array.from(
        new Set([...seenIds, ...notifications.map((item) => item.id)]),
      );
      window.sessionStorage.setItem(
        SEEN_NOTIFICATIONS_KEY,
        JSON.stringify(nextSeen),
      );
    } catch {
      // sessionStorage unavailable
    }

    if (unseen.length <= 2) {
      for (const item of unseen) {
        toast.toast({
          title: item.title,
          description: item.description,
          tone:
            item.category === "stock" || item.category === "cart"
              ? "warning"
              : "info",
          duration: 5500,
          action: {
            label: "View",
            href: item.href,
            onClick: () => markAsRead(item.id),
          },
        });
      }
    } else {
      const latest = unseen[0];
      toast.toast({
        title: `${unseen.length} new notifications`,
        description: `${latest.title} and ${unseen.length - 1} more need attention.`,
        tone: "info",
        duration: 6000,
        action: {
          label: "View all",
          onClick: () => setNotificationsOpen(true),
        },
      });
    }
  }, [notifications, readIds, toast]);

  async function signOut() {
    startSigningOut(async () => {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      toast.info("Signed out of the admin console.");
      window.location.replace("/admin/login");
    });
  }

  const sidebar = (
    <div className="flex h-full flex-col justify-between bg-surface-container-lowest text-on-surface">
      {/* Brand Header matching exactly the height and alignment of the main header */}
      <div className="flex h-[72px] shrink-0 items-center px-5 border-b border-outline-variant/30">
        <Link
          href="/admin"
          className="flex items-center gap-3.5 overflow-hidden"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-container-low p-2 shadow-x">
            <Image
              src="/smartmushroom_logo.png"
              alt="SmartMushroom Logo"
              width={32}
              height={32}
              className="h-7 w-auto object-contain"
            />
          </span>
          {!sidebarCollapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate font-headline text-base font-bold tracking-tight text-on-surface">
                Smart <br />
                Mushroom
              </p>
            </div>
          )}
        </Link>
      </div>

      {/* Grouped Nav Sections */}
      <nav className="no-scrollbar flex-1 overflow-y-auto px-2.5 py-5">
        <div className="space-y-5">
          {NAV_SECTIONS.map((section, sectionIdx) => (
            <div key={section.heading ?? `section-${sectionIdx}`} className="space-y-1">
              {section.heading && !sidebarCollapsed ? (
                <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-outline/80">
                  {section.heading}
                </p>
              ) : sectionIdx > 0 && sidebarCollapsed ? (
                <div className="mx-3 my-2 border-t border-outline-variant/40" />
              ) : null}

              {section.items.map((rawItem) => {
                const item =
                  rawItem.href === "/admin/contact-messages" && unreadMessages > 0
                    ? { ...rawItem, badge: unreadMessages }
                    : rawItem;
                const active = isActivePath(pathname, item.href);
                const Icon = item.icon;
                const showBadge = Boolean(item.badge && item.badge > 0);

                return (
                  <Tooltip
                    key={item.href}
                    content={sidebarCollapsed ? item.label : undefined}
                    side="right"
                  >
                    <Link
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className={`group flex min-h-10 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                        active
                          ? "bg-primary text-on-primary font-semibold shadow-xs"
                          : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                      } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
                    >
                      <Icon
                        size={19}
                        strokeWidth={active ? 2.2 : 1.8}
                        className={`shrink-0 transition-colors ${
                          active
                            ? "text-on-primary"
                            : "text-outline group-hover:text-on-surface"
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <span className="flex-1 truncate">{item.label}</span>
                      )}
                      {!sidebarCollapsed && showBadge ? (
                        <span
                          className={`grid min-w-5.5 place-items-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                            active
                              ? "bg-white/20 text-on-primary"
                              : "bg-surface-container-high text-on-surface"
                          }`}
                        >
                          {capBadgeCount(item.badge ?? 0, MAX_SIDEBAR_BADGE)}
                        </span>
                      ) : null}
                    </Link>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-on-surface p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1700px] flex gap-6 lg:gap-8">
        {/* Desktop Sidebar (Floating Card with soft shadow, no rigid border) */}
        <aside
          className={`sticky top-8 hidden h-[calc(100vh-4rem)] shrink-0 transition-all duration-300 ease-in-out lg:block ${
            sidebarCollapsed ? "w-20" : "w-64"
          } rounded-2xl bg-surface-container-lowest shadow-[0_4px_24px_rgba(5,45,22,0.06)] overflow-hidden`}
        >
          {sidebar}
        </aside>

        {/* Mobile drawer */}
        {menuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-inverse-surface/40 backdrop-blur-xs"
            />
            <aside className="absolute inset-y-0 left-0 w-72 shadow-2xl overflow-hidden bg-surface-container-lowest">
              {sidebar}
            </aside>
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMenuOpen(false)}
              className="absolute left-72 top-4 grid size-9 place-items-center rounded-full bg-surface-container-lowest text-on-surface shadow-md"
            >
              <X size={18} />
            </button>
          </div>
        ) : null}

        {/* Main Content Area: Separate Header, Body & Minimal Footer */}
        <div className="flex min-h-[calc(100vh-4rem)] flex-1 min-w-0 flex-col gap-6">
          {/* Separate Floating Header matching the exact 72px height of the sidebar header */}
          <header className="sticky top-8 z-20 flex h-[72px] items-center justify-between rounded-2xl bg-surface-container-lowest/95 px-4 sm:px-6 backdrop-blur-md shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
            <div className="flex items-center">
              {/* Desktop toggle sidebar button on Header */}
              <Tooltip
                content={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                side="bottom"
                className="hidden lg:inline-flex items-center"
              >
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className="grid size-9 cursor-pointer place-items-center rounded-xl bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen size={18} />
                  ) : (
                    <PanelLeftClose size={18} />
                  )}
                </button>
              </Tooltip>

              {/* Mobile open navigation */}
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMenuOpen(true)}
                className="grid size-9 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant hover:bg-surface-container lg:hidden"
              >
                <Menu size={18} />
              </button>
            </div>

            <div
              ref={headerActionsRef}
              className="flex items-center gap-2.5 sm:gap-3"
            >
              {/* Notifications Bell Dropdown */}
              <div className="relative shrink-0">
                <Tooltip
                  content={notificationsOpen ? undefined : "Notifications"}
                  side="bottom"
                >
                  <button
                    type="button"
                    aria-label="Notifications"
                    aria-expanded={notificationsOpen}
                    onClick={() => {
                      const nextOpen = !notificationsOpen;
                      setNotificationsOpen(nextOpen);
                      setUserDropdownOpen(false);
                      if (nextOpen) {
                        syncNotifications();
                      }
                    }}
                    className={`relative grid size-9 cursor-pointer place-items-center rounded-full transition-colors ${
                      notificationsOpen
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                    }`}
                  >
                    <Bell size={17} />
                    {unreadNotificationCount > 0 ? (
                      <span className="absolute -right-0.5 -top-0.5 grid min-w-4.5 h-4.5 place-items-center rounded-full bg-secondary px-1 text-[10px] font-bold leading-none tabular-nums text-on-secondary shadow-xs">
                        {capBadgeCount(unreadNotificationCount, MAX_NOTIFICATION_BADGE)}
                      </span>
                    ) : null}
                  </button>
                </Tooltip>

                {notificationsOpen ? (
                  <div className="absolute right-0 z-30 mt-2.5 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-[0_12px_40px_rgba(5,45,22,0.12)] sm:w-[410px]">
                    <div className="flex items-center justify-between border-b border-outline-variant/40 px-4 py-3.5">
                      <p className="font-headline text-sm font-bold text-on-surface">
                        Notifications
                      </p>
                      <div className="flex items-center gap-1">
                        <Tooltip content="Refresh notifications" side="bottom">
                          <button
                            type="button"
                            aria-label="Refresh notifications"
                            disabled={refreshingNotifs}
                            onClick={syncNotifications}
                            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-outline transition-colors hover:bg-surface-container-low hover:text-primary disabled:opacity-60"
                          >
                            <RefreshCw
                              size={13}
                              className={refreshingNotifs ? "animate-spin text-primary" : ""}
                            />
                          </button>
                        </Tooltip>
                        {unreadNotificationCount > 0 ? (
                          <button
                            type="button"
                            onClick={markAllAsRead}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-surface-container-low"
                          >
                            <Check size={13} />
                            Mark all read
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-outline-variant/35 bg-surface-container-low/50 px-3 py-2">
                      {(
                        [
                          { key: "all", label: "All" },
                          { key: "order", label: "Orders" },
                          { key: "message", label: "Messages" },
                          { key: "stock", label: "Stock" },
                          { key: "cart", label: "Carts" },
                        ] as { key: NotificationFilter; label: string }[]
                      ).map((tab) => {
                        const active = notificationFilter === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setNotificationFilter(tab.key)}
                            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? "bg-primary text-on-primary"
                                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Actionable Notification List (Capped) */}
                    <div className="max-h-96 overflow-y-auto divide-y divide-outline-variant/30">
                      {refreshingNotifs ? (
                        <div className="space-y-3 px-4 py-4">
                          <div className="flex items-center justify-center gap-2 py-1 text-xs font-medium text-outline">
                            <Loader2 size={14} className="animate-spin text-primary" />
                            <span>Loading notifications…</span>
                          </div>
                          {[0, 1, 2].map((skeleton) => (
                            <div
                              key={skeleton}
                              className="flex animate-pulse items-start gap-3 py-2"
                            >
                              <span className="size-9 shrink-0 rounded-xl bg-surface-container" />
                              <div className="flex-1 space-y-2 pt-0.5">
                                <div className="h-3 w-3/4 rounded-md bg-surface-container" />
                                <div className="h-2.5 w-1/2 rounded-md bg-surface-container-low" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : visibleNotifications.length === 0 ? (
                        <div className="px-5 py-10 text-center">
                          <span className="mx-auto mb-2.5 grid size-10 place-items-center rounded-full bg-surface-container-low text-outline">
                            <Bell size={18} />
                          </span>
                          <p className="text-sm font-semibold text-on-surface">
                            All caught up
                          </p>
                          <p className="mt-0.5 text-xs text-outline">
                            No notifications in this section right now.
                          </p>
                        </div>
                      ) : (
                        visibleNotifications.map((notification) => {
                          const meta = NOTIFICATION_META[notification.category];
                          const Icon = meta.icon;
                          const isUnread = !readIds.includes(notification.id);
                          const isBusy = busyNotifId === notification.id;

                          return (
                            <div
                              key={notification.id}
                              className={`flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-surface-container-low/55 ${
                                isUnread ? "bg-surface-container-low/30" : ""
                              }`}
                            >
                              <span
                                className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${meta.tone}`}
                              >
                                <Icon size={16} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <Link
                                    href={notification.href}
                                    onClick={() => {
                                      markAsRead(notification.id);
                                      setNotificationsOpen(false);
                                    }}
                                    className="truncate text-xs font-semibold text-on-surface hover:text-primary hover:underline"
                                  >
                                    {notification.title}
                                  </Link>
                                  {isUnread ? (
                                    <span
                                      aria-label="Unread"
                                      className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                                    />
                                  ) : null}
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-xs text-on-surface-variant">
                                  {notification.description}
                                </p>
                                <p className="mt-1 text-[11px] text-outline">
                                  {meta.label} ·{" "}
                                  {relativeDate(
                                    notification.timestamp,
                                    liveNow ?? undefined,
                                  )}
                                </p>

                                {/* Inline Actionable Controls */}
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  {notification.category === "order" ? (
                                    <>
                                      <Link
                                        href={notification.href}
                                        onClick={() => {
                                          markAsRead(notification.id);
                                          setNotificationsOpen(false);
                                        }}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-on-primary transition-colors hover:bg-primary-container"
                                      >
                                        <Check size={11} />
                                        Verify Payment
                                      </Link>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          setCancelOrderNotif(notification)
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-secondary/30 bg-secondary/10 px-2.5 py-1 text-[11px] font-semibold text-secondary transition-colors hover:bg-secondary/20 disabled:opacity-50"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : null}

                                  {notification.category === "message" ? (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleMessageMarkRead(notification)
                                      }
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-50"
                                    >
                                      {isBusy ? (
                                        <Loader2 size={11} className="animate-spin" />
                                      ) : (
                                        <Check size={11} />
                                      )}
                                      {isBusy ? "Saving…" : "Mark Read"}
                                    </button>
                                  ) : null}

                                  {notification.category === "stock" ? (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleQuickRestock(notification)
                                      }
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-50"
                                    >
                                      {isBusy ? (
                                        <Loader2 size={11} className="animate-spin" />
                                      ) : (
                                        <Plus size={11} />
                                      )}
                                      {isBusy ? "Restocking…" : "Restock +10"}
                                    </button>
                                  ) : null}

                                  {notification.category === "cart" ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        dismissNotification(notification.id)
                                      }
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-outline-variant/70 px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container"
                                    >
                                      Dismiss
                                    </button>
                                  ) : null}

                                  <Link
                                    href={notification.href}
                                    onClick={() => {
                                      markAsRead(notification.id);
                                      setNotificationsOpen(false);
                                    }}
                                    className="inline-flex items-center rounded-lg border border-outline-variant/60 px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                                  >
                                    Open
                                  </Link>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="border-t border-outline-variant/40 bg-surface-container-low/50 px-4 py-2.5 text-center">
                      <Link
                        href="/admin/notifications"
                        onClick={() => setNotificationsOpen(false)}
                        className="group inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                      >
                        View all notifications
                        <ChevronRight
                          size={13}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Administrator Account Menu */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen((open) => !open);
                    setNotificationsOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-full bg-surface-container-low p-1 pr-3 text-label-md font-medium text-on-surface transition-colors hover:bg-surface-container"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-semibold text-on-primary">
                    A
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold">
                    Administrator
                  </span>
                  <ChevronDown size={13} className="text-outline" />
                </button>

                {userDropdownOpen ? (
                  <div className="absolute right-0 mt-2.5 w-56 rounded-2xl bg-surface-container-lowest p-2 shadow-2xl z-30 border border-outline-variant/30">
                    <div className="border-b border-outline-variant/40 px-3 py-2">
                      <p className="text-label-sm font-medium text-on-surface">
                        Signed in as
                      </p>
                      <p className="truncate text-body-sm text-outline">
                        {adminEmail}
                      </p>
                    </div>
                    <Link
                      href="/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-label-md text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
                    >
                      View store
                    </Link>
                    <button
                      type="button"
                      onClick={signOut}
                      disabled={signingOut}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-label-md text-secondary transition-colors hover:bg-secondary/10 disabled:opacity-50"
                    >
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          {/* Main Content Body */}
          <main className="w-full flex-1">
            {(() => {
              const currentNav = NAV_ITEMS.find((item) =>
                isActivePath(pathname, item.href),
              );
              const currentLabel =
                currentNav?.label ?? EXTRA_BREADCRUMB_LABELS[pathname];
              const isDashboard = pathname === "/admin";
              return (
                <nav
                  aria-label="Breadcrumb"
                  className="mb-4 flex items-center gap-1.5 text-xs font-medium text-outline"
                >
                  <Link
                    href="/admin"
                    className={`transition-colors hover:text-primary ${
                      isDashboard ? "font-semibold text-on-surface" : ""
                    }`}
                  >
                    Dashboard
                  </Link>
                  {!isDashboard && currentLabel ? (
                    <>
                      <ChevronRight size={13} className="text-outline/70" />
                      <span className="font-semibold text-on-surface">
                        {currentLabel}
                      </span>
                    </>
                  ) : null}
                </nav>
              );
            })()}
            {children}
          </main>

          {/* Minimalist Admin Platform Footer */}
          <footer className="mt-6 border-t border-outline-variant/40 py-5 text-center text-xs font-medium text-outline">
            SmartMushroom Platform © {new Date().getFullYear()}
          </footer>
        </div>
      </div>

      {/* Confirmation for cancelling an order from Notifications */}
      <ConfirmDialog
        open={Boolean(cancelOrderNotif)}
        onClose={() => setCancelOrderNotif(null)}
        onConfirm={() => {
          if (cancelOrderNotif) {
            void handleOrderNotificationAction(cancelOrderNotif, "cancelled");
          }
        }}
        title="Cancel Pending Order"
        description={
          cancelOrderNotif ? (
            <>
              Are you sure you want to cancel{" "}
              <strong className="text-on-surface">
                {cancelOrderNotif.meta?.reference ?? cancelOrderNotif.title}
              </strong>
              ? The order will be marked as cancelled.
            </>
          ) : null
        }
        confirmLabel={busyNotifId ? "Cancelling…" : "Yes, Cancel Order"}
        busy={Boolean(busyNotifId)}
      />
    </div>
  );
}
