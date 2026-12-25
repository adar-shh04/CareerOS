"use client";

import {
  Bot,
  Briefcase,
  CheckSquare,
  FilePlus2,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Radar,
  Search,
  Settings,
  Sparkles,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/providers/auth-provider";

interface CommandItem {
  id: string;
  category: "Navigation" | "Actions";
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  onSelect?: () => void | Promise<void>;
  shortcut?: string;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { logout } = useAuth();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const commands: CommandItem[] = useMemo(
    () => [
      // Navigation
      {
        id: "nav-dashboard",
        category: "Navigation",
        title: "Dashboard",
        subtitle: "Your route, next step and best matches",
        icon: LayoutDashboard,
        href: "/dashboard",
      },
      {
        id: "nav-career",
        category: "Navigation",
        title: "Career Profile",
        subtitle: "Experience, skills and projects",
        icon: User,
        href: "/career",
      },
      {
        id: "nav-jobs",
        category: "Navigation",
        title: "Job Radar",
        subtitle: "Jobs ranked by how well they fit",
        icon: Radar,
        href: "/jobs",
      },
      {
        id: "nav-resumes",
        category: "Navigation",
        title: "Resume Studio",
        subtitle: "Resumes and their versions",
        icon: FileText,
        href: "/resumes",
      },
      {
        id: "nav-applications",
        category: "Navigation",
        title: "Applications",
        subtitle: "Stages, notes and follow-up dates",
        icon: CheckSquare,
        href: "/applications",
      },
      {
        id: "nav-coach",
        category: "Navigation",
        title: "AI Coach",
        subtitle: "Suggestions for each part of your resume",
        icon: Bot,
        href: "/coach",
      },
      {
        id: "nav-insights",
        category: "Navigation",
        title: "Insights",
        subtitle: "Skills in demand and the career handbook",
        icon: TrendingUp,
        href: "/insights",
      },
      {
        id: "nav-settings",
        category: "Navigation",
        title: "Settings",
        subtitle: "Account and AI keys",
        icon: Settings,
        href: "/settings",
      },

      // Actions
      {
        id: "act-profile",
        category: "Actions",
        title: "Update career profile",
        subtitle: "Add skills, experience or certifications",
        icon: Sparkles,
        href: "/career",
      },
      {
        id: "act-jobs",
        category: "Actions",
        title: "Find jobs",
        subtitle: "Search and filter your radar",
        icon: Briefcase,
        href: "/jobs",
      },
      {
        id: "act-resume",
        category: "Actions",
        title: "New resume",
        subtitle: "Set up a resume for one direction",
        icon: FilePlus2,
        href: "/resumes/new",
      },
      {
        id: "act-track",
        category: "Actions",
        title: "Track an application",
        subtitle: "See and update your applications",
        icon: CheckSquare,
        href: "/applications",
      },
      {
        id: "act-byok",
        category: "Actions",
        title: "Add an AI key",
        subtitle: "OpenAI, Anthropic, Google or Mistral",
        icon: KeyRound,
        href: "/settings",
      },
      {
        id: "act-logout",
        category: "Actions",
        title: "Sign out",
        subtitle: "End this session",
        icon: LogOut,
        onSelect: () => {
          void logout();
        },
      },
    ],
    [logout],
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return commands;
    const q = query.toLowerCase();
    return commands.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.subtitle?.toLowerCase().includes(q) ?? false),
    );
  }, [commands, query]);

  // Reset selected index when filter changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < filtered.length - 1 ? prev + 1 : 0,
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev > 0 ? prev - 1 : filtered.length - 1,
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        const selected = filtered[selectedIndex];
        if (selected) {
          onOpenChange(false);
          if (selected.onSelect) {
            void selected.onSelect();
          } else if (selected.href) {
            router.push(selected.href);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, filtered, selectedIndex, onOpenChange, router]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Go to a page or action"
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 sm:pt-28"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/40 transition-opacity"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Dialog Body */}
      <div className="relative w-full max-w-xl overflow-hidden card animate-fade-in rounded-3xl shadow-float">
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Go to a page or action"
            className="flex-1 bg-transparent text-sm font-medium text-ink placeholder:text-muted focus:outline-hidden"
            autoFocus
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md p-1 text-muted hover:bg-sunken hover:text-ink-soft cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted">
              Nothing matches that. Try a page name, like &quot;jobs&quot;.
            </div>
          ) : (
            filtered.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;

              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => {
                    onOpenChange(false);
                    if (item.onSelect) {
                      void item.onSelect();
                    } else if (item.href) {
                      router.push(item.href);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-mint-soft/80 text-brand-deep"
                      : "text-ink-soft hover:bg-canvas"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      isSelected
                        ? "bg-brand text-white "
                        : "bg-sunken text-muted"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{item.title}</span>
                    </div>
                    {item.subtitle && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-line bg-canvas/70 px-4 py-2 text-2xs text-muted">
          <div className="flex items-center gap-2">
            <span>Use</span>
            <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-2xs text-ink-soft">
              ↑
            </kbd>
            <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-2xs text-ink-soft">
              ↓
            </kbd>
            <span>to navigate</span>
          </div>
          <div className="flex items-center gap-2">
            <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-2xs text-ink-soft">
              ↵
            </kbd>
            <span>to select</span>
          </div>
        </div>
      </div>
    </div>
  );
}
