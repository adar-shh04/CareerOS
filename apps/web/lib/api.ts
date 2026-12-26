import type {
  AiCoachAnalysisResponse,
  AnalyzeRoleRequest,
  ApplicationJobSummary,
  ApplicationRecord,
  ApplicationStats,
  ApplicationStatus,
  ApplicationStatusHistoryRecord,
  ApplySectionRecommendationRequest,
  AuthSession,
  ByokCredentialSummary,
  CareerHandbookResponse,
  CreateApplicationInput,
  CreateResumeVersionInput,
  CreateResumeVersionRevisionInput,
  JobAnalysisResult,
  JobMatchingWeights,
  JobOpportunity,
  MarkAppliedInput,
  MarketIntelligenceResponse,
  MasterCareerProfile,
  MasterCareerProfileInput,
  OnboardingProfileInput,
  ResumeProfile,
  ResumeProfileInput,
  ResumeSelectionReview,
  ResumeVersion,
  SectionCoachingRequest,
  SectionCoachingResponse,
  UpdateApplicationInput,
  WorkspaceJobStatus,
  WorkspaceOverview,
} from "@repo/types";

import { getApiBaseUrl } from "./config";

export class ApiError extends Error {
  readonly status: number;
  readonly error?: string;
  readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    error?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.error = error;
    this.details = details;
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    | T
    | { message?: string | string[]; error?: string; details?: unknown }
    | null;

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
        payload !== null &&
        "message" in payload &&
        payload.message
        ? Array.isArray(payload.message)
          ? payload.message.join(", ")
          : payload.message
        : "Request failed";
    const errorType =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : undefined;
    const details =
      typeof payload === "object" && payload !== null && "details" in payload
        ? payload.details
        : undefined;
    throw new ApiError(message, response.status, errorType, details);
  }

  return payload as T;
}

export async function completeOnboarding(
  sessionCookie: string,
  input: OnboardingProfileInput,
): Promise<AuthSession> {
  const response = await fetch(
    `${getApiBaseUrl()}/workspaces/onboarding/complete`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<AuthSession>(response);
}

function getWorkspacePath(workspaceId: string): string {
  const wsId = workspaceId && workspaceId.trim() !== "" ? workspaceId.trim() : "current";
  return `${getApiBaseUrl()}/workspaces/${wsId}`;
}

export async function fetchByokStatus(
  sessionCookie: string,
  workspaceId: string,
): Promise<ByokCredentialSummary[]> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/byok`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<ByokCredentialSummary[]>(response);
}

export async function storeByokCredential(
  sessionCookie: string,
  workspaceId: string,
  input: { provider: string; apiKey: string },
): Promise<unknown> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/byok`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse(response);
}

/* ── Master Career Profile API ────────────────────────────────────────── */

export async function fetchCareerProfile(
  sessionCookie: string,
  workspaceId: string,
): Promise<MasterCareerProfile> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/career-profile`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<MasterCareerProfile>(response);
}

export async function saveCareerProfile(
  sessionCookie: string,
  workspaceId: string,
  input: MasterCareerProfileInput,
): Promise<MasterCareerProfile> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/career-profile`,
    {
      method: "PUT",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<MasterCareerProfile>(response);
}

/* ── Resume Profiles & Versions API ───────────────────────────────────── */

export async function listResumeProfiles(
  sessionCookie: string,
  workspaceId: string,
): Promise<ResumeProfile[]> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<ResumeProfile[]>(response);
}

export async function createResumeProfile(
  sessionCookie: string,
  workspaceId: string,
  input: ResumeProfileInput,
): Promise<ResumeProfile> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<ResumeProfile>(response);
}

export async function fetchResumeProfile(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
): Promise<ResumeProfile> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<ResumeProfile>(response);
}

export async function updateResumeProfile(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
  input: ResumeProfileInput,
): Promise<ResumeProfile> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}`,
    {
      method: "PUT",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<ResumeProfile>(response);
}

export async function deleteResumeProfile(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
): Promise<{ deleted: boolean }> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}`,
    {
      method: "DELETE",
      headers: {
        Cookie: sessionCookie,
      },
    },
  );

  return parseResponse<{ deleted: boolean }>(response);
}

export async function listResumeVersions(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
): Promise<ResumeVersion[]> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}/versions`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<ResumeVersion[]>(response);
}

export async function createResumeVersion(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
  input: CreateResumeVersionInput,
): Promise<ResumeVersion> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}/versions`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<ResumeVersion>(response);
}

export async function fetchResumeVersion(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
  versionId: string,
): Promise<ResumeVersion> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}/versions/${versionId}`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<ResumeVersion>(response);
}

export async function fetchResumeVersionSelectionReview(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
  versionId: string,
): Promise<ResumeSelectionReview> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}/versions/${versionId}/selection-review`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<ResumeSelectionReview>(response);
}

export async function createResumeVersionRevision(
  sessionCookie: string,
  workspaceId: string,
  profileId: string,
  versionId: string,
  input: CreateResumeVersionRevisionInput,
): Promise<ResumeVersion> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/${profileId}/versions/${versionId}/revisions`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<ResumeVersion>(response);
}

export async function importLatexResume(
  sessionCookie: string,
  workspaceId: string,
  input: { name?: string; latexCode: string },
): Promise<{ profile: ResumeProfile; parsedData: MasterCareerProfileInput }> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/import-latex`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<{ profile: ResumeProfile; parsedData: MasterCareerProfileInput }>(response);
}

/* ── Job Board API ─────────────────────────────────────────────────────── */

export interface ListJobsParams {
  query?: string;
  remoteOnly?: boolean;
  skill?: string;
  /** Only jobs this workspace saved (applied server-side to the whole catalog). */
  savedOnly?: boolean;
  /** Exclude jobs this workspace dismissed (server-side). */
  hideDismissed?: boolean;
  limit?: number;
  offset?: number;
}

export async function listJobs(
  sessionCookie: string,
  workspaceId: string,
  params: ListJobsParams = {},
): Promise<JobOpportunity[]> {
  const qs = new URLSearchParams();
  if (params.query) qs.set("query", params.query);
  if (params.remoteOnly) qs.set("remoteOnly", "true");
  if (params.skill) qs.set("skill", params.skill);
  if (params.savedOnly) qs.set("savedOnly", "true");
  if (params.hideDismissed) qs.set("hideDismissed", "true");
  if (params.limit != null) qs.set("limit", String(params.limit));
  if (params.offset != null) qs.set("offset", String(params.offset));
  const search = qs.toString() ? `?${qs.toString()}` : "";

  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs${search}`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<JobOpportunity[]>(response);
}

/** Job Detail: the job enriched with this workspace's match and state. */
export async function getJob(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
): Promise<JobOpportunity> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<JobOpportunity>(response);
}

export interface CreateManualJobInput {
  title: string;
  company: string;
  description: string;
  location?: string;
  isRemote?: boolean;
  salaryRange?: string;
  sourceUrl?: string;
}

/** Add a job the user pasted in (private to the workspace). */
export async function createManualJob(
  sessionCookie: string,
  workspaceId: string,
  input: CreateManualJobInput,
): Promise<CreateManualJobResult> {
  const response = await fetch(`${getWorkspacePath(workspaceId)}/jobs`, {
    method: "POST",
    headers: {
      Cookie: sessionCookie,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  return parseResponse<CreateManualJobResult>(response);
}

/** duplicate = the workspace already had this posting; nothing was created. */
export interface CreateManualJobResult {
  job: JobOpportunity;
  duplicate: boolean;
}

/** Draft fields read from a public posting; nothing is saved. */
export interface ImportedJobDraft {
  title: string;
  company: string;
  location?: string;
  isRemote: boolean;
  salaryRange?: string;
  description: string;
  sourceUrl: string;
}

/** Read a public job URL into draft form fields (the user reviews and submits). */
export async function importJobFromUrl(
  sessionCookie: string,
  workspaceId: string,
  url: string,
): Promise<ImportedJobDraft> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/import-url`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url }),
    },
  );
  return parseResponse<ImportedJobDraft>(response);
}

export async function ingestJobs(
  sessionCookie: string,
  workspaceId: string,
  params?: { query?: string; location?: string; limit?: number; source?: string },
): Promise<{
  source: string;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  jobs: JobOpportunity[];
}> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/ingest`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params ?? {}),
    },
  );

  return parseResponse<{
    source: string;
    fetchedCount: number;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
    jobs: JobOpportunity[];
  }>(response);
}

export async function triggerJobMatch(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
  options?: { resumeProfileId?: string; weights?: Partial<JobMatchingWeights> },
): Promise<JobOpportunity> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/match`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(options ?? {}),
    },
  );

  return parseResponse<JobOpportunity>(response);
}

export async function createTargetedResumeForJob(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
  options?: { resumeProfileId?: string },
): Promise<{
  version: ResumeVersion;
  analysis: JobAnalysisResult;
  profile: ResumeProfile;
 }> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/targeted-resume`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(options ?? {}),
    },
  );

  return parseResponse<{
    version: ResumeVersion;
    analysis: JobAnalysisResult;
    profile: ResumeProfile;
  }>(response);
}

export async function fetchJobAnalysis(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
): Promise<JobAnalysisResult> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/analysis`,
    {
      headers: {
        Cookie: sessionCookie,
      },
      cache: "no-store",
    },
  );

  return parseResponse<JobAnalysisResult>(response);
}

export async function saveJob(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
): Promise<JobOpportunity> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/save`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
    },
  );

  return parseResponse<JobOpportunity>(response);
}

export async function dismissJob(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
): Promise<JobOpportunity> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/dismiss`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
    },
  );

  return parseResponse<JobOpportunity>(response);
}

export async function restoreJob(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
): Promise<JobOpportunity> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/restore`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
    },
  );

  return parseResponse<JobOpportunity>(response);
}

export async function updateJobState(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
  input: {
    status?: WorkspaceJobStatus;
    isSaved?: boolean;
    isDismissed?: boolean;
    notes?: string;
    appliedAt?: string;
  },
): Promise<JobOpportunity> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/jobs/${jobId}/state`,
    {
      method: "PATCH",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<JobOpportunity>(response);
}

/* ── Resume Parsing & Import API ───────────────────────────────────────── */

export async function parseResume(
  sessionCookie: string,
  workspaceId: string,
  input:
    | FormData
    | {
        resumeText?: string;
        fileBase64?: string;
        fileName?: string;
        mimeType?: string;
      },
): Promise<MasterCareerProfileInput> {
  const isFormData =
    typeof FormData !== "undefined" && input instanceof FormData;

  const headers: Record<string, string> = {
    Cookie: sessionCookie,
  };

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/resume-profiles/parse`,
    {
      method: "POST",
      headers,
      body: isFormData ? input : JSON.stringify(input),
    },
  );

  return parseResponse<MasterCareerProfileInput>(response);
}

/* ── Application Tracking API ──────────────────────────────────────────── */

export type TrackedApplication = ApplicationRecord<string>;
export type ApplicationStatusHistory = ApplicationStatusHistoryRecord<string>;
export type {
  ApplicationJobSummary,
  ApplicationRecord,
  ApplicationStats,
  ApplicationStatus,
  ApplicationStatusHistoryRecord,
  CreateApplicationInput,
  MarkAppliedInput,
  UpdateApplicationInput,
};

export async function fetchApplications(
  sessionCookie: string,
  workspaceId: string,
): Promise<TrackedApplication[]> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<TrackedApplication[]>(response);
}

export async function fetchApplication(
  sessionCookie: string,
  workspaceId: string,
  applicationId: string,
): Promise<TrackedApplication> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications/${applicationId}`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<TrackedApplication>(response);
}

export async function fetchApplicationsStats(
  sessionCookie: string,
  workspaceId: string,
): Promise<ApplicationStats> {
  // Derive stats client-side from applications list to avoid a separate endpoint
  const apps = await fetchApplications(sessionCookie, workspaceId);
  return {
    total: apps.length,
    saved: apps.filter((a) => a.status === "saved").length,
    applied: apps.filter((a) => a.status === "applied").length,
    interviewing: apps.filter(
      (a) => a.status === "screening" || a.status === "interview",
    ).length,
    offers: apps.filter((a) => a.status === "offer").length,
  };
}

export async function trackApplication(
  sessionCookie: string,
  workspaceId: string,
  jobId: string,
  status: string,
  resumeProfileId?: string | null,
): Promise<TrackedApplication> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jobId,
        status,
        ...(resumeProfileId ? { resumeProfileId } : {}),
      }),
    },
  );

  return parseResponse<TrackedApplication>(response);
}

export async function updateApplicationState(
  sessionCookie: string,
  workspaceId: string,
  applicationId: string,
  input: {
    status?: string;
    notes?: string;
    appliedAt?: string | null;
    followUpAt?: string | null;
    deadlineAt?: string | null;
    resumeProfileId?: string | null;
  },
): Promise<TrackedApplication> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications/${applicationId}`,
    {
      method: "PATCH",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<TrackedApplication>(response);
}

/** Drop an application into a board column, before another card or at the end. */
export async function moveApplication(
  sessionCookie: string,
  workspaceId: string,
  applicationId: string,
  input: { status?: string; beforeId?: string | null },
): Promise<TrackedApplication> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications/${applicationId}/move`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );

  return parseResponse<TrackedApplication>(response);
}

/** What each console area holds and what last happened there. */
export async function fetchWorkspaceOverview(
  sessionCookie: string,
  workspaceId: string,
): Promise<WorkspaceOverview> {
  const response = await fetch(`${getWorkspacePath(workspaceId)}/overview`, {
    headers: { Cookie: sessionCookie },
    cache: "no-store",
  });

  return parseResponse<WorkspaceOverview>(response);
}

/** Gmail tracking and job emails. `path` is below the workspace. */
export async function workspaceRequest<T>(
  sessionCookie: string,
  workspaceId: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${getWorkspacePath(workspaceId)}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Cookie: sessionCookie,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });

  return parseResponse<T>(response);
}

export async function deleteApplication(
  sessionCookie: string,
  workspaceId: string,
  applicationId: string,
): Promise<void> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications/${applicationId}`,
    {
      method: "DELETE",
      headers: { Cookie: sessionCookie },
    },
  );

  if (!response.ok && response.status !== 204) {
    await parseResponse<unknown>(response);
  }
}

export async function fetchApplicationHistory(
  sessionCookie: string,
  workspaceId: string,
  applicationId: string,
): Promise<ApplicationStatusHistory[]> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/applications/${applicationId}/history`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<ApplicationStatusHistory[]>(response);
}

/* ── Insights API ──────────────────────────────────────────────────────── */

export async function fetchMarketIntelligence(
  sessionCookie: string,
  workspaceId: string,
): Promise<MarketIntelligenceResponse> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/insights/market`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<MarketIntelligenceResponse>(response);
}

export async function fetchCareerHandbook(
  sessionCookie: string,
  workspaceId: string,
): Promise<CareerHandbookResponse> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/insights/handbook`,
    {
      headers: { Cookie: sessionCookie },
      cache: "no-store",
    },
  );

  return parseResponse<CareerHandbookResponse>(response);
}

/* ── AI Coach API ──────────────────────────────────────────────────────── */

export async function analyzeAiCoachRole(
  sessionCookie: string,
  workspaceId: string,
  body?: AnalyzeRoleRequest,
): Promise<AiCoachAnalysisResponse> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/ai-coach/analyze`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body ?? {}),
    },
  );

  return parseResponse<AiCoachAnalysisResponse>(response);
}

export async function coachAiCoachSection(
  sessionCookie: string,
  workspaceId: string,
  body: SectionCoachingRequest,
): Promise<SectionCoachingResponse> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/ai-coach/section`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  return parseResponse<SectionCoachingResponse>(response);
}

export async function applyAiCoachSection(
  sessionCookie: string,
  workspaceId: string,
  body: ApplySectionRecommendationRequest,
): Promise<{ success: boolean; profile: ResumeProfile }> {
  const response = await fetch(
    `${getWorkspacePath(workspaceId)}/ai-coach/apply-section`,
    {
      method: "POST",
      headers: {
        Cookie: sessionCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  return parseResponse<{ success: boolean; profile: ResumeProfile }>(response);
}