"use client";

import type { JobOpportunity } from "@repo/types";
import {
  Compass,
  MapPin,
  Search,
} from "lucide-react";
import Link from "next/link";
import React from "react";

import { JobMatchBadge } from "@/components/jobs/job-match-badge";

export interface JobRadarPreviewProps {
  jobs?: JobOpportunity[];
  loading?: boolean;
}

export function JobRadarPreview({
  jobs = [],
  loading = false,
}: JobRadarPreviewProps) {
  const formatWorkType = (job: JobOpportunity) => {
    if (job.isRemote) return "Remote";
    if (job.remotePolicy) {
      const p = job.remotePolicy.toLowerCase();
      if (p === "remote") return "Remote";
      if (p === "hybrid") return "Hybrid";
      if (p === "onsite") return "On-Site";
    }
    return job.employmentType ?? "Full-Time";
  };

  const getWorkTypeBadge = (type: string) => {
    switch (type.toLowerCase()) {
      case "remote":
        return "bg-mint-soft text-brand-deep border-mint-line/80";
      case "hybrid":
        return "bg-mint-soft text-brand-deep border-mint-line/80";
      default:
        return "bg-sunken text-ink-soft border-line/80";
    }
  };

  const formatRelativeTime = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays === 0) return "Today";
      if (diffDays === 1) return "1d ago";
      if (diffDays < 7) return `${String(diffDays)}d ago`;
      return `${String(Math.floor(diffDays / 7))}w ago`;
    } catch {
      return "";
    }
  };

  return (
    <div className="w-full card p-5 sm:p-6 transition-shadow">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-medium tracking-tight text-ink">Best matches</h2>

        <Link
          href="/jobs"
          className="text-sm font-semibold text-brand-deep hover:text-ink"
        >
          View all jobs
        </Link>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-3 animate-pulse py-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex items-center justify-between p-3 rounded-xl bg-canvas/70 border border-line"
            >
              <div className="space-y-1.5 flex-1 max-w-sm">
                <div className="h-4 w-40 bg-line rounded-md" />
                <div className="h-3 w-24 bg-sunken rounded-md" />
              </div>
              <div className="h-5 w-16 bg-line rounded-full" />
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        /* Explicit Intelligent Empty State */
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 p-8 text-center space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-mint-soft text-brand-deep">
            <Compass className="h-6 w-6" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h4 className="text-sm font-bold text-ink">
              No jobs on your radar yet
            </h4>
            <p className="text-xs text-muted leading-relaxed">
              Paste a job description or a link, and CareerOS shows how well it fits you.
            </p>
          </div>
          <Link
            href="/jobs"
            className="btn btn-primary"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Add a job</span>
          </Link>
        </div>
      ) : (
        /* Real Data Table */
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-2xs font-semibold text-muted">
                <th scope="col" className="pb-2.5 font-semibold">Role</th>
                <th scope="col" className="hidden pb-2.5 font-semibold md:table-cell">Location</th>
                <th scope="col" className="hidden pb-2.5 font-semibold min-[1700px]:table-cell">Type</th>
                <th scope="col" className="pb-2.5 font-semibold">Match</th>
                <th scope="col" className="hidden pb-2.5 text-right font-semibold sm:table-cell">Posted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {jobs.map((job) => {
                const workType = formatWorkType(job);
                const score = job.match?.overallScore ?? job.matchScore;
                const percent =
                  typeof score === "number" ? Math.round(score > 1 ? score : score * 100) : null;

                return (
                  <tr
                    key={job.id}
                    className="group transition-colors hover:bg-canvas/80"
                  >
                    {/* Role */}
                    <td className="py-3 pr-3">
                      <Link
                        href={`/jobs/${job.id}`}
                        className="flex items-center gap-3"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mint-soft font-bold text-xs text-brand-deep border border-mint-line">
                          {job.company.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-ink group-hover:text-brand-deep transition-colors line-clamp-2">
                            {job.title}
                          </div>
                          <div className="text-xs text-muted truncate">
                            {job.company}
                          </div>
                        </div>
                      </Link>
                    </td>

                    {/* Location */}
                    <td className="hidden py-3 pr-3 text-ink-soft whitespace-nowrap md:table-cell">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-muted shrink-0" />
                        <span className="truncate max-w-[120px]">{job.location || "Remote"}</span>
                      </div>
                    </td>

                    {/* Work Type */}
                    <td className="hidden py-3 pr-3 whitespace-nowrap min-[1700px]:table-cell">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold border ${getWorkTypeBadge(
                          workType,
                        )}`}
                      >
                        {workType}
                      </span>
                    </td>

                    {/* Match Score */}
                    <td className="py-3 whitespace-nowrap">
                      {percent !== null ? <JobMatchBadge score={percent} /> : <span className="text-2xs text-muted">—</span>}
                    </td>

                    {/* Posted Date */}
                    <td className="hidden py-3 text-right text-xs text-muted whitespace-nowrap sm:table-cell">
                      {formatRelativeTime(job.postedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
