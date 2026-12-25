"use client";

import type { EmailEventRecord } from "@repo/types";
import {
  ArrowRight,
  Briefcase,
  Calendar,
  ChevronDown,
  ExternalLink,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";

import { EmailReview } from "@/components/gmail/email-review";
import { GmailBar } from "@/components/gmail/gmail-bar";
import { useGmail } from "@/components/gmail/use-gmail";
import { PageHeader } from "@/components/ui/page-header";
import type { TrackedApplication } from "@/lib/api";
import { placeCard } from "@/lib/application-board";

import { ApplicationBoard } from "./application-board";
import { EmailBadges } from "./email-badges";
import { ReminderBadges } from "./reminder-badges";

/* ── Status config ───────────────────────────────────────────────────────── */

type ApplicationStatus =
  | "saved"
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

const STATUS_CONFIG: Record<
  ApplicationStatus,
  { label: string; textClass: string; bgClass: string; borderClass: string; badgeClass: string }
> = {
  saved: {
    label: "Saved",
    textClass: "text-brand-deep",
    bgClass: "bg-mint-soft",
    borderClass: "border-mint-line/80",
    badgeClass: "bg-mint-soft text-brand-deep border-mint-line/80",
  },
  applied: {
    label: "Applied",
    textClass: "text-brand-deep",
    bgClass: "bg-mint-soft",
    borderClass: "border-mint-line/80",
    badgeClass: "bg-mint-soft text-brand-deep border-mint-line/80",
  },
  screening: {
    label: "Screening",
    textClass: "text-coral-deep",
    bgClass: "bg-coral-wash",
    borderClass: "border-coral-line/80",
    badgeClass: "bg-coral-wash text-coral-deep border-coral-line/80",
  },
  interview: {
    label: "Interview",
    textClass: "text-brand-deep",
    bgClass: "bg-mint-soft",
    borderClass: "border-mint-line/80",
    badgeClass: "bg-mint-soft text-brand-deep border-mint-line/80",
  },
  offer: {
    label: "Offer",
    textClass: "text-good",
    bgClass: "bg-good-wash",
    borderClass: "border-good-line/80",
    badgeClass: "bg-good-wash text-good border-good-line/80",
  },
  rejected: {
    label: "Rejected",
    textClass: "text-danger",
    bgClass: "bg-danger-wash",
    borderClass: "border-danger-line/80",
    badgeClass: "bg-danger-wash text-danger border-danger-line/80",
  },
  withdrawn: {
    label: "Withdrawn",
    textClass: "text-ink-soft",
    bgClass: "bg-sunken",
    borderClass: "border-line",
    badgeClass: "bg-sunken text-ink-soft border-line",
  },
};

const ORDERED_STATUSES: ApplicationStatus[] = [
  "saved",
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
];

/* ── Status badge ────────────────────────────────────────────────────────── */

function StatusBadge({ status }: { status: string }) {
  const cfg = (STATUS_CONFIG as Record<string, { label: string; badgeClass: string }>)[status] ?? {
    label: status,
    badgeClass: "bg-sunken text-ink-soft border-line",
  };
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-2xs font-bold   whitespace-nowrap ${cfg.badgeClass}`}
    >
      {cfg.label}
    </span>
  );
}

/* ── Status change dropdown ──────────────────────────────────────────────── */

function StatusSelect({
  current,
  onSelect,
}: {
  current: string;
  onSelect: (s: ApplicationStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn btn-secondary btn-sm"
      >
        <span>Move to</span>
        <ChevronDown className="w-3 h-3 text-muted" />
      </button>
      {open && (
        <div className="absolute top-[calc(100%+4px)] left-0 z-50 rounded-lg border border-line bg-white py-1 min-w-[140px] shadow-lg">
          {ORDERED_STATUSES.filter((s) => s !== current).map((s) => {
            const cfg = STATUS_CONFIG[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  onSelect(s);
                  setOpen(false);
                }}
                className={`block w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-canvas transition-colors cursor-pointer ${cfg.textClass}`}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Application row ─────────────────────────────────────────────────────── */

interface EnrichedApplication extends TrackedApplication {
  jobTitle?: string;
  company?: string;
}

function ApplicationRow({
  app,
  onStatusChange,
  onDelete,
}: {
  app: EnrichedApplication;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
  onDelete: (id: string) => void;
}) {
  const appliedDate = app.appliedAt
    ? new Date(app.appliedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : null;

  const title = app.job?.title ?? app.jobTitle ?? `Job ID: ${app.jobId.slice(0, 8)}…`;
  const company = app.job?.company ?? app.company ?? "—";
  const location = app.job?.location ?? null;
  const salary = app.job?.salaryRange ?? null;
  const sourceUrl = app.job?.sourceUrl ?? null;

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3 p-4 sm:gap-x-4 card hover:border-line-strong transition-colors">
      {/* Icon */}
      <div className="hidden sm:flex w-9 h-9 rounded-lg bg-mint-soft border border-mint-line items-center justify-center shrink-0 text-brand-deep">
        <Briefcase className="w-4 h-4" />
      </div>

      {/* Job info: takes the full row on phones, so the controls wrap below it */}
      <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-base font-bold text-ink">
            {title}
          </span>
          {sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="View original job posting"
              className="text-brand-deep hover:text-ink inline-flex items-center"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <span className="font-semibold text-ink">{company}</span>
          {location && <span>{location}</span>}
          {salary && <span className="text-ink-soft">{salary}</span>}
          {appliedDate && (
            <span className="flex items-center gap-1 text-muted">
              <Calendar className="w-3 h-3 inline" />
              {appliedDate}
            </span>
          )}
        </div>
      </div>

      {/* Status badge */}
      <StatusBadge status={app.status} />
      <ReminderBadges app={app} />
      <EmailBadges app={app} />

      {/* Move to */}
      <StatusSelect
        current={app.status}
        onSelect={(s) => onStatusChange(app.id, s)}
      />

      {/* View Workspace */}
      <Link
        href={`/applications/${app.id}`}
        title="Open application"
        className="btn btn-secondary btn-sm"
      >
        <span>Open</span>
        <ArrowRight className="w-3 h-3" />
      </Link>

      {/* Delete */}
      <button
        type="button"
        onClick={() => onDelete(app.id)}
        title="Remove application"
        aria-label={`Remove ${title}`}
        className="p-1.5 rounded-md text-muted hover:text-danger hover:bg-danger-wash transition-colors cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────────────────────── */

function EmptyApplications({ onGoToJobs }: { onGoToJobs?: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white p-12 text-center">
      <Briefcase className="w-10 h-10 text-brand-deep mx-auto mb-3" />
      <h3 className="text-base font-bold text-ink mb-1">
        No applications yet
      </h3>
      <p className="text-xs text-muted max-w-sm mx-auto mb-4 leading-relaxed">
        Connect Gmail to bring in what you&apos;ve applied to, or save a job from Job Radar.
      </p>
      {onGoToJobs && (
        <button
          type="button"
          onClick={onGoToJobs}
          className="btn btn-primary"
        >
          Browse Job Radar
        </button>
      )}
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────────────────── */

const VIEW_KEY = "careeros_applications_view";

interface ApplicationTrackerViewProps {
  onGoToJobs?: () => void;
}

export function ApplicationTrackerView({ onGoToJobs }: ApplicationTrackerViewProps) {
  const [apps, setApps] = useState<EnrichedApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list">("board");
  const [filterStatus, setFilterStatus] = useState<ApplicationStatus | "all">("all");

  /* ── Load applications ──────────────────────────────────────────────── */

  const loadApplications = useCallback(async (options?: { quiet: boolean }) => {
    if (!options?.quiet) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/applications", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(body.message ?? "Failed to load applications.");
      }
      const data = (await res.json()) as EnrichedApplication[];
      setApps(data);
    } catch (e) {
      if (e instanceof DOMException && e.name === "TimeoutError") {
        setError("Request timed out: backend took too long to respond.");
      } else {
        setError(e instanceof Error ? e.message : "Failed to load applications.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  /* ── Gmail ──────────────────────────────────────────────────────────── */

  const [toReview, setToReview] = useState<EmailEventRecord[]>([]);
  const loadReview = useCallback(async () => {
    const res = await fetch("/api/emails?state=review", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setToReview((await res.json()) as EmailEventRecord[]);
  }, []);
  const reload = useCallback(() => {
    void loadApplications({ quiet: true });
    void loadReview();
  }, [loadApplications, loadReview]);
  const gmail = useGmail(reload);

  useEffect(() => {
    void loadReview();
  }, [loadReview]);

  useEffect(() => {
    if (localStorage.getItem(VIEW_KEY) === "list") setView("list");
  }, []);

  const chooseView = (next: "board" | "list") => {
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
  };

  /* ── Board moves ────────────────────────────────────────────────────── */

  const handleMove = async (
    applicationId: string,
    status: ApplicationStatus,
    beforeId: string | null,
  ) => {
    setMoveError(null);
    setApps((prev) => placeCard(prev, applicationId, status, beforeId));
    const response = await fetch(`/api/applications/${applicationId}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, beforeId }),
    }).catch(() => null);
    if (!response?.ok) {
      setMoveError("That move couldn't be saved, so the card is back where it was. Try again.");
      await loadApplications({ quiet: true });
    }
  };

  /* ── Status change ──────────────────────────────────────────────────── */

  const handleStatusChange = useCallback(
    async (applicationId: string, status: ApplicationStatus) => {
      // Optimistic update
      setApps((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status } : a)),
      );
      try {
        const res = await fetch(`/api/applications/${applicationId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (!res.ok) {
          // Rollback on failure
          await loadApplications();
        }
      } catch {
        await loadApplications();
      }
    },
    [loadApplications],
  );

  /* ── Delete ─────────────────────────────────────────────────────────── */

  const handleDelete = useCallback(
    async (applicationId: string) => {
      if (!window.confirm("Remove this application? Its notes and history will be deleted.")) return;
      setApps((prev) => prev.filter((a) => a.id !== applicationId));
      try {
        await fetch(`/api/applications/${applicationId}`, { method: "DELETE" });
      } catch {
        await loadApplications();
      }
    },
    [loadApplications],
  );

  /* ── Derived data ───────────────────────────────────────────────────── */

  const stats = {
    total: apps.length,
    saved: apps.filter((a) => a.status === "saved").length,
    applied: apps.filter((a) => a.status === "applied").length,
    screening: apps.filter((a) => a.status === "screening").length,
    interview: apps.filter((a) => a.status === "interview").length,
    offer: apps.filter((a) => a.status === "offer").length,
    rejected: apps.filter((a) => a.status === "rejected").length,
    withdrawn: apps.filter((a) => a.status === "withdrawn").length,
  };

  const filtered =
    filterStatus === "all" ? apps : apps.filter((a) => a.status === filterStatus);

  /* ── Render ─────────────────────────────────────────────────────────── */

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Applications"
        description="Every job you're pursuing, from saved to offer."
        actions={
          <div className="flex rounded-full border border-line-strong bg-surface p-1" role="group" aria-label="View">
            {(["board", "list"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => chooseView(option)}
                aria-pressed={view === option}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  view === option ? "bg-mint text-ink" : "text-ink-soft hover:text-ink"
                }`}
              >
                {option === "board" ? "Board" : "List"}
              </button>
            ))}
          </div>
        }
      />

      <GmailBar gmail={gmail} />
      <EmailReview emails={toReview} applications={apps} onDone={reload} />

      {/* Filter bar */}
      {!loading && view === "list" && apps.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {(["all", ...ORDERED_STATUSES] as const).map((s) => {
            const isActive = filterStatus === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setFilterStatus(s)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer border ${
                  isActive
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-white text-ink-soft hover:bg-canvas hover:text-ink"
                }`}
              >
                {s === "all" ? "All" : STATUS_CONFIG[s].label}{" "}
                <span className="font-normal">{s === "all" ? stats.total : stats[s]}</span>
              </button>
            );
          })}
        </div>
      )}

      {moveError && (
        <p role="alert" className="rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger">
          {moveError}
        </p>
      )}

      {/* Content */}
      {!loading && !error && view === "board" && apps.length > 0 ? (
        <ApplicationBoard
          applications={apps}
          onMove={(id, status, beforeId) => {
            void handleMove(id, status, beforeId);
          }}
        />
      ) : loading ? (
        <div className="flex flex-col gap-2.5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 p-4 card animate-pulse"
            >
              <div className="w-9 h-9 rounded-lg bg-line shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-52 bg-line rounded-md" />
                <div className="h-3 w-36 bg-sunken rounded-md" />
              </div>
              <div className="h-6 w-16 bg-sunken rounded-full" />
              <div className="h-7 w-20 bg-sunken rounded-lg" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-danger-line bg-danger-wash p-4 text-xs text-danger flex items-center justify-between">
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0 text-danger" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadApplications()}
            className="btn btn-danger btn-sm"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        apps.length === 0 ? (
          <EmptyApplications onGoToJobs={onGoToJobs} />
        ) : (
          <div className="py-12 text-center text-muted text-xs">
            No applications with status &quot;{filterStatus}&quot;.
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtered.map((app) => (
            <ApplicationRow
              key={app.id}
              app={app}
              onStatusChange={(id, status) => {
                void handleStatusChange(id, status);
              }}
              onDelete={(id) => {
                void handleDelete(id);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
