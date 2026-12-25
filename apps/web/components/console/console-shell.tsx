"use client";

import {
  Compass,
  FileText,
  House,
  LogOut,
  Menu,
  MessageCircle,
  Radar,
  Route,
  Search,
  Settings,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { useEffect, useState } from "react";

import { CommandPalette } from "@/components/dashboard/command-palette";
import { useAuth } from "@/providers/auth-provider";

interface NavItem {
  name: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { name: "Home", href: "/dashboard", icon: House },
  { name: "Job Radar", href: "/jobs", icon: Radar },
  { name: "Applications", href: "/applications", icon: Route },
  { name: "Resume Studio", href: "/resumes", icon: FileText },
  { name: "Career Profile", href: "/career", icon: UserRound },
  { name: "AI Coach", href: "/coach", icon: MessageCircle },
  { name: "Insights", href: "/insights", icon: TrendingUp },
];

const SETTINGS_ITEM: NavItem = { name: "Settings", href: "/settings", icon: Settings };

interface ConsoleShellProps {
  children: ReactNode;
  userName: string;
  userEmail: string;
  userAvatar: string | null;
}

/** Sidebar, top bar and search. Mounted once for every console page. */
export function ConsoleShell({ children, userName, userEmail, userAvatar }: ConsoleShellProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  /** After choosing a page: closes the phone menu and folds the panel again. */
  const closeMenu = () => {
    setMenuOpen(false);
    setPeeking(false);
  };

  // On desktop the panel is open on Home and folds to icons inside an area.
  // Pointing at it, or reaching it with the keyboard, opens it over the page.
  const isHome = pathname === "/dashboard";
  const folded = !isHome && !peeking;
  // Labels fade rather than unmount, so links keep their names when folded.
  const labelClass = `whitespace-nowrap transition-opacity duration-200 ${folded ? "lg:opacity-0" : ""}`;

  const renderNavItem = (item: NavItem) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={closeMenu}
        aria-current={active ? "page" : undefined}
        title={folded ? item.name : undefined}
        className={`flex h-11 shrink-0 items-center gap-3 overflow-hidden rounded-full px-4.5 text-sm transition-colors ${
          active
            ? "bg-mint font-bold text-ink"
            : "font-medium text-ink-soft hover:bg-mint-soft hover:text-ink"
        }`}
      >
        <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? "text-brand-deep" : "text-muted"}`} />
        <span className={labelClass}>{item.name}</span>
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen text-ink">
      <a
        href="#console-main"
        className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>

      {menuOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      {/* Holds the panel's place, so opening it over an area never shifts the page. */}
      <div
        aria-hidden="true"
        className={`hidden shrink-0 transition-[width] duration-250 lg:block print:hidden ${isHome ? "w-60" : "w-20"}`}
      />
      <aside
        style={{ viewTransitionName: "console-sidebar" }}
        onMouseEnter={() => setPeeking(true)}
        onMouseLeave={() => setPeeking(false)}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) setPeeking(true);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPeeking(false);
        }}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-hidden border-r border-line bg-surface transition-[width,transform,visibility,box-shadow] duration-250 lg:visible lg:translate-x-0 print:hidden ${
          folded ? "lg:w-20" : "lg:w-60"
        } ${!isHome && peeking ? "lg:shadow-float" : ""} ${
          menuOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between pr-4 pl-6">
          <Link
            href="/dashboard"
            onClick={closeMenu}
            aria-label="CareerOS home"
            className="flex items-center gap-2.5 text-xl font-bold"
          >
            <span className="flex rounded-xl bg-brand p-1.5 text-white">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className={labelClass}>CareerOS</span>
          </Link>
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close menu"
            className="rounded-full p-2 text-muted hover:bg-mint-soft lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(renderNavItem)}
        </nav>

        <div className="flex flex-col gap-1 border-t border-line px-3 py-4">
          {renderNavItem(SETTINGS_ITEM)}
          <button
            type="button"
            onClick={() => void logout()}
            title={folded ? "Sign out" : undefined}
            className="flex h-11 shrink-0 items-center gap-3 overflow-hidden rounded-full px-4.5 text-sm font-medium text-ink-soft transition-colors hover:bg-danger-wash hover:text-danger"
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            <span className={labelClass}>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[linear-gradient(to_bottom,transparent,var(--color-canvas)),linear-gradient(125deg,var(--color-sky),var(--color-canvas)_70%)] bg-size-[100%_26rem] bg-no-repeat print:bg-none">
        <header
          style={{ viewTransitionName: "console-topbar" }}
          className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink/10 bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8 print:hidden"
        >
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="-ml-1 rounded-full p-2 text-ink-soft hover:bg-mint lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-full border border-line-strong bg-surface px-4 text-sm text-muted transition-colors hover:border-brand hover:text-ink"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate text-left">Go to a page or action</span>
            <kbd className="hidden rounded-md bg-sunken px-1.5 py-0.5 font-sans text-2xs font-medium sm:inline">
              Ctrl K
            </kbd>
          </button>

          <Link
            href="/settings"
            className="ml-auto flex shrink-0 items-center gap-2.5 rounded-full p-1 transition-colors hover:bg-mint sm:pr-4"
            title={userEmail}
          >
            {userAvatar ? (
              <Image
                src={userAvatar}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover"
                unoptimized
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                {userName.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{userName}</span>
            <span className="sr-only">Account settings</span>
          </Link>
        </header>

        <main
          id="console-main"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 outline-none sm:px-6 lg:px-8 lg:py-10"
        >
          {children}
        </main>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
