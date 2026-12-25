"use client";

import type { JobSearchStatus } from "@repo/types";
import { Loader2 } from "lucide-react";
import Link from "next/link";

import { TimeAgo } from "@/components/home/time-ago";
import { LEFT_OUT } from "@/lib/job-search";

const jobs = (count: number) => (count === 1 ? "1 job" : `${String(count)} jobs`);

/** How the last search went: what was added, what was left out and why. */
export function SearchSummary({ status }: { status: JobSearchStatus }) {
  if (!status.available) return null;

  if (!status.setup) {
    return (
      <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-ink">Let CareerOS find jobs for you</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Say what you do and where you can work. You&apos;ll only see jobs you can take.
          </p>
        </div>
        <Link href="/settings#job-search" className="btn btn-primary shrink-0">
          Set up job search
        </Link>
      </div>
    );
  }

  if (status.running) {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-soft" aria-live="polite">
        <Loader2 className="h-4 w-4 animate-spin text-brand-deep" aria-hidden="true" />
        Searching for jobs. This can take a few minutes, and you can leave this page.
      </p>
    );
  }

  const report = status.lastReport;
  if (!report || !status.lastRunAt) return null;
  const leftOut = report.leftOut.reduce((sum, entry) => sum + entry.count, 0);
  const problems = report.sources.filter((source) => source.problem);

  return (
    <div className="flex flex-col gap-2 text-sm text-ink-soft" aria-live="polite">
      <p>
        Searched <TimeAgo at={status.lastRunAt} />: {jobs(report.added)} added
        {report.found > 0 && ` from ${String(report.found)} found`}.{" "}
        <Link href="/settings#job-search" className="font-semibold text-brand-deep hover:underline">
          Change what to look for
        </Link>
      </p>
      {problems.length > 0 && (
        <ul className="flex flex-col gap-1">
          {problems.map((source) => (
            <li key={source.name}>
              <span className="font-semibold text-ink">{source.name}</span> {source.problem}
            </li>
          ))}
        </ul>
      )}
      {leftOut > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-brand-deep">
            Why {jobs(leftOut)} {leftOut === 1 ? "was" : "were"} left out
          </summary>
          <ul className="mt-2 flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
            {report.leftOut.map(({ reason, count, examples }) => (
              <li key={reason}>
                <p className="font-semibold text-ink">
                  {count} {LEFT_OUT[reason]}
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {examples.map((example, index) => (
                    <li key={index}>{example}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
