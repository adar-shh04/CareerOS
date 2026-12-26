"use client";

import type {
  AiCoachSection,
  AICoachSectionRecommendation,
  JobOpportunity,
  MasterCareerProfile,
  ResumeProfile,
  SectionCoachingResponse,
} from "@repo/types";
import {
  Bot,
  Check,
  CheckCircle2,
  Eye,
  Key,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";

export interface AICoachViewProps {
  masterProfile?: MasterCareerProfile | null;
  resumeProfiles?: ResumeProfile[];
  selectedProfileId?: string | null;
  onSelectProfile?: (id: string) => void;
  onUpdateProfile?: (profile: ResumeProfile) => Promise<void>;
  onNavigateToResumeStudio?: () => void;
  targetJob?: JobOpportunity | null;
}

/**
 * A recommendation card. `source: "ai"` comes from the AI Coach API (validated
 * server-side); `source: "evidence"` is derived deterministically from stored
 * Master Career Profile data and only reorders existing records — it never
 * writes new claims.
 */
type CoachRecommendation = AICoachSectionRecommendation & {
  source: "ai" | "evidence";
  /** Master record ids to prioritize when applied. */
  selectedRecordIds?: string[];
  /** Whether accepting writes recommendedContent into the resume's LaTeX section. */
  appliesContent: boolean;
};

const AI_SECTIONS: AiCoachSection[] = ["summary", "skills", "experience", "projects"];

const SECTION_TITLES: Record<AiCoachSection, string> = {
  summary: "Tailor Summary for the Target Role",
  skills: "Tailor Skills for the Target Role",
  experience: "Tailor Experience for the Target Role",
  projects: "Tailor Projects for the Target Role",
  education: "Tailor Education for the Target Role",
};

/** Current resume content for a section, taken from real stored data only. */
function currentSectionContent(
  section: AiCoachSection,
  master: MasterCareerProfile,
  profile: ResumeProfile | null,
): string | undefined {
  switch (section) {
    case "summary":
      return profile?.summaryGuidance ?? master.identity.headline;
    case "skills":
      return master.skills.map((s) => s.name).join(", ") || undefined;
    case "experience":
      return (
        master.experiences
          .map((e) =>
            [`${e.title} — ${e.company}`, ...(e.bullets ?? []).map((b) => `- ${b}`)].join("\n"),
          )
          .join("\n\n") || undefined
      );
    case "projects":
      return master.projects.map((p) => p.name).join("\n") || undefined;
    default:
      return undefined;
  }
}

/**
 * Deterministic, evidence-only recommendations (used when AI is unavailable):
 * prioritize skills and a project the target job actually asks for. Nothing is
 * suggested without a concrete overlap in stored data.
 */
function buildEvidenceRecommendations(
  master: MasterCareerProfile,
  targetJob: JobOpportunity | null,
): CoachRecommendation[] {
  if (!targetJob) return [];
  const jobSkills = new Set(
    [...targetJob.requiredSkills, ...targetJob.preferredSkills].map((s) =>
      s.trim().toLowerCase(),
    ),
  );
  const recs: CoachRecommendation[] = [];

  const matchingSkills = master.skills.filter((s) =>
    jobSkills.has(s.name.trim().toLowerCase()),
  );
  if (matchingSkills.length > 0) {
    const ordered = [
      ...matchingSkills,
      ...master.skills.filter((s) => !matchingSkills.includes(s)),
    ];
    recs.push({
      id: "evidence-skills",
      source: "evidence",
      section: "skills",
      title: "Lead with skills this role asks for",
      reasoning: `${targetJob.title} at ${targetJob.company} lists ${matchingSkills
        .map((s) => s.name)
        .join(", ")}, which are in your profile. Reorders existing skills only.`,
      currentContent: master.skills.map((s) => s.name).join(", "),
      recommendedContent: ordered.map((s) => s.name).join(", "),
      selectedRecordIds: matchingSkills.map((s) => s.id),
      appliesContent: false,
      status: "pending",
    });
  }

  const rankedProjects = master.projects
    .map((p) => ({
      project: p,
      overlap: (p.technologies ?? []).filter((t) =>
        jobSkills.has(t.trim().toLowerCase()),
      ),
    }))
    .filter((r) => r.overlap.length > 0)
    .sort((a, b) => b.overlap.length - a.overlap.length);
  const topProject = rankedProjects[0];
  if (topProject) {
    recs.push({
      id: "evidence-projects",
      source: "evidence",
      section: "projects",
      title: `Lead with project "${topProject.project.name}"`,
      reasoning: `"${topProject.project.name}" uses ${topProject.overlap.join(", ")}, which ${targetJob.title} at ${targetJob.company} lists. Reorders existing projects only.`,
      currentContent: master.projects.map((p) => p.name).join("\n"),
      recommendedContent: `Prioritize: ${topProject.project.name}`,
      selectedRecordIds: [topProject.project.id],
      appliesContent: false,
      status: "pending",
    });
  }

  return recs;
}

export function AICoachView(props: AICoachViewProps) {
  const router = useRouter();

  // Internal state for standalone usage
  const [internalMaster, setInternalMaster] = useState<MasterCareerProfile | null>(null);
  const [internalProfiles, setInternalProfiles] = useState<ResumeProfile[]>([]);
  const [internalSelectedProfileId, setInternalSelectedProfileId] = useState<string | null>(null);
  const [internalJobs, setInternalJobs] = useState<JobOpportunity[]>([]);
  const [internalTargetJob, setInternalTargetJob] = useState<JobOpportunity | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(props.masterProfile === undefined);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);

  // Determine whether to use props or internal state
  const isSelfManaged = props.masterProfile === undefined;

  const loadData = useCallback(async () => {
    if (!isSelfManaged) return;
    setLoadingInitial(true);
    try {
      const [profRes, resumesRes, jobsRes] = await Promise.all([
        fetch("/api/career-profile", { cache: "no-store" }),
        fetch("/api/resume-profiles", { cache: "no-store" }),
        fetch("/api/jobs", { cache: "no-store" }),
      ]);

      if (profRes.ok) {
        const p = (await profRes.json()) as MasterCareerProfile;
        setInternalMaster(p);
      }

      if (resumesRes.ok) {
        const profilesList = (await resumesRes.json()) as ResumeProfile[];
        setInternalProfiles(profilesList);
        const firstProfile = profilesList[0];
        if (firstProfile && !internalSelectedProfileId) {
          setInternalSelectedProfileId(firstProfile.id);
        }
      }

      if (jobsRes.ok) {
        const jList = (await jobsRes.json()) as JobOpportunity[];
        setInternalJobs(jList);
        if (jList.length > 0) {
          setInternalTargetJob(jList[0] ?? null);
        }
      }
    } catch {
      // Graceful fallback
    } finally {
      setLoadingInitial(false);
    }
  }, [isSelfManaged, internalSelectedProfileId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const masterProfile = props.masterProfile ?? internalMaster;
  const resumeProfiles = props.resumeProfiles ?? internalProfiles;
  const selectedProfileId = props.selectedProfileId ?? internalSelectedProfileId;

  const onSelectProfile =
    props.onSelectProfile ??
    ((id: string) => {
      setInternalSelectedProfileId(id);
    });

  const onNavigateToResumeStudio =
    props.onNavigateToResumeStudio ??
    (() => {
      if (selectedProfileId) {
        router.push(`/resumes/${selectedProfileId}`);
      } else {
        router.push("/resumes");
      }
    });

  const activeTargetJob = props.targetJob !== undefined ? props.targetJob : internalTargetJob;

  const selectedProfile =
    resumeProfiles.find((p) => p.id === selectedProfileId) ??
    resumeProfiles[0] ??
    null;

  // Selected or sample target job description for contextual tailoring
  const jobRole = activeTargetJob?.title ?? selectedProfile?.roleFocus ?? "Target Role";

  const [recommendations, setRecommendations] = useState<CoachRecommendation[]>([]);

  // Request section recommendations from the AI Coach API. Each result is
  // validated server-side; failures are surfaced, never replaced with
  // generated text. Without AI, fall back to evidence-only reorderings.
  const selectedProfileKey = selectedProfile?.id ?? null;
  const targetJobKey = activeTargetJob?.id ?? null;
  // Display deterministic evidence recommendations immediately on mount or profile/job change.
  // Never fire 4 uncoordinated LLM requests on mount!
  useEffect(() => {
    if (!masterProfile) {
      setRecommendations([]);
      return;
    }
    const evidence = buildEvidenceRecommendations(masterProfile, activeTargetJob);
    setRecommendations(evidence);
  }, [masterProfile, activeTargetJob]);

  // Check BYOK / AI provider availability once via status endpoint without firing LLM prompts
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    void (async () => {
      try {
        const res = await fetch("/api/byok/status", { cache: "no-store" });
        const data = (await res.json()) as { configured?: boolean };
        if (isMountedRef.current && res.ok) {
          setAiAvailable(Boolean(data.configured));
        }
      } catch {
        if (isMountedRef.current) {
          setAiAvailable(false);
        }
      }
    })();
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadAiRecommendations = useCallback(async () => {
    if (!masterProfile) return;
    setLoadingRecommendations(true);
    setAiNotice(null);

    try {
      const results = await Promise.all(
        AI_SECTIONS.map(async (section) => {
          try {
            const res = await fetch("/api/ai-coach/section", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                section,
                jobId: targetJobKey ?? undefined,
                targetRole: jobRole,
                resumeProfileId: selectedProfileKey ?? undefined,
              }),
            });
            const data = (await res.json().catch(() => ({}))) as SectionCoachingResponse & {
              message?: string;
            };
            return res.ok
              ? { section, data }
              : {
                  section,
                  data: {
                    available: false,
                    failureReason: "provider_error" as const,
                    message: data.message ?? "AI Coach request failed.",
                  },
                };
          } catch {
            return {
              section,
              data: {
                available: false,
                failureReason: "provider_error" as const,
                message: "Network error while contacting AI Coach.",
              },
            };
          }
        }),
      );

      const notConfigured = results.every(
        (r) => !r.data.available && r.data.failureReason === "not_configured",
      );

      if (notConfigured) {
        setAiAvailable(false);
        setRecommendations(buildEvidenceRecommendations(masterProfile, activeTargetJob));
      } else {
        setAiAvailable(true);
        const recs: CoachRecommendation[] = [];
        const failed: string[] = [];
        for (const { section, data } of results) {
          const rec = data.recommendation;
          if (!data.available || !rec) {
            failed.push(section);
            continue;
          }
          const skillIds =
            section === "skills"
              ? masterProfile.skills
                  .filter((s) =>
                    rec.recommendedContent
                      .split(/[,\n]/)
                      .map((n) => n.replace(/^[-*•]\s*/, "").trim().toLowerCase())
                      .includes(s.name.trim().toLowerCase()),
                  )
                  .map((s) => s.id)
              : undefined;
          recs.push({
            id: `ai-${section}`,
            source: "ai",
            section,
            title: SECTION_TITLES[section],
            reasoning: rec.explanation,
            currentContent: currentSectionContent(section, masterProfile, selectedProfile),
            recommendedContent: rec.recommendedContent,
            selectedRecordIds: skillIds,
            appliesContent: true,
            status: "pending",
          });
        }
        if (recs.length > 0) {
          setRecommendations(recs);
        } else {
          setRecommendations(buildEvidenceRecommendations(masterProfile, activeTargetJob));
        }
        if (failed.length > 0) {
          setAiNotice(
            `AI Coach could not produce a usable recommendation for: ${failed.join(", ")}. Showing evidence-based recommendations where applicable.`,
          );
        }
      }
    } finally {
      setLoadingRecommendations(false);
    }
  }, [
    masterProfile,
    targetJobKey,
    jobRole,
    selectedProfileKey,
    activeTargetJob,
    selectedProfile,
  ]);

  const [applyingChanges, setApplyingChanges] = useState(false);
  const [applySuccessMessage, setApplySuccessMessage] = useState<string | null>(
    null,
  );
  const [applyErrorMessage, setApplyErrorMessage] = useState<string | null>(null);

  const handleAction = (
    id: string,
    action: "accepted" | "rejected" | "pending",
  ) => {
    setRecommendations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: action } : r)),
    );
  };

  // Accepted recommendations are applied by the API (shared LaTeX contract),
  // one section at a time. Only the Resume Profile changes; every failure is
  // reported instead of claiming success.
  const handleApplyAccepted = async () => {
    if (!selectedProfile) return;
    const accepted = recommendations.filter((r) => r.status === "accepted");
    if (accepted.length === 0) return;

    setApplyingChanges(true);
    setApplySuccessMessage(null);
    setApplyErrorMessage(null);

    const failures: string[] = [];
    let latestProfile: ResumeProfile | null = null;

    try {
      for (const rec of accepted) {
        try {
          const res = await fetch("/api/ai-coach/apply-section", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              resumeProfileId: selectedProfile.id,
              section: rec.section,
              content: rec.appliesContent ? rec.recommendedContent : undefined,
              selectedRecordIds: rec.selectedRecordIds,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            profile?: ResumeProfile;
            message?: string;
          };
          if (!res.ok) {
            failures.push(`${rec.section}: ${data.message ?? `HTTP ${String(res.status)}`}`);
          } else if (data.profile) {
            latestProfile = data.profile;
          }
        } catch {
          failures.push(`${rec.section}: network error`);
        }
      }

      const appliedCount = accepted.length - failures.length;
      if (latestProfile) {
        if (props.onUpdateProfile) {
          await props.onUpdateProfile(latestProfile);
        } else {
          const res = await fetch("/api/resume-profiles", { cache: "no-store" });
          if (res.ok) {
            setInternalProfiles((await res.json()) as ResumeProfile[]);
          }
        }
      }

      if (appliedCount > 0) {
        setApplySuccessMessage(
          `Applied ${String(appliedCount)} of ${String(accepted.length)} accepted change${accepted.length > 1 ? "s" : ""} to "${selectedProfile.name}". Master Career Profile unchanged.`,
        );
        setTimeout(() => setApplySuccessMessage(null), 5000);
      }
      if (failures.length > 0) {
        setApplyErrorMessage(`Not applied — ${failures.join("; ")}`);
      }
    } finally {
      setApplyingChanges(false);
    }
  };

  const acceptedCount = recommendations.filter((r) => r.status === "accepted").length;
  const rejectedCount = recommendations.filter((r) => r.status === "rejected").length;
  const pendingCount = recommendations.filter((r) => r.status === "pending").length;

  if (loadingInitial) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-muted">
        <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
        <span className="text-xs font-medium">Loading AI Coach…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="AI Coach"
        description="Suggestions for each part of your resume, based only on your profile. You approve every change."
      />

      {aiAvailable === false && (
        <div className="p-4 rounded-xl bg-coral-wash border border-coral-line flex items-center justify-between gap-4 flex-wrap text-xs">
          <div className="flex items-center gap-2.5">
            <Key className="w-4 h-4 text-coral-deep shrink-0" />
            <span className="text-coral-deep">
              <strong>Working without AI.</strong> These suggestions only reorder your skills and projects to suit the job. Add an AI key to get written suggestions.
            </span>
          </div>
          <Link
            href="/settings"
            className="text-brand-deep font-semibold underline hover:text-ink shrink-0"
          >
            Add an AI key
          </Link>
        </div>
      )}

      <div className="card flex flex-col gap-4 p-6">
        {/* Selectors: Target Resume & Target Job */}
        {masterProfile && (
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            {/* Target Job Selector (if available) */}
            {internalJobs.length > 0 && isSelfManaged && (
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-ink-soft">
                  Job
                </label>
                <select
                  value={activeTargetJob?.id ?? ""}
                  onChange={(e) => {
                    const found = internalJobs.find((j) => j.id === e.target.value) ?? null;
                    setInternalTargetJob(found);
                  }}
                  className="field sm:max-w-sm"
                >
                  {internalJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.company})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Target Profile Selector */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-ink-soft">
                Resume
              </label>
              <select
                value={selectedProfile?.id ?? ""}
                onChange={(e) => onSelectProfile(e.target.value)}
                className="field min-w-[200px]"
              >
                {resumeProfiles.length === 0 ? (
                  <option value="">No Resume Profile (Create in Studio)</option>
                ) : (
                  resumeProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.roleFocus ?? "General"})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        )}
      </div>

      {!masterProfile ? (
        <div className="flex flex-col items-center justify-center p-12 text-center card gap-3">
          <div className="w-14 h-14 rounded-2xl bg-mint-soft border border-mint-line/80 flex items-center justify-center text-brand-deep">
            <Bot className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-ink">Complete your profile first</h3>
          <p className="text-xs text-muted max-w-md text-center leading-relaxed">
            The coach only uses what&apos;s in your career profile, so it needs one to work from.
          </p>
          <div className="pt-2">
            <Link
              href="/career"
              className="btn btn-primary"
            >
              Open career profile
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Status Action Bar */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 card gap-3">
            <div className="flex items-center gap-3 text-xs flex-wrap">
              <span className="text-muted font-semibold">Your review</span>
              <span className="px-2 py-0.5 rounded-full bg-good-wash text-good border border-good-line font-bold">
                {acceptedCount} Accepted
              </span>
              <span className="px-2 py-0.5 rounded-full bg-danger-wash text-danger border border-danger-line font-bold">
                {rejectedCount} Rejected
              </span>
              <span className="px-2 py-0.5 rounded-full bg-coral-wash text-coral-deep border border-coral-line font-bold">
                {pendingCount} Pending
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {acceptedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    void handleApplyAccepted();
                  }}
                  disabled={applyingChanges}
                  className="btn btn-primary flex-1 sm:flex-none"
                >
                  <Check className="w-3.5 h-3.5" />
                  {applyingChanges
                    ? "Applying..."
                    : `Apply ${String(acceptedCount)} Accepted Change${acceptedCount > 1 ? "s" : ""}`}
                </button>
              )}

              {aiAvailable !== false && (
                <button
                  type="button"
                  onClick={() => {
                    void loadAiRecommendations();
                  }}
                  disabled={loadingRecommendations}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-mint-soft hover:bg-mint text-brand-deep text-xs font-semibold border border-mint-line transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loadingRecommendations ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-brand-deep" />
                  )}
                  {recommendations.some((r) => r.source === "ai")
                    ? "Refresh AI Tailoring"
                    : "Generate AI Tailoring"}
                </button>
              )}

              <button
                type="button"
                onClick={onNavigateToResumeStudio}
                className="btn btn-secondary"
              >
                <Eye className="w-3.5 h-3.5 text-brand-deep" />
                Preview in Studio
              </button>
            </div>
          </div>

          {applySuccessMessage && (
            <div className="p-4 rounded-xl bg-good-wash border border-good-line text-good text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-good flex-shrink-0" />
                <span>{applySuccessMessage}</span>
              </div>
              <button
                type="button"
                onClick={onNavigateToResumeStudio}
                className="underline font-bold text-brand-deep hover:text-ink ml-3 shrink-0 cursor-pointer"
              >
                View Rendered LaTeX Preview →
              </button>
            </div>
          )}

          {applyErrorMessage && (
            <div className="p-4 rounded-xl bg-danger-wash border border-danger-line text-danger text-xs">
              {applyErrorMessage}
            </div>
          )}

          {aiNotice && (
            <div className="p-4 rounded-xl bg-coral-wash border border-coral-line text-coral-deep text-xs">
              {aiNotice}
            </div>
          )}

          {loadingRecommendations ? (
            <div className="flex items-center justify-center gap-2 p-8 card text-xs text-muted">
              <Loader2 className="w-4 h-4 animate-spin text-brand-deep" />
              Preparing section recommendations…
            </div>
          ) : recommendations.length === 0 ? (
            <div className="p-8 card text-center text-xs text-muted">
              {aiAvailable === false
                ? "No evidence-based suggestions for this target: none of your recorded skills or project technologies appear in the selected job."
                : "No recommendations are available right now."}
            </div>
          ) : null}

          {/* Section Recommendations List */}
          <div className="grid grid-cols-1 gap-4">
            {recommendations.map((rec) => {
              const isAccepted = rec.status === "accepted";
              const isRejected = rec.status === "rejected";

              return (
                <div
                  key={rec.id}
                  className={`p-5 rounded-xl border transition-all ${
                    isAccepted
                      ? "bg-good-wash/40 border-good-line"
                      : isRejected
                        ? "bg-canvas border-line opacity-60"
                        : "bg-white border-line/80 hover:border-line-strong"
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3 pb-3 border-b border-line">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-2xs font-bold bg-mint-soft text-brand-deep border border-mint-line/80">
                        {rec.section}
                      </span>
                      <h4 className="font-bold text-ink text-sm">
                        {rec.title}
                      </h4>
                      <span className="text-2xs px-2 py-0.5 rounded-full bg-sunken text-ink-soft border border-line font-medium">
                        {rec.source === "ai" ? "AI suggestion" : "From your profile"}
                      </span>
                      {rec.confidenceScore !== undefined && (
                        <span className="text-2xs px-2 py-0.5 rounded-full bg-sunken text-ink-soft border border-line font-medium">
                          {String(Math.round(rec.confidenceScore * 100))}% Match Confidence
                        </span>
                      )}
                    </div>

                    {/* Independent Accept / Reject Controls */}
                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleAction(rec.id, "accepted")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          isAccepted
                            ? "bg-good text-white "
                            : "bg-white hover:bg-good-wash text-good border border-good-line "
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {isAccepted ? "Accepted" : "Accept"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAction(rec.id, "rejected")}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          isRejected
                            ? "bg-danger text-white "
                            : "bg-white hover:bg-danger-wash text-danger border border-danger-line "
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        {isRejected ? "Rejected" : "Reject"}
                      </button>

                      {(isAccepted || isRejected) && (
                        <button
                          type="button"
                          onClick={() => handleAction(rec.id, "pending")}
                          title="Reset decision"
                          className="p-1.5 rounded-lg bg-white text-muted hover:text-ink hover:bg-canvas border border-line transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Reasoning */}
                  <p className="text-xs text-ink-soft mb-4 leading-relaxed flex items-start gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-brand-deep shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-brand-deep">Why:</strong>{" "}
                      {rec.reasoning}
                    </span>
                  </p>

                  {/* Comparison diff view */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-canvas border border-line space-y-1">
                      <span className="text-2xs font-bold text-muted">
                        Now
                      </span>
                      <p className="text-ink-soft font-mono text-2xs whitespace-pre-wrap leading-relaxed">
                        {rec.currentContent ?? "(empty)"}
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-mint-soft/60 border border-mint-line space-y-1">
                      <span className="text-2xs font-bold text-brand-deep">
                        Suggested
                      </span>
                      <p className="text-ink font-mono text-2xs whitespace-pre-wrap leading-relaxed font-semibold">
                        {rec.recommendedContent}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
