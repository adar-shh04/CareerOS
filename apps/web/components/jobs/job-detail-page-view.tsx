"use client";

import type { JobOpportunity, ResumeProfile, ResumeVersion } from "@repo/types";
import {
  ArrowLeft,
  Bookmark,
  Building2,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  FileCode,
  Loader2,
  MapPin,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";

import type { TrackedApplication } from "@/lib/api";

import { JobMatchBadge } from "./job-match-badge";

interface JobDetailPageViewProps {
  jobId: string;
}

export function JobDetailPageView({ jobId }: JobDetailPageViewProps) {
  const router = useRouter();
  const [job, setJob] = useState<JobOpportunity | null>(null);
  const [trackedApplication, setTrackedApplication] =
    useState<TrackedApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [creatingResume, setCreatingResume] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when the job could not be loaded for a reason other than "not found".
  const [loadFailure, setLoadFailure] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fetchJobData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        setLoadFailure(
          res.status === 404
            ? null
            : (body.message ?? "Failed to load job details."),
        );
        setJob(null);
        return;
      }
      setLoadFailure(null);
      const data = (await res.json()) as JobOpportunity;
      setJob(data);
      setNotes(data.workspaceState?.notes ?? "");

      // Fetch tracking state
      const appsRes = await fetch("/api/applications", { cache: "no-store" });
      if (appsRes.ok) {
        const apps = (await appsRes.json()) as TrackedApplication[];
        const matchApp = apps.find((a) => a.jobId === jobId);
        setTrackedApplication(matchApp ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load job details.");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void fetchJobData();
  }, [fetchJobData]);

  const handleSaveToggle = async () => {
    if (!job) return;
    setActionLoading(true);
    try {
      const isSaved = job.workspaceState?.isSaved;
      if (isSaved) {
        const res = await fetch(`/api/jobs/${job.id}/state`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isSaved: false }),
        });
        if (res.ok) {
          const updated = (await res.json()) as JobOpportunity;
          setJob(updated);
        }
      } else {
        const res = await fetch(`/api/jobs/${job.id}/save`, { method: "POST" });
        if (res.ok) {
          const updated = (await res.json()) as JobOpportunity;
          setJob(updated);
        }
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDismissToggle = async () => {
    if (!job) return;
    setActionLoading(true);
    try {
      const isDismissed = job.workspaceState?.isDismissed;
      const endpoint = isDismissed ? "restore" : "dismiss";
      const res = await fetch(`/api/jobs/${job.id}/${endpoint}`, {
        method: "POST",
      });
      if (res.ok) {
        const updated = (await res.json()) as JobOpportunity;
        setJob(updated);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRunMatch = async () => {
    if (!job) return;
    setMatching(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${job.id}/match`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to compute match.");
      const updated = (await res.json()) as JobOpportunity;
      setJob(updated);
      setActionSuccess("Deterministic match scores recalculated.");
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Match calculation failed.");
    } finally {
      setMatching(false);
    }
  };

  const handleCreateTargetedResume = async () => {
    if (!job) return;
    setCreatingResume(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${job.id}/targeted-resume`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(body.message ?? "Failed to create targeted resume.");
      }
      const data = (await res.json()) as {
        version: ResumeVersion;
        profile: ResumeProfile;
      };
      setActionSuccess("Targeted Resume Version created!");
      // Navigate to the created version
      router.push(
        `/resumes/${data.profile.id}/versions/${data.version.id}`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create targeted resume version.",
      );
    } finally {
      setCreatingResume(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!job) return;
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/jobs/${job.id}/state`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        setActionSuccess("Notes saved.");
        setTimeout(() => setActionSuccess(null), 2500);
      }
    } finally {
      setSavingNotes(false);
    }
  };

  const handleUpdateApplicationStatus = async (status: string) => {
    if (!job) return;
    setActionLoading(true);
    try {
      if (trackedApplication) {
        const res = await fetch(`/api/applications/${trackedApplication.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (res.ok) {
          const updated = (await res.json()) as TrackedApplication;
          setTrackedApplication(updated);
        }
      } else {
        const res = await fetch("/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: job.id, status }),
        });
        if (res.ok) {
          const created = (await res.json()) as TrackedApplication;
          setTrackedApplication(created);
        }
      }
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-muted">
        <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
        <span className="text-xs">Loading job…</span>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-4xl mx-auto card p-8 text-center space-y-4">
        <h2 className="text-lg font-bold text-ink">
          {loadFailure ? "This job couldn't load" : "Job not found"}
        </h2>
        <p className="text-xs text-muted">
          {loadFailure ??
            "It may have been removed."}
        </p>
        <Link
          href="/jobs"
          className="btn btn-primary"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Job Radar
        </Link>
      </div>
    );
  }

  const isSaved = job.workspaceState?.isSaved ?? false;
  const isDismissed = job.workspaceState?.isDismissed ?? false;
  const matchResult = job.match;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-deep hover:text-ink"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Job Radar</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {/* Match Trigger */}
          <button
            type="button"
            disabled={matching}
            onClick={() => void handleRunMatch()}
            className="btn btn-secondary btn-sm"
          >
            {matching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>Recalculate fit</span>
          </button>

          {/* Save Button */}
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => void handleSaveToggle()}
            className={`btn btn-secondary btn-sm ${
              isSaved
                ? "bg-mint!"
                : ""
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>{isSaved ? "Saved" : "Save"}</span>
          </button>

          {/* Dismiss / Restore Button */}
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => void handleDismissToggle()}
            className={`btn btn-secondary btn-sm ${
              isDismissed
                ? "bg-mint!"
                : ""
            }`}
          >
            {isDismissed ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore</span>
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Dismiss</span>
              </>
            )}
          </button>

          {/* Create a resume for this job */}
          <button
            type="button"
            disabled={creatingResume}
            onClick={() => void handleCreateTargetedResume()}
            className="btn btn-primary btn-sm"
          >
            {creatingResume ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileCode className="h-3.5 w-3.5" />
            )}
            <span>Create a resume for this job</span>
          </button>

          {/* External Posting Link */}
          {job.sourceUrl && (
            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <span>View original</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {actionSuccess && (
        <div className="rounded-xl border border-good-line bg-good-wash p-3 text-xs text-good flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-good" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-danger-line bg-danger-wash p-3 text-xs text-danger">
          {error}
        </div>
      )}

      {/* Main Job Hero Header */}
      <div className="card p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight text-ink">
              {job.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted">
              <span className="flex items-center gap-1.5 font-semibold text-ink">
                <Building2 className="h-4 w-4 text-brand-deep" />
                {job.company}
              </span>
              <span className="flex items-center gap-1 text-muted">
                <MapPin className="h-3.5 w-3.5 text-muted" />
                {job.location}
              </span>
              {job.isRemote && (
                <span className="rounded-full border border-mint-line/80 bg-mint-soft px-2.5 py-0.5 text-2xs font-semibold text-brand-deep">
                  Remote
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {(job.matchScore != null || matchResult?.overallScore != null) && (
              <JobMatchBadge score={job.matchScore ?? matchResult?.overallScore ?? 0} />
            )}
          </div>
        </div>

        {/* Metadata pill grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-line text-xs">
          <div>
            <span className="text-muted block text-2xs">Salary</span>
            <span className="text-ink font-medium">
              {job.salaryRange ?? "Not Disclosed"}
            </span>
          </div>
          <div>
            <span className="text-muted block text-2xs">Type</span>
            <span className="text-ink font-medium">
              {job.employmentType ?? "Full-time"}
            </span>
          </div>
          <div>
            <span className="text-muted block text-2xs">Added</span>
            <span className="text-ink font-medium text-2xs">
              {job.source}
            </span>
          </div>
          <div>
            <span className="text-muted block text-2xs">Posted</span>
            <span className="text-ink font-medium">
              {job.postedAt
                ? new Date(job.postedAt).toLocaleDateString()
                : "Recently Added"}
            </span>
          </div>
        </div>
      </div>

      {/* Match Explainability Panel */}
      <div className="card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-deep" />
            <h2 className="text-base font-bold text-ink tracking-tight">
              How well it fits
            </h2>
          </div>
          {matchResult && (
            <span className="text-xs text-muted">
              Confidence: {Math.round(matchResult.confidence * 100)}%
            </span>
          )}
        </div>

        {/* Explanation text */}
        <div className="rounded-xl border border-mint-line bg-mint-soft p-4 text-xs text-ink leading-relaxed">
          {job.whyFits ??
            matchResult?.explanation ??
            "Match analysis evaluates your Master Career Profile skills, title similarity, and experience against the requirements of this role."}
        </div>

        {/* Dimension scores */}
        {matchResult?.dimensionScores && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="rounded-lg border border-line/80 bg-canvas/70 p-3">
              <div className="text-muted text-2xs">Skills</div>
              <div className="text-base font-bold text-ink mt-0.5">
                {Math.round(matchResult.dimensionScores.skill * 100)}%
              </div>
            </div>
            <div className="rounded-lg border border-line/80 bg-canvas/70 p-3">
              <div className="text-muted text-2xs">Role</div>
              <div className="text-base font-bold text-ink mt-0.5">
                {Math.round(matchResult.dimensionScores.role * 100)}%
              </div>
            </div>
            <div className="rounded-lg border border-line/80 bg-canvas/70 p-3">
              <div className="text-muted text-2xs">Experience</div>
              <div className="text-base font-bold text-ink mt-0.5">
                {Math.round(matchResult.dimensionScores.experience * 100)}%
              </div>
            </div>
            <div className="rounded-lg border border-line/80 bg-canvas/70 p-3">
              <div className="text-muted text-2xs">Location</div>
              <div className="text-base font-bold text-ink mt-0.5">
                {Math.round(matchResult.dimensionScores.location * 100)}%
              </div>
            </div>
            <div className="rounded-lg border border-line/80 bg-canvas/70 p-3">
              <div className="text-muted text-2xs">Seniority</div>
              <div className="text-base font-bold text-ink mt-0.5">
                {Math.round(matchResult.dimensionScores.seniority * 100)}%
              </div>
            </div>
          </div>
        )}

        {/* Matched vs Missing Skills breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <span className="text-good font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-good" /> In your profile
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(matchResult?.matchedSkills ?? []).length > 0 ? (
                matchResult?.matchedSkills.map((s, idx) => (
                  <span
                    key={idx}
                    className="rounded-md border border-good-line bg-good-wash px-2 py-1 text-good font-medium"
                  >
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-muted italic text-2xs">
                  None of the required skills are in your profile yet.
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-coral-deep font-semibold flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-coral-deep" /> Missing from your profile
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(matchResult?.missingSkills ?? job.missingSkills ?? []).length > 0 ? (
                (matchResult?.missingSkills ?? job.missingSkills ?? []).map(
                  (s, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-coral-line bg-coral-wash px-2 py-1 text-coral-deep font-medium"
                    >
                      {s}
                    </span>
                  ),
                )
              ) : (
                <span className="text-muted italic text-2xs">
                  Your profile has every required skill.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Application Tracking Status & Notes */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-ink tracking-tight">
              Your application
            </h3>
            <p className="text-xs text-muted">
              Choose the stage you&apos;ve reached.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "saved", label: "Saved" },
              { id: "applied", label: "Applied" },
              { id: "screening", label: "Screening" },
              { id: "interview", label: "Interview" },
              { id: "offer", label: "Offer" },
            ].map((stage) => {
              const isActive = trackedApplication?.status === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => void handleUpdateApplicationStatus(stage.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "border-ink bg-ink font-semibold text-white"
                      : "border-line bg-white text-ink-soft hover:text-ink hover:bg-canvas"
                  }`}
                >
                  {stage.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-2 pt-2">
          <label className="text-xs text-ink-soft font-medium">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Recruiter contacts, interview questions, research links, compensation notes..."
            className="field h-24 resize-none leading-relaxed"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingNotes}
              onClick={() => void handleSaveNotes()}
              className="btn btn-secondary btn-sm"
            >
              {savingNotes ? "Saving Notes..." : "Save Notes"}
            </button>
          </div>
        </div>
      </div>

      {/* Full Job Description */}
      <div className="card p-6 sm:p-8 space-y-4">
        <h3 className="text-base font-bold text-ink tracking-tight">
          About the job
        </h3>
        <div className="text-xs text-ink-soft leading-relaxed whitespace-pre-line font-sans space-y-3">
          {job.description ?? "No detailed description provided by the source adapter."}
        </div>
      </div>
    </div>
  );
}
