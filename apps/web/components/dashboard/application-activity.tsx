"use client";

import {
  Check,
  CheckCircle2,
  CircleDot,
  FileCheck,
  Milestone,
  PlusCircle,
} from "lucide-react";
import Link from "next/link";
import React from "react";

import type { TrackedApplication } from "@/lib/api";

export interface ApplicationActivityProps {
  applications?: TrackedApplication[];
  loading?: boolean;
}

export function ApplicationActivity({
  applications = [],
  loading = false,
}: ApplicationActivityProps) {
  const getStageBadge = (status: string) => {
    const s = status.toLowerCase();
    switch (s) {
      case "offer":
        return {
          label: "Offer",
          badgeClass: "bg-good-wash text-good border-good-line/80",
          icon: CheckCircle2,
          iconBg: "bg-good text-white",
        };
      case "interview":
        return {
          label: "Interview",
          badgeClass: "bg-mint-soft text-brand-deep border-mint-line/80",
          icon: Milestone,
          iconBg: "bg-brand text-white",
        };
      case "screening":
        return {
          label: "Screening",
          badgeClass: "bg-coral-wash text-coral-deep border-coral-line/80",
          icon: CircleDot,
          iconBg: "bg-coral text-white",
        };
      case "applied":
        return {
          label: "Applied",
          badgeClass: "bg-sunken text-ink-soft border-line",
          icon: Check,
          iconBg: "bg-ink text-white",
        };
      default:
        return {
          label: "Saved",
          badgeClass: "bg-canvas text-ink-soft border-line",
          icon: CircleDot,
          iconBg: "bg-faint text-white",
        };
    }
  };

  const formatRelativeDate = (isoString?: string | Date | null) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="w-full card p-5 sm:p-6 transition-shadow">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-medium tracking-tight text-ink">Recent applications</h2>

        <Link
          href="/applications"
          className="text-sm font-semibold text-brand-deep hover:text-ink"
        >
          View all
        </Link>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4 animate-pulse py-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="h-5 w-5 rounded-full bg-line shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-32 bg-line rounded-md" />
                <div className="h-3 w-20 bg-sunken rounded-md" />
              </div>
            </div>
          ))}
        </div>
      ) : applications.length === 0 ? (
        /* Explicit Intelligent Empty State */
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 p-6 text-center space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint-soft text-brand-deep">
            <FileCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1 max-w-xs">
            <h4 className="text-sm font-bold text-ink">
              Start tracking your applications
            </h4>
            <p className="text-xs text-muted leading-relaxed">
              Stages, notes and follow-up dates for every job, in one place.
            </p>
          </div>
          <Link
            href="/applications"
            className="btn btn-primary btn-sm"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Track an application</span>
          </Link>
        </div>
      ) : (
        /* Real Activity Timeline */
        <div className="relative pl-1">
          {applications.slice(0, 5).map((app, index) => {
            const isLast = index === Math.min(applications.length, 5) - 1;
            const stageConfig = getStageBadge(app.status);
            const Icon = stageConfig.icon;
            const roleTitle = app.job?.title ?? "Position";
            const companyName = app.job?.company ?? "Company";
            const dateStr = formatRelativeDate(app.appliedAt ?? app.createdAt);

            return (
              <div
                key={app.id}
                className="relative flex items-start gap-3 pb-4 last:pb-0"
              >
                {/* Connecting vertical line */}
                {!isLast && (
                  <span
                    className="absolute left-[9px] top-5 -ml-px h-full w-[2px] bg-sunken"
                    aria-hidden="true"
                  />
                )}

                {/* Stage Icon Marker */}
                <div className="relative z-10 flex shrink-0 items-center justify-center pt-0.5">
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-full ${stageConfig.iconBg}`}
                  >
                    <Icon className="h-3 w-3 stroke-[2.5]" />
                  </div>
                </div>

                {/* Content */}
                <Link
                  href={`/applications/${app.id}`}
                  className="group flex min-w-0 flex-1 items-center justify-between rounded-xl px-2 py-1 transition-colors hover:bg-canvas"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-ink group-hover:text-brand-deep transition-colors">
                        {roleTitle}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full shrink-0 px-2 py-0.5 text-2xs font-semibold border ${stageConfig.badgeClass}`}
                      >
                        {stageConfig.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                      <span className="font-medium text-ink-soft truncate max-w-[120px]">
                        {companyName}
                      </span>
                      {dateStr && (
                        <>
                          <span>•</span>
                          <span>{dateStr}</span>
                        </>
                      )}
                    </div>
                  </div>

                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
