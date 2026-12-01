"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  ShoppingCartMinus,
  Star,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  {
    label: "Abandoned Carts",
    href: "/admin/abandoned-carts",
    icon: ShoppingCartMinus,
  },
  { label: "Customer Reviews", href: "/admin/reviews", icon: Star },
  { label: "Contact Messages", href: "/admin/messages", icon: MessageSquare },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Newsletter", href: "/admin/newsletter", icon: Mail },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

function isActivePath(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

export default function AdminShell({
  adminEmail,
  unreadMessages,
  children,
}: {
  adminEmail: string;
  unreadMessages: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [signingOut, startSigningOut] = useTransition();

  const items = NAV_ITEMS.map((item) =>
    item.href === "/admin/messages" ? { ...item, badge: unreadMessages } : item,
  );

  const current =
    items.find((item) => isActivePath(pathname, item.href)) ?? items[0];

  async function signOut() {
    startSigningOut(async () => {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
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

      {/* Nav Items generously spaced out vertically */}
      <nav className="flex-1 overflow-y-auto px-2 py-6">
        <div className="flex flex-col justify-around h-full space-y-2.5">
          {items.map((item) => {
            const active = isActivePath(pathname, item.href);
            const Icon = item.icon;
            const showBadge = Boolean(item.badge && item.badge > 0);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`group flex min-h-12 items-center gap-4 rounded-2xl px-4 py-3 text-base font-medium transition-all duration-200 ${
                  active
                    ? "bg-primary text-on-primary font-semibold shadow-xs scale-[1.02]"
                    : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                } ${sidebarCollapsed ? "justify-center px-2" : ""}`}
              >
                <Icon
                  size={21}
                  strokeWidth={active ? 2.2 : 1.8}
                  className={`shrink-0 transition-colors ${
                    active
                      ? "text-on-primary"
                      : "text-outline group-hover:text-on-surface"
                  }`}
                />
                {!sidebarCollapsed && (
                  <span className="flex-1 truncate tracking-tight">
                    {item.label}
                  </span>
                )}
                {!sidebarCollapsed && showBadge ? (
                  <span
                    className={`grid min-w-5.5 place-items-center rounded-full px-2 py-0.5 text-xs font-bold ${
                      active
                        ? "bg-white/20 text-on-primary"
                        : "bg-surface-container-high text-on-surface"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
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

        {/* Main Content Area: Separate Header & Body with Generous Spacing */}
        <div className="flex-1 min-w-0 flex flex-col gap-6">
          {/* Separate Floating Header matching the exact 72px height of the sidebar header */}
          <header className="sticky top-8 z-20 flex h-[72px] items-center justify-between rounded-2xl bg-surface-container-lowest/95 px-5 sm:px-7 backdrop-blur-md shadow-[0_4px_24px_rgba(5,45,22,0.06)]">
            <div className="flex items-center gap-3.5">
              {/* Desktop toggle sidebar button on Header */}
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden size-9 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors lg:grid"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen size={18} />
                ) : (
                  <PanelLeftClose size={18} />
                )}
              </button>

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

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-full bg-surface-container-low p-1 pr-3 text-label-md font-medium text-on-surface transition-colors hover:bg-surface-container"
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
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-surface-container-lowest p-2 shadow-2xl z-30 border border-outline-variant/30">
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
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-label-md text-error transition-colors hover:bg-error-container disabled:opacity-50"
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
          <main className="w-full">{children}</main>
        </div>
      </div>
    </div>
  );
}
