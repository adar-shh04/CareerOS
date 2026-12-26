"use client";

import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";

import { ApplicationEmails } from "@/components/gmail/application-emails";
import type {
  ApplicationStatusHistory,
  TrackedApplication,
} from "@/lib/api";
import { storedDayKey } from "@/lib/application-reminders";

import { EmailBadges } from "./email-badges";
import { ReminderBadges } from "./reminder-badges";

type ApplicationStatus =
  | "saved"
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

const STAGES: {
  key: ApplicationStatus;
  label: string;
  color: string;
  bg: string;
  border: string;
  activeClass: string;
}[] = [
  {
    key: "saved",
    label: "Saved",
    color: "var(--color-ink-soft)",
    bg: "var(--color-sunken)",
    border: "var(--color-line)",
    activeClass: "border-mint-line bg-mint-soft text-brand-deep",
  },
  {
    key: "applied",
    label: "Applied",
    color: "var(--color-brand-deep)",
    bg: "var(--color-mint-soft)",
    border: "var(--color-mint-line)",
    activeClass: "border-mint-line bg-mint-soft text-brand-deep",
  },
  {
    key: "screening",
    label: "Screening",
    color: "var(--color-coral-deep)",
    bg: "var(--color-coral-wash)",
    border: "var(--color-coral-line)",
    activeClass: "border-coral-line bg-coral-wash text-coral-deep",
  },
  {
    key: "interview",
    label: "Interview",
    color: "var(--color-brand-deep)",
    bg: "var(--color-mint)",
    border: "var(--color-mint-line)",
    activeClass: "border-mint-line bg-mint-soft text-brand-deep",
  },
  {
    key: "offer",
    label: "Offer",
    color: "var(--color-good)",
    bg: "var(--color-good-wash)",
    border: "var(--color-good-line)",
    activeClass: "border-good-line bg-good-wash text-good",
  },
  {
    key: "rejected",
    label: "Rejected",
    color: "var(--color-danger)",
    bg: "var(--color-danger-wash)",
    border: "var(--color-danger-line)",
    activeClass: "border-danger-line bg-danger-wash text-danger",
  },
  {
    key: "withdrawn",
    label: "Withdrawn",
    color: "var(--color-ink-soft)",
    bg: "var(--color-canvas)",
    border: "var(--color-line)",
    activeClass: "border-line-strong bg-sunken text-ink-soft",
  },
];

interface ApplicationDetailViewProps {
  applicationId: string;
}

export function ApplicationDetailView({ applicationId }: ApplicationDetailViewProps) {
  const router = useRouter();
  const [app, setApp] = useState<TrackedApplication | null>(null);
  const [history, setHistory] = useState<ApplicationStatusHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [notes, setNotes] = useState("");
  const [appliedAt, setAppliedAt] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");
  const [deadlineAt, setDeadlineAt] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/applications/${applicationId}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Application not found or could not be loaded.");
      }
      const data = (await res.json()) as TrackedApplication;
      setApp(data);
      setNotes(data.notes ?? "");
      setAppliedAt(
        data.appliedAt
          ? new Date(data.appliedAt).toISOString().split("T")[0] ?? ""
          : "",
      );
      setFollowUpAt(storedDayKey(data.followUpAt));
      setDeadlineAt(storedDayKey(data.deadlineAt));

      // Load status history
      setHistoryLoading(true);
      const histRes = await fetch(`/api/applications/${applicationId}/history`, {
        cache: "no-store",
      });
      if (histRes.ok) {
        const histData = (await histRes.json()) as ApplicationStatusHistory[];
        setHistory(histData);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load application.");
    } finally {
      setLoading(false);
      setHistoryLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStatusChange = async (newStatus: ApplicationStatus) => {
    if (!app || app.status === newStatus) return;

    // Optimistic
    setApp({ ...app, status: newStatus });

    try {
      const res = await fetch(`/api/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        await loadData();
      } else {
        // Refresh history
        const histRes = await fetch(`/api/applications/${applicationId}/history`, {
          cache: "no-store",
        });
        if (histRes.ok) {
          const histData = (await histRes.json()) as ApplicationStatusHistory[];
          setHistory(histData);
        }
      }
    } catch {
      await loadData();
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      const res = await fetch(`/api/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: notes.trim(),
          appliedAt: appliedAt ? new Date(appliedAt).toISOString() : null,
          followUpAt: followUpAt || null,
          deadlineAt: deadlineAt || null,
        }),
      });
      if (res.ok) {
        const saved = (await res.json()) as TrackedApplication;
        setApp((prev) =>
          prev
            ? {
                ...prev,
                followUpAt: saved.followUpAt,
                deadlineAt: saved.deadlineAt,
              }
            : prev,
        );
        setNotesSaved(true);
        setTimeout(() => setNotesSaved(false), 3000);
      }
    } catch {
      // ignore
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Remove this application? Its notes and history will be deleted.")) {
      return;
    }
    try {
      await fetch(`/api/applications/${applicationId}`, { method: "DELETE" });
      router.push("/applications");
    } catch {
      alert("The application could not be removed. Try again.");
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-muted flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-brand-deep" />
        <span className="text-xs font-medium">Loading application workspace…</span>
      </div>
    );
  }

  if (error || !app) {
    return (
      <div className="max-w-xl mx-auto my-8 p-6">
        <div className="p-4 rounded-xl bg-danger-wash border border-danger-line text-danger flex items-center gap-3 mb-4 text-xs">
          <XCircle className="w-5 h-5 shrink-0 text-danger" />
          <span className="font-medium">{error ?? "Application not found"}</span>
        </div>
        <Link
          href="/applications"
          className="inline-flex items-center gap-1.5 text-xs text-brand-deep hover:text-ink font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Applications
        </Link>
      </div>
    );
  }

  const currentStageConfig =
    STAGES.find((s) => s.key === app.status) ?? STAGES[0];

  return (
    <div className="flex flex-col gap-6">
      {/* Top navigation */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/applications"
            className="btn btn-secondary btn-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Pipeline
          </Link>
          <span className="text-line-strong text-sm">/</span>
          <span className="text-ink text-sm font-semibold">
            {app.job?.title ?? "Application Workspace"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {app.jobId && app.job?.source !== "gmail" && (
            <Link
              href={`/jobs/${app.jobId}`}
              className="btn btn-secondary btn-sm"
            >
              <Briefcase className="w-3.5 h-3.5" />
              View job
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="btn btn-danger btn-sm"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Main header banner */}
      <div className="p-6 card flex justify-between items-start flex-wrap gap-5">
        <div className="flex-1 min-w-[260px]">
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-medium tracking-tight text-ink">
              {app.job?.title ?? "Tracked Opportunity"}
            </h1>
            {app.job?.sourceUrl && (
              <a
                href={app.job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="View original posting"
                className="text-brand-deep hover:text-ink transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {app.job?.company ?? "Unknown Company"}
            {app.job?.location ? `, ${app.job.location}` : ""}
            {app.job?.isRemote ? " (Remote)" : ""}
          </p>
          {app.job?.salaryRange && (
            <p className="mt-1 text-sm font-semibold text-ink">
              {app.job.salaryRange}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5 mt-2">
            <ReminderBadges app={app} />
            <EmailBadges app={app} />
          </div>

          {app.job?.requiredSkills && app.job.requiredSkills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {app.job.requiredSkills.slice(0, 8).map((skill) => (
                <span
                  key={skill}
                  className="text-xs px-2.5 py-0.5 rounded-md bg-canvas border border-line/70 text-ink-soft font-medium"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Current status indicator */}
        <div
          className="p-3.5 px-5 rounded-xl text-right border"
          style={{
            backgroundColor: currentStageConfig?.bg ?? "var(--color-canvas)",
            borderColor: currentStageConfig?.border ?? "var(--color-line)",
          }}
        >
          <div className="text-2xs text-muted font-semibold">
            Current stage
          </div>
          <div
            className="text-lg font-bold mt-0.5"
            style={{ color: currentStageConfig?.color ?? "var(--color-ink)" }}
          >
            {currentStageConfig?.label ?? app.status}
          </div>
        </div>
      </div>

      {/* Stage Transition Stepper */}
      <div className="p-5 card">
        <div className="text-2xs font-bold text-muted mb-3">
          Stage
        </div>
        <div className="flex gap-2 flex-wrap">
          {STAGES.map((s) => {
            const isCurrent = app.status === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => void handleStatusChange(s.key)}
                className={`flex-1 min-w-[90px] py-2 px-3 rounded-lg border text-center text-xs transition-all cursor-pointer ${
                  isCurrent
                    ? `${s.activeClass} font-bold `
                    : "border-line bg-white text-ink-soft hover:bg-canvas hover:text-ink font-medium"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <ApplicationEmails
        applicationId={app.id}
        onUndone={(removed) => {
          if (removed) router.push("/applications");
          else void loadData();
        }}
      />

      {/* Details Grid: Left: Notes & Linked Artifacts, Right: Status History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Notes & Metadata */}
        <div className="flex flex-col gap-5">
          {/* Notes & Date Card */}
          <div className="p-5 card flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-ink">
                Notes and dates
              </h3>
              {notesSaved && (
                <span className="inline-flex items-center gap-1 text-good text-xs font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>

            <div>
              <label
                htmlFor="applied-date-input"
                className="block text-xs text-ink-soft mb-1.5 font-medium"
              >
                Applied on
              </label>
              <input
                id="applied-date-input"
                type="date"
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
                className="field"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="follow-up-date-input"
                  className="block text-xs text-ink-soft mb-1.5 font-medium"
                >
                  Follow up on
                </label>
                <input
                  id="follow-up-date-input"
                  type="date"
                  value={followUpAt}
                  onChange={(e) => setFollowUpAt(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label
                  htmlFor="deadline-date-input"
                  className="block text-xs text-ink-soft mb-1.5 font-medium"
                >
                  Deadline
                </label>
                <input
                  id="deadline-date-input"
                  type="date"
                  value={deadlineAt}
                  onChange={(e) => setDeadlineAt(e.target.value)}
                  className="field"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="application-notes-input"
                className="block text-xs text-ink-soft mb-1.5 font-medium"
              >
                Notes
              </label>
              <textarea
                id="application-notes-input"
                rows={6}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Log recruiter notes, follow-up dates, salary expectations, interview feedback, or questions to ask..."
                className="field resize-y leading-relaxed"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSaveNotes()}
              disabled={savingNotes}
              className="btn btn-primary self-end"
            >
              {savingNotes ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {savingNotes ? "Saving…" : "Save"}
            </button>
          </div>

          {/* Linked Resume Profile Card */}
          <div className="p-5 card">
            <h3 className="text-sm font-semibold text-ink mb-2.5">
              Resume used
            </h3>
            {app.resumeProfileId ? (
              <div className="p-3.5 px-4 rounded-lg bg-mint-soft border border-mint-line flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-brand-deep" />
                  <div>
                    <div className="text-xs font-semibold text-ink">
                      Resume Profile Linked
                    </div>
                    {app.resumeVersionId && (
                      <div className="text-2xs text-muted">
                        Version: {app.resumeVersionId.slice(0, 8)}…
                      </div>
                    )}
                  </div>
                </div>
                <Link
                  href={
                    app.resumeVersionId
                      ? `/resumes/${app.resumeProfileId}/versions/${app.resumeVersionId}`
                      : `/resumes/${app.resumeProfileId}`
                  }
                  className="text-xs font-semibold text-brand-deep hover:text-ink transition-colors"
                >
                  Open Studio →
                </Link>
              </div>
            ) : (
              <div className="text-xs text-muted">
                No resume is linked yet. Create one in{" "}
                <Link href="/resumes" className="text-brand-deep hover:underline font-medium">
                  Resume Studio
                </Link>
                .
              </div>
            )}
          </div>
        </div>

        {/* Right Column: History */}
        <div className="p-5 card flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-brand-deep" />
            <h3 className="text-sm font-semibold text-ink">
              History
            </h3>
          </div>

          {historyLoading ? (
            <div className="p-8 text-center text-muted text-xs">
              <Loader2 className="w-3.5 h-3.5 inline-block animate-spin mr-2 text-brand-deep" />
              Loading audit timeline…
            </div>
          ) : history.length === 0 ? (
            <div className="p-6 text-center text-muted text-xs">
              No status changes recorded yet.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {history.map((entry, idx) => {
                const stageCfg =
                  STAGES.find((s) => s.key === entry.status) ?? STAGES[0];
                const dateStr = new Date(entry.createdAt).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <div
                    key={entry.id || idx}
                    className="flex items-start gap-3 p-3 rounded-lg bg-canvas/80 border border-line/70"
                  >
                    <div
                      className="mt-1 w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: stageCfg?.color ?? "var(--color-brand-deep)" }}
                    />
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <span
                          className="text-xs font-bold"
                          style={{ color: stageCfg?.color ?? "var(--color-ink)" }}
                        >
                          {stageCfg?.label ?? entry.status}
                          {entry.source === "email" && (
                            <span className="font-normal text-muted"> from an email</span>
                          )}
                        </span>
                        <span className="text-2xs text-muted flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {dateStr}
                        </span>
                      </div>
                      {entry.notes && (
                        <p className="text-xs text-ink-soft m-0">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
