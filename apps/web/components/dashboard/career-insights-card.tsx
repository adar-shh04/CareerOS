"use client";

import {
  BookOpen,
  ChevronRight,
  Compass,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import React from "react";

export interface MarketSkillDemand {
  name: string;
  count: number;
}

export interface HandbookHighlight {
  title: string;
  category: string;
  href: string;
}

export interface CareerInsightsCardProps {
  loading?: boolean;
  marketSkills?: MarketSkillDemand[];
  handbookHighlights?: HandbookHighlight[];
}

export function CareerInsightsCard({
  loading = false,
  marketSkills = [],
  handbookHighlights = [],
}: CareerInsightsCardProps) {
  const hasData = marketSkills.length > 0 || handbookHighlights.length > 0;

  return (
    <div className="w-full card p-5 sm:p-6 transition-shadow">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-medium tracking-tight text-ink">Skills in demand</h2>

        <Link
          href="/insights"
          className="text-sm font-semibold text-brand-deep hover:text-ink"
        >
          Explore insights
        </Link>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4 animate-pulse py-2">
          <div className="h-4 w-32 bg-line rounded-md" />
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-6 w-20 bg-sunken rounded-full" />
            ))}
          </div>
          <div className="h-4 w-40 bg-line rounded-md pt-2" />
          <div className="h-10 w-full bg-canvas rounded-xl" />
        </div>
      ) : !hasData ? (
        /* Explicit Intelligent Empty State */
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 p-6 text-center space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-good-wash text-good">
            <Compass className="h-5 w-5" />
          </div>
          <div className="space-y-1 max-w-xs">
            <h4 className="text-sm font-bold text-ink">
              Nothing to show yet
            </h4>
            <p className="text-xs text-muted leading-relaxed">
              Add your skills and a few jobs to see which skills employers ask for.
            </p>
          </div>
          <Link
            href="/career"
            className="btn btn-primary btn-sm"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Complete profile</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Section 1: Live Market Demand (Aggregated from active jobs) */}
          {marketSkills.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-ink-soft">
                  Mentioned most in your best matches
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {marketSkills.slice(0, 6).map((skill) => (
                  <span
                    key={skill.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-sm font-medium text-ink-soft hover:border-line-strong transition-colors"
                  >
                    <span>{skill.name}</span>
                    <span className="rounded-full bg-mint text-brand-deep px-1 text-2xs font-bold">
                      {skill.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Section 2: Career Handbook Guidance (Clearly separated from market demand) */}
          {handbookHighlights.length > 0 && (
            <div className="pt-3 border-t border-line">
              <div className="flex items-center gap-1.5 mb-2">
                <BookOpen className="h-3.5 w-3.5 text-muted" />
                <span className="text-sm text-ink-soft">
                  Career handbook
                </span>
              </div>
              <div className="space-y-2">
                {handbookHighlights.slice(0, 3).map((item) => (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="group flex items-center justify-between rounded-xl p-2 bg-canvas/60 hover:bg-sunken/80 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-ink group-hover:text-brand-deep transition-colors truncate">
                        {item.title}
                      </div>
                      <div className="text-2xs text-muted">
                        {item.category}
                      </div>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-muted group-hover:text-ink-soft transition-colors shrink-0 ml-2" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
