"use client";

import type { JobOpportunity, ResumeProfile, ResumeVersion } from "@repo/types";
import {
  Bookmark,
  Building2,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  EyeOff,
  Globe,
  MapPin,
  RotateCcw,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";

import type { TrackedApplication } from "@/lib/api";

import { JobMatchBadge } from "./job-match-badge";
import { KeywordCoveragePanel } from "./keyword-coverage";

interface JobDetailsDrawerProps {
  job: JobOpportunity | null;
  trackedApplication?: TrackedApplication | null;
  onClose: () => void;
  onJobUpdated?: (updatedJob: JobOpportunity) => void;
  onApplicationUpdated?: () => void;
  onNavigateToResume?: (version: ResumeVersion, profile: ResumeProfile) => void;
  isInline?: boolean;
}

export function JobDetailsDrawer({
  job,
  trackedApplication,
  onClose,
  onJobUpdated,
  onApplicationUpdated,
  onNavigateToResume,
  isInline = false,
}: JobDetailsDrawerProps) {
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [creatingResume, setCreatingResume] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  // Set after a targeted resume is created so the user always gets a visible
  // confirmation and a way to open it, whichever page hosts the drawer.
  const [createdResumeHref, setCreatedResumeHref] = useState<string | null>(
    null,
  );
  const [actionLoading, setActionLoading] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [notes, setNotes] = useState(job?.workspaceState?.notes ?? "");
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setNotes(job?.workspaceState?.notes ?? "");
  }, [job]);

  // A confirmation belongs to the job it was created for.
  const jobId = job?.id;
  useEffect(() => {
    setCreatedResumeHref(null);
    setCreateError(null);
  }, [jobId]);

  const isOverlayOpen = !isInline && jobId !== undefined;
  useEffect(() => {
    if (!isOverlayOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayOpen, onClose]);

  if (!job) return null;

  const isSaved = job.workspaceState?.isSaved ?? false;
  const isDismissed = job.workspaceState?.isDismissed ?? false;

  const handleSaveToggle = async () => {
    setActionLoading(true);
    try {
      if (isSaved) {
        // Toggle saved off via state update
        const res = await fetch(`/api/jobs/${job.id}/state`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isSaved: false }),
        });
        if (res.ok) {
          const updated = (await res.json()) as JobOpportunity;
          onJobUpdated?.(updated);
        }
      } else {
        const res = await fetch(`/api/jobs/${job.id}/save`, { method: "POST" });
        if (res.ok) {
          const updated = (await res.json()) as JobOpportunity;
          onJobUpdated?.(updated);
        }
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDismissToggle = async () => {
    setActionLoading(true);
    try {
      if (isDismissed) {
        const res = await fetch(`/api/jobs/${job.id}/restore`, { method: "POST" });
        if (res.ok) {
          const updated = (await res.json()) as JobOpportunity;
          onJobUpdated?.(updated);
        }
      } else {
        const res = await fetch(`/api/jobs/${job.id}/dismiss`, { method: "POST" });
        if (res.ok) {
          const updated = (await res.json()) as JobOpportunity;
          onJobUpdated?.(updated);
        }
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/jobs/${job.id}/state`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        const updated = (await res.json()) as JobOpportunity;
        onJobUpdated?.(updated);
      }
    } finally {
      setSavingNotes(false);
    }
  };

  const handleRunMatch = async () => {
    setMatching(true);
    setMatchError(null);
    try {
      const res = await fetch(`/api/jobs/${job.id}/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const err = (await res.json()) as { message?: string };
        throw new Error(err.message ?? "Failed to calculate match");
      }
      const updated = (await res.json()) as JobOpportunity;
      if (onJobUpdated) {
        onJobUpdated(updated);
      }
    } catch (e) {
      setMatchError(e instanceof Error ? e.message : "Matching failed");
    } finally {
      setMatching(false);
    }
  };

  const handleCreateTargetedResume = async () => {
    setCreatingResume(true);
    setCreateError(null);
    setCreatedResumeHref(null);
    try {
      const res = await fetch(`/api/jobs/${job.id}/targeted-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const err = (await res.json()) as { message?: string };
        throw new Error(err.message ?? "Failed to create targeted resume");
      }
      const data = (await res.json()) as {
        version: ResumeVersion;
        profile: ResumeProfile;
        applicationLinked?: boolean;
      };
      // The API attached the version to this job's application: refresh it.
      if (data.applicationLinked) onApplicationUpdated?.();
      setCreatedResumeHref(
        `/resumes/${data.profile.id}/versions/${data.version.id}`,
      );
      if (onNavigateToResume) {
        onNavigateToResume(data.version, data.profile);
      }
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setCreatingResume(false);
    }
  };

  const handleTrackApplication = async (status = "saved") => {
    setTrackingLoading(true);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          status,
          appliedAt: status === "applied" ? new Date().toISOString() : undefined,
        }),
      });
      if (res.ok) {
        onApplicationUpdated?.();
      }
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleUpdateApplicationStatus = async (status: string) => {
    if (!trackedApplication) return;
    setTrackingLoading(true);
    try {
      const res = await fetch(`/api/applications/${trackedApplication.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          appliedAt:
            status === "applied" && !trackedApplication.appliedAt
              ? new Date().toISOString()
              : undefined,
        }),
      });
      if (res.ok) {
        onApplicationUpdated?.();
      }
    } finally {
      setTrackingLoading(false);
    }
  };

  const content = (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-start border-b border-line pb-4">
            <div>
              <span className="text-2xs font-bold text-brand-deep">
                Job details
              </span>
              <h2 className="text-xl font-bold text-ink mt-1">{job.title}</h2>
              <div className="flex items-center gap-3 text-xs text-muted mt-1">
                <span className="font-semibold text-ink flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-brand-deep" />
                  {job.company}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-muted" />
                  {job.location}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href={`/jobs/${job.id}`}
                className="p-1.5 rounded-lg hover:bg-sunken text-muted hover:text-ink transition-colors"
                title="Open standalone job page"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                title="Close drawer"
                className="p-1.5 rounded-lg hover:bg-sunken text-muted hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Match Score & Insights */}
          <div className="p-4 rounded-xl border border-mint-line bg-mint-soft space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-deep">
                How well it fits
              </span>
              <div className="flex items-center gap-2">
                {job.matchScore != null && <JobMatchBadge score={job.matchScore} />}
                <button
                  type="button"
                  onClick={() => {
                    void handleRunMatch();
                  }}
                  disabled={matching}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-mint-soft border border-mint-line text-brand-deep text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {matching ? "Checking…" : job.matchScore != null ? "Recalculate" : "Check fit"}
                </button>
              </div>
            </div>

            {matchError && (
              <p className="text-xs text-danger bg-danger-wash p-2 rounded border border-danger-line">
                {matchError}
              </p>
            )}

            {job.whyFits ? (
              <p className="text-xs text-ink-soft leading-relaxed">
                {job.whyFits}
              </p>
            ) : (
              <p className="text-xs text-muted italic">
                Check how this job compares with your career profile.
              </p>
            )}

            {job.matchEvidence && (
              <div className="pt-3 border-t border-mint-line space-y-2">
                <span className="text-2xs font-bold text-muted block">
                  Score breakdown (confidence {Math.round(job.matchEvidence.confidence * 100)}%)
                </span>
                <div className="grid grid-cols-3 gap-1.5 text-center text-2xs sm:grid-cols-5">
                  <div className="p-1.5 rounded-lg bg-white border border-line/80">
                    <div className="text-muted">Skills</div>
                    <div className="font-bold text-ink">{job.matchEvidence.skillScore}%</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white border border-line/80">
                    <div className="text-muted">Role</div>
                    <div className="font-bold text-ink">{job.matchEvidence.roleScore}%</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white border border-line/80">
                    <div className="text-muted">Exp</div>
                    <div className="font-bold text-ink">{job.matchEvidence.experienceScore}%</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white border border-line/80">
                    <div className="text-muted">Location</div>
                    <div className="font-bold text-ink">{job.matchEvidence.locationScore}%</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-white border border-line/80">
                    <div className="text-muted">Seniority</div>
                    <div className="font-bold text-ink">{job.matchEvidence.seniorityScore}%</div>
                  </div>
                </div>

                {job.matchEvidence.reasons.some((r) => r !== job.whyFits) && (
                  <ul className="text-xs text-ink-soft space-y-1 list-disc list-inside pt-1">
                    {job.matchEvidence.reasons.filter((r) => r !== job.whyFits).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Key Job Attributes */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-canvas border border-line/70 space-y-1">
              <span className="text-muted font-medium">Workplace</span>
              <div className="font-semibold text-ink flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-good" />
                {job.isRemote ? "Remote" : "On-site / Hybrid"}
              </div>
            </div>

            {job.salaryRange && (
              <div className="p-3 rounded-xl bg-canvas border border-line/70 space-y-1">
                <span className="text-muted font-medium">Salary</span>
                <div className="font-semibold text-ink flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-good" />
                  {job.salaryRange}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {job.description && (
            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-ink text-2xs">
                Job description
              </h4>
              <p className="text-ink-soft leading-relaxed whitespace-pre-line bg-canvas p-3.5 rounded-xl border border-line/70">
                {job.description}
              </p>
            </div>
          )}

          {/* Keyword coverage (matcher v3+); older matches fall back to the plain list */}
          {job.match?.evidence.coverage ? (
            <KeywordCoveragePanel coverage={job.match.evidence.coverage} />
          ) : (
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-ink">
              Skills
            </h4>

            {job.requiredSkills.length > 0 && (
              <div>
                <span className="block text-xs text-muted mb-1.5 font-medium">
                  Required
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-1 rounded-md bg-mint-soft border border-mint-line text-brand-deep text-xs font-medium"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {job.missingSkills && job.missingSkills.length > 0 && (
              <div>
                <span className="block text-xs text-muted mb-1.5 font-medium">
                  Missing from your profile
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {job.missingSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-1 rounded-md bg-coral-wash border border-coral-line text-coral-deep text-xs font-medium"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
          )}

          {/* Application Pipeline Card */}
          <div className="p-4 rounded-xl border border-line/80 bg-canvas space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-brand-deep" />
                <span className="text-xs font-bold text-ink">
                  Application
                </span>
              </div>
              {trackedApplication && (
                <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-mint-soft text-brand-deep border border-mint-line">
                  {trackedApplication.status}
                </span>
              )}
            </div>

            {trackedApplication ? (
              <div className="space-y-2">
                <p className="text-xs text-muted">
                  You&apos;re tracking this job. Change its stage:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(["saved", "applied", "screening", "interview", "offer", "rejected"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        void handleUpdateApplicationStatus(s);
                      }}
                      disabled={trackingLoading || trackedApplication.status === s}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer ${
                        trackedApplication.status === s
                          ? "bg-brand text-white font-bold "
                          : "bg-white text-ink-soft hover:bg-sunken border border-line"
                      }`}
                    >
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-xs text-muted">
                  Track this role in your pipeline to log notes, interview stages, and outcomes.
                </p>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void handleTrackApplication("saved");
                    }}
                    disabled={trackingLoading}
                    className="btn btn-secondary btn-sm"
                  >
                    {trackingLoading ? "Saving..." : "Save to Pipeline"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleTrackApplication("applied");
                    }}
                    disabled={trackingLoading}
                    className="btn btn-primary btn-sm"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Applied
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Notes Section */}
          <div className="space-y-2 pt-3 border-t border-line">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold text-ink">
                Notes
              </h4>
              <button
                type="button"
                onClick={() => {
                  void handleSaveNotes();
                }}
                disabled={savingNotes}
                className="text-2xs font-semibold text-brand-deep hover:text-ink disabled:opacity-50 cursor-pointer"
              >
                {savingNotes ? "Saving..." : "Save Notes"}
              </button>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add key contacts, custom follow-ups, or notes for this job..."
              className="field h-20 resize-none"
            />
          </div>
        </div>

        {/* Action Footer */}
        <div className="pt-4 border-t border-line space-y-3">
          {createdResumeHref && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 text-xs text-good bg-good-wash p-2.5 rounded border border-good-line"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Targeted resume created.
              </span>
              <Link
                href={createdResumeHref}
                className="font-semibold underline underline-offset-2 hover:text-good"
              >
                View version →
              </Link>
            </div>
          )}
          {createError && (
            <p className="text-xs text-danger bg-danger-wash p-2 rounded border border-danger-line">
              {createError}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handleCreateTargetedResume();
              }}
              disabled={creatingResume}
              className="btn btn-primary flex-auto"
            >
              <Sparkles className="w-4 h-4" />
              {creatingResume ? "Creating…" : "Create a resume for this job"}
            </button>

            <button
              type="button"
              onClick={() => {
                void handleSaveToggle();
              }}
              disabled={actionLoading}
              className={`btn btn-secondary ${
                isSaved
                  ? "bg-mint!"
                  : ""
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? "fill-brand-deep text-brand-deep" : ""}`} />
              {isSaved ? "Saved" : "Save"}
            </button>

            <button
              type="button"
              onClick={() => {
                void handleDismissToggle();
              }}
              disabled={actionLoading}
              className={`btn btn-secondary ${
                isDismissed
                  ? "bg-coral-wash text-coral-deep border-coral-line"
                  : "bg-white text-ink-soft border-line hover:text-ink hover:bg-canvas"
              }`}
            >
              {isDismissed ? <RotateCcw className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {isDismissed ? "Restore" : "Dismiss"}
            </button>

            {job.sourceUrl ? (
              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary"
              >
                Apply <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : null}
          </div>
        </div>
    </>
  );

  if (isInline) {
    return (
      <div className="card flex w-full flex-col justify-between space-y-6 p-6">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="animate-fade-in absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={job.title}
        className="animate-drawer-in relative flex h-full w-full max-w-xl flex-col justify-between space-y-6 overflow-y-auto bg-surface p-6 shadow-float"
      >
        {content}
      </div>
    </div>
  );
}

