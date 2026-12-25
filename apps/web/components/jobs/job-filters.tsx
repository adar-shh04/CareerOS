"use client";

import { Bookmark, EyeOff, Filter, Globe } from "lucide-react";
import React from "react";

interface JobFiltersProps {
  remoteOnly: boolean;
  onToggleRemoteOnly: (val: boolean) => void;
  savedOnly?: boolean;
  onToggleSavedOnly?: (val: boolean) => void;
  showDismissed?: boolean;
  onToggleShowDismissed?: (val: boolean) => void;
  selectedSkill: string;
  onSelectSkill: (skill: string) => void;
  availableSkills: string[];
}

export function JobFilters({
  remoteOnly,
  onToggleRemoteOnly,
  savedOnly = false,
  onToggleSavedOnly,
  showDismissed = false,
  onToggleShowDismissed,
  selectedSkill,
  onSelectSkill,
  availableSkills,
}: JobFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Saved Filter */}
      {onToggleSavedOnly && (
        <button
          type="button"
          onClick={() => onToggleSavedOnly(!savedOnly)}
          aria-pressed={savedOnly}
          className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
            savedOnly
              ? "border-ink bg-ink text-white"
              : "border-line-strong bg-surface text-ink-soft hover:border-brand hover:text-ink"
          }`}
        >
          <Bookmark className="h-4 w-4" />
          Saved
        </button>
      )}

      {/* Remote Toggle Filter */}
      <button
        type="button"
        onClick={() => onToggleRemoteOnly(!remoteOnly)}
        aria-pressed={remoteOnly}
        className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
          remoteOnly
            ? "border-ink bg-ink text-white"
            : "border-line-strong bg-surface text-ink-soft hover:border-brand hover:text-ink"
        }`}
      >
        <Globe className="h-4 w-4" />
        Remote
      </button>

      {/* Show Dismissed Filter */}
      {onToggleShowDismissed && (
        <button
          type="button"
          onClick={() => onToggleShowDismissed(!showDismissed)}
          aria-pressed={showDismissed}
          className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
            showDismissed
              ? "border-ink bg-ink text-white"
              : "border-line-strong bg-surface text-ink-soft hover:border-brand hover:text-ink"
          }`}
        >
          <EyeOff className="h-4 w-4" />
          Show dismissed
        </button>
      )}

      {/* Skill Filter Dropdown */}
      <div className="flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink-soft">
        <Filter className="h-4 w-4 text-brand-deep shrink-0" />
        <select
          aria-label="Filter by skill"
          value={selectedSkill}
          onChange={(e) => onSelectSkill(e.target.value)}
          className="bg-transparent outline-none text-ink cursor-pointer"
        >
          <option value="" className="bg-white text-muted">
            All skills
          </option>
          {availableSkills.map((sk) => (
            <option key={sk} value={sk} className="bg-white text-ink">
              {sk}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

