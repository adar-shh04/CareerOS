"use client";

import type { JobOpportunity } from "@repo/types";
import React from "react";

import type { TrackedApplication } from "@/lib/api";
import { foundOn } from "@/lib/job-search";

import { JobMatchBadge } from "./job-match-badge";

interface JobCardProps {
  job: JobOpportunity;
  trackedApplication?: TrackedApplication | null;
  isSelected?: boolean;
  onSelect: (job: JobOpportunity) => void;
}

export function JobCard({
  job,
  trackedApplication,
  isSelected = false,
  onSelect,
}: JobCardProps) {
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "Recent";
    try {
      return new Date(dateStr).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return "Recent";
    }
  };

  const source = foundOn(job.source);
  const status = trackedApplication
    ? `In applications: ${trackedApplication.status}`
    : job.workspaceState?.isDismissed
      ? "Dismissed"
      : job.workspaceState?.isSaved
        ? "Saved"
        : null;

  return (
    <article
      className={`card relative flex flex-col gap-4 p-5 transition-colors has-focus-visible:border-brand ${
        isSelected ? "border-brand bg-mint-soft/50" : "hover:border-brand"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-ink">
            {/* The button covers the whole card, so all of it is clickable and it is one keyboard stop. */}
            <button
              type="button"
              onClick={() => onSelect(job)}
              aria-pressed={isSelected}
              className="text-left after:absolute after:inset-0 after:rounded-2xl"
            >
              {job.title}
            </button>
          </h3>
          <p className="mt-1 text-sm text-ink-soft">
            <span className="font-semibold">{job.company}</span>
            {job.location && <span className="text-muted">, {job.location}</span>}
          </p>
        </div>
        {job.matchScore != null && <JobMatchBadge score={job.matchScore} />}
      </div>

      {job.whyFits && (
        <p className="line-clamp-2 text-sm leading-relaxed text-ink-soft">{job.whyFits}</p>
      )}

      <ul className="flex flex-wrap gap-1.5" aria-label="Required skills">
        {job.requiredSkills.slice(0, 4).map((skill) => (
          <li key={skill} className="rounded-full bg-sunken px-2.5 py-1 text-xs text-ink-soft">
            {skill}
          </li>
        ))}
        {job.requiredSkills.length > 4 && (
          <li className="px-1 py-1 text-xs text-muted">+{job.requiredSkills.length - 4} more</li>
        )}
      </ul>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted">
        {job.salaryRange && <span className="font-semibold text-ink">{job.salaryRange}</span>}
        {job.isRemote && !job.location.startsWith("Remote") && <span>Remote</span>}
        {job.needsVisa && <span className="font-semibold text-danger">Needs a visa</span>}
        <span>{formatDate(job.postedAt)}</span>
        {source && <span>Found on {source}</span>}
        {status && <span className="ml-auto font-semibold text-brand-deep">{status}</span>}
      </div>
    </article>
  );
}
