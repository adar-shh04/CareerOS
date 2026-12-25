"use client";

import type {
  MasterCareerProfile,
  ResumeProfile,
  ResumeVersion,
} from "@repo/types";
import {
  AlertCircle,
  CheckCircle2,
  History,
  Layers,
  Sparkles,
  User,
} from "lucide-react";
import React from "react";

interface ResumeOverviewCardsProps {
  masterProfile: MasterCareerProfile | null;
  profiles: ResumeProfile[];
  versions: ResumeVersion[];
}

export function ResumeOverviewCards({
  masterProfile,
  profiles,
  versions,
}: ResumeOverviewCardsProps) {
  // Check if master profile has meaningful data
  const hasMasterData = Boolean(
    masterProfile &&
      (masterProfile.identity.fullName ||
        masterProfile.experiences.length > 0 ||
        masterProfile.skills.length > 0 ||
        masterProfile.education.length > 0)
  );

  // Latest version resolution
  const latestVersion = versions.length > 0 ? versions[0] : null;

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
    } catch {
      return null;
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Master Profile Status */}
      <div className="relative overflow-hidden card p-4 transition-all hover:border-line-strong">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">
            Master Profile
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint-soft border border-mint-line/80 text-brand-deep">
            <User className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {hasMasterData ? (
            <>
              <CheckCircle2 className="h-5 w-5 text-good shrink-0" />
              <div>
                <div className="text-sm font-semibold text-good">Complete</div>
                <div className="text-xs text-muted">Source of truth active</div>
              </div>
            </>
          ) : (
            <>
              <AlertCircle className="h-5 w-5 text-coral-deep shrink-0" />
              <div>
                <div className="text-sm font-semibold text-coral-deep">Incomplete</div>
                <div className="text-xs text-muted">Add identity &amp; experience</div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Card 2: Resume Profiles */}
      <div className="relative overflow-hidden card p-4 transition-all hover:border-line-strong">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">
            Resume Profiles
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint-soft border border-mint-line/80 text-brand-deep">
            <Layers className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold text-ink tracking-tight">
            {profiles.length}
          </div>
          <div className="text-xs text-muted mt-0.5">
            {profiles.length === 1 ? "Targeted resume" : "Targeted resumes"}
          </div>
        </div>
      </div>

      {/* Card 3: Resume Versions */}
      <div className="relative overflow-hidden card p-4 transition-all hover:border-line-strong">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">
            Resume Versions
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-coral-wash border border-coral-line text-coral-deep">
            <History className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold text-ink tracking-tight">
            {versions.length}
          </div>
          <div className="text-xs text-muted mt-0.5">
            {versions.length === 1 ? "Snapshot generated" : "Snapshots generated"}
          </div>
        </div>
      </div>

      {/* Card 4: Latest Version */}
      <div className="relative overflow-hidden card p-4 transition-all hover:border-line-strong">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">
            Latest Version
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-good-wash border border-good-line text-good">
            <Sparkles className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          {latestVersion ? (
            <div>
              <div className="text-sm font-semibold text-ink truncate max-w-[180px]">
                {latestVersion.targetRole ?? latestVersion.targetCompany ?? `Snapshot #${String(versions.length)}`}
              </div>
              <div className="text-xs text-muted mt-0.5 truncate">
                {latestVersion.targetCompany ? `${latestVersion.targetCompany} • ` : ""}
                {formatDate(latestVersion.createdAt) ?? "Recently"}
              </div>
            </div>
          ) : (
            <div>
              <div className="text-sm font-medium text-muted">No versions yet</div>
              <div className="text-xs text-muted mt-0.5">Create a snapshot to track</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
