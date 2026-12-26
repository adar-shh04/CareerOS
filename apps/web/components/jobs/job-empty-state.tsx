"use client";

import { Briefcase, ClipboardPaste } from "lucide-react";
import React from "react";

interface JobEmptyStateProps {
  query?: string;
  onResetQuery?: () => void;
  /** Any search / filter is narrowing the list (so "empty" may be temporary). */
  filtersActive?: boolean;
  /** Only saved jobs are being shown. */
  savedOnly?: boolean;
  /** Jobs exist, but every one of them is dismissed (and hidden). */
  dismissedHidden?: boolean;
  onShowDismissed?: () => void;
  /** Open the Add Job dialog. */
  onAddJob?: () => void;
  /** A job search is running, so jobs may appear any moment. */
  searching?: boolean;
}

export function JobEmptyState({
  query,
  onResetQuery,
  filtersActive = Boolean(query),
  savedOnly = false,
  dismissedHidden = false,
  onShowDismissed,
  onAddJob,
  searching = false,
}: JobEmptyStateProps) {
  // Not a new workspace: every job was dismissed and dismissed jobs are
  // hidden. Offer to bring them back instead of the first-run onboarding.
  if (dismissedHidden && !filtersActive) {
    return (
      <div className="p-10 text-center card space-y-4">
        <Briefcase className="w-12 h-12 text-line-strong mx-auto" />
        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-ink">
            You have dismissed every job
          </h3>
          <p className="text-sm text-muted max-w-md mx-auto">
            Dismissed jobs are hidden from the radar. Show them again, or add a
            new job.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          {onShowDismissed && (
            <button
              type="button"
              onClick={onShowDismissed}
              className="btn btn-primary"
            >
              Show dismissed jobs
            </button>
          )}
          {onAddJob && (
            <button
              type="button"
              onClick={onAddJob}
              className="btn btn-secondary"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Add a job
            </button>
          )}
        </div>
      </div>
    );
  }

  // First run: nothing is filtering the list and it is still empty, so the
  // radar genuinely has no jobs yet. Tell the user how to get their first one.
  if (!filtersActive && onAddJob) {
    return (
      <div className="p-10 text-center card space-y-4">
        <Briefcase className="w-12 h-12 text-line-strong mx-auto" />
        <div className="space-y-1.5">
          <h3 className="text-lg font-bold text-ink">
            {searching ? "Looking for jobs…" : "No jobs yet"}
          </h3>
          <p className="text-sm text-muted max-w-md mx-auto">
            Add a job you are interested in and CareerOS will score it against
            your Master Career Profile, show the skills you match and miss, and
            let you build a targeted resume for it.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          <button
            type="button"
            onClick={onAddJob}
            className="btn btn-primary"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            Paste your first job
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-12 text-center card space-y-3">
      <Briefcase className="w-12 h-12 text-line-strong mx-auto" />
      <h3 className="text-lg font-bold text-ink">No Jobs Found</h3>
      <p className="text-sm text-muted max-w-sm mx-auto">
        {query
          ? `No job opportunities matching "${query}". Try adjusting your filters or search term.`
          : savedOnly
            ? "You have not saved any jobs yet. Save a job from the Job Radar and it will show up here."
            : filtersActive
              ? "No jobs match the current filters. Try clearing a filter."
              : "No active job listings found in the database."}
      </p>
      {query && onResetQuery && (
        <button
          type="button"
          onClick={onResetQuery}
          className="px-4 py-2 rounded-lg bg-canvas border border-line text-ink-soft font-semibold text-xs hover:bg-sunken transition-colors cursor-pointer"
        >
          Clear Search Query
        </button>
      )}
    </div>
  );
}
