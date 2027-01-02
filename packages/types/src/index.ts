export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
}

export interface AuthWorkspace {
  id: string;
  name: string;
  slug: string;
}

export interface AuthSession {
  user: AuthUser;
  workspace: AuthWorkspace;
  needsOnboarding: boolean;
}

export type ByokProvider = "openai" | "anthropic" | "google" | "mistral";

export interface ByokCredentialSummary {
  provider: ByokProvider;
  configured: boolean;
  maskedKey: string | null;
  updatedAt: string;
}

/* ── Canonical Master Career Profile Types ────────────────────────────── */

export type CareerProfileSource =
  | "user-entered"
  | "resume-import"
  | "portfolio-import"
  | "github-import";

export interface CareerRecord {
  id: string;
  source?: CareerProfileSource;
  sourceReference?: string;
}

export interface CareerLink extends CareerRecord {
  label: string;
  url: string;
}

export interface CareerIdentity {
  fullName: string;
  headline?: string;
  location?: string;
  email?: string;
}

export interface EducationEntry extends CareerRecord {
  institution: string;
  degree?: string;
  fieldOfStudy?: string;
  startDate?: string;
  endDate?: string;
  highlights?: string[];
}

export interface ExperienceEntry extends CareerRecord {
  company: string;
  title: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  bullets?: string[];
  technologies?: string[];
}

export interface ProjectEntry extends CareerRecord {
  name: string;
  description?: string;
  url?: string;
  repositoryUrl?: string;
  bullets?: string[];
  technologies?: string[];
}

export interface AchievementEntry extends CareerRecord {
  title: string;
  description?: string;
  date?: string;
}

export interface SkillEntry extends CareerRecord {
  name: string;
  category?: string;
  proficiency?: "foundational" | "working" | "advanced" | "expert";
}

export interface TechnologyEntry extends CareerRecord {
  name: string;
  category?: string;
}

export interface PublicationEntry extends CareerRecord {
  title: string;
  publisher?: string;
  date?: string;
  url?: string;
}

export interface HackathonEntry extends CareerRecord {
  name: string;
  organizer?: string;
  date?: string;
  achievement?: string;
}

export interface CertificationEntry extends CareerRecord {
  name: string;
  issuer?: string;
  issueDate?: string;
  expirationDate?: string;
  credentialUrl?: string;
}

export interface MasterCareerProfileInput {
  identity: CareerIdentity;
  education?: EducationEntry[];
  experiences?: ExperienceEntry[];
  projects?: ProjectEntry[];
  achievements?: AchievementEntry[];
  skills?: SkillEntry[];
  technologies?: TechnologyEntry[];
  publications?: PublicationEntry[];
  hackathons?: HackathonEntry[];
  certifications?: CertificationEntry[];
  links?: CareerLink[];
}

export interface MasterCareerProfile extends MasterCareerProfileInput {
  id: string;
  workspaceId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  education: EducationEntry[];
  experiences: ExperienceEntry[];
  projects: ProjectEntry[];
  achievements: AchievementEntry[];
  skills: SkillEntry[];
  technologies: TechnologyEntry[];
  publications: PublicationEntry[];
  hackathons: HackathonEntry[];
  certifications: CertificationEntry[];
  links: CareerLink[];
}

/* ── Resume Profiles & Version Types ──────────────────────────────────── */

export type ResumeSection =
  | "identity"
  | "summary"
  | "experience"
  | "projects"
  | "education"
  | "skills"
  | "technologies"
  | "achievements"
  | "certifications"
  | "publications"
  | "hackathons"
  | "links";

export type ResumeOutputFormat = "html" | "latex" | "pdf";
export type HighlightEmphasis = "primary" | "secondary";

export interface HighlightRule {
  recordId: string;
  emphasis?: HighlightEmphasis;
  keywordHints?: string[];
}

export interface ResumeProfileInput {
  name: string;
  roleFocus?: string;
  visibleSections?: ResumeSection[];
  sectionOrder?: ResumeSection[];
  summaryGuidance?: string;
  highlightRules?: HighlightRule[];
  priorityProjectIds?: string[];
  prioritySkillIds?: string[];
  priorityExperienceIds?: string[];
  priorityAchievementIds?: string[];
  priorityCertificationIds?: string[];
  templateId?: string;
  styleSettings?: Record<string, unknown>;
  latexSource?: string;
}

export interface ResumeProfile extends ResumeProfileInput {
  id: string;
  workspaceId: string;
  visibleSections: ResumeSection[];
  sectionOrder: ResumeSection[];
  highlightRules: HighlightRule[];
  priorityProjectIds: string[];
  prioritySkillIds: string[];
  priorityExperienceIds: string[];
  priorityAchievementIds: string[];
  priorityCertificationIds: string[];
  styleSettings: Record<string, unknown>;
  latexSource?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SelectedRecordIds {
  projectIds: string[];
  skillIds: string[];
  experienceIds: string[];
  achievementIds: string[];
  certificationIds: string[];
}

export interface CreateResumeVersionInput {
  targetCompany?: string;
  targetRole?: string;
  outputFormat?: ResumeOutputFormat;
  templateVersion?: string;
  jobAnalysisEvidence?: Record<string, unknown>;
  matchResult?: Record<string, unknown>;
  confidence?: number;
  explanation?: string;
  artifactMetadata?: Record<string, unknown>;
}

export interface ResumeVersion {
  id: string;
  workspaceId: string;
  resumeProfileId: string;
  targetCompany?: string;
  targetRole?: string;
  masterProfileSnapshot: MasterCareerProfile;
  selectedRecordIds: SelectedRecordIds;
  templateVersion?: string;
  outputFormat: ResumeOutputFormat;
  jobAnalysisEvidence?: Record<string, unknown>;
  matchResult?: Record<string, unknown>;
  confidence?: number;
  explanation?: string;
  artifactMetadata?: Record<string, unknown>;
  /**
   * The resume document exactly as it existed when this version was created.
   * Absent on versions created before documents were captured: those must be
   * rendered from the version's own frozen data, never from the current
   * Resume Profile.
   */
  document?: ResumeVersionDocument;
  createdAt: string;
}

/* ── Resume version documents & selection review (T-04) ───────────────────
 * Three things are kept apart on purpose:
 *   1. in the Master Career Profile: a record exists (version snapshot);
 *   2. selected for the resume: `selectedRecordIds`, read through
 *      `document.selectionMode`;
 *   3. represented in the document: what the generator actually emitted
 *      (`document.representedRecordIds`), unknown for custom LaTeX.
 * Selecting a record does not prove its content reached the document. */

/**
 * - prioritized: every record is in the document; the selected ids only move
 *   records first. This is what versions without a stored mode mean.
 * - included: only the selected records are in the document.
 */
export type ResumeSelectionMode = "prioritized" | "included";

/**
 * - generated: CareerOS's standard template filled from the profile data.
 * - custom_preserved: the profile's own LaTeX copied verbatim; a record
 *   selection cannot reliably change it.
 */
export type ResumeDocumentKind = "generated" | "custom_preserved";

export interface ResumeVersionDocument {
  latexSource: string;
  kind: ResumeDocumentKind;
  selectionMode: ResumeSelectionMode;
  /**
   * Records the generator emitted (observed, not assumed). Absent when the
   * source is custom: whether a record reached the document is then unknown.
   */
  representedRecordIds?: SelectedRecordIds;
  /** Summary guidance used for a generated document, so a revision keeps it. */
  summaryGuidance?: string;
  createdFrom: "targeted_resume" | "manual" | "revision";
  /** For a revision: the version it was derived from (never modified). */
  basedOnVersionId?: string;
}

export type SelectionReviewSectionKind =
  | "experiences"
  | "projects"
  | "skills"
  | "certifications"
  | "achievements";

export interface SelectionReviewRecord {
  id: string;
  label: string;
  /** Short context line, e.g. dates or issuer. */
  detail?: string;
  /** In the version's current selection (see mode on the review). */
  included: boolean;
  /** Moved first in a "prioritized" version. */
  prioritized: boolean;
  /**
   * The deterministic recommendation for this posting: true = include,
   * false = a reason to leave it out, null = no signal either way (kept).
   * Null whenever there is no job context.
   */
  recommended: boolean | null;
  /** Why, in plain words; always present when recommended is not null. */
  reasons: string[];
  /** Job terms this record lists (canonical identity), for explanation. */
  matchedTerms: { term: string; importance: "required" | "preferred" }[];
  /** Whether the document actually contains it; null when unknown (custom). */
  representedInDocument: boolean | null;
}

export interface SelectionReviewSection {
  kind: SelectionReviewSectionKind;
  label: string;
  /** False when the standard template does not render this kind at all. */
  renderedByTemplate: boolean;
  records: SelectionReviewRecord[];
}

export type SelectionReviewDocumentStatus =
  | "generated"
  | "custom_preserved"
  | "not_captured";

export interface ResumeSelectionReview {
  versionId: string;
  resumeProfileId: string;
  targetCompany?: string;
  targetRole?: string;
  selectionMode: ResumeSelectionMode;
  document: {
    status: SelectionReviewDocumentStatus;
    /**
     * Whether saving a changed selection changes the document by default.
     * False for custom LaTeX: the revised version then keeps the source as it
     * is unless the user explicitly asks for the standard template.
     */
    selectionChangesDocument: boolean;
    /** Plain-language limitation to show the user, when there is one. */
    limitation?: string;
  };
  /** True when the version carries a job analysis to recommend against. */
  recommendationsAvailable: boolean;
  sections: SelectionReviewSection[];
}

/** Body of POST .../versions/:versionId/revisions. */
export interface CreateResumeVersionRevisionInput {
  selectedRecordIds: SelectedRecordIds;
  /**
   * auto: regenerate when the base document is generated or not captured, keep
   * custom LaTeX verbatim. generate: explicitly use the standard template.
   */
  documentMode?: "auto" | "generate";
}

/* ── Canonical Job Domain Types ───────────────────────────────────────── */

export interface ExperienceRequirements {
  minYears?: number;
  maxYears?: number;
  text?: string;
}

/** Canonical job record ingested from a source adapter. Not workspace-owned;
 * shared across workspaces. Workspace-specific concerns live in WorkspaceJobState. */
export interface CanonicalJob {
  id: string;
  externalId?: string;
  fingerprint?: string;
  /** Identifier for the source adapter that produced this job (e.g. "manual", "linkedin-apify"). */
  source: string;
  sourceUrl?: string;
  company: string;
  title: string;
  location: string;
  isRemote: boolean;
  remotePolicy?: "REMOTE" | "HYBRID" | "ONSITE";
  /** Normalized seniority persisted at ingestion. Absent = not stated / unknown. */
  seniority?: string;
  /** Normalized experience requirement persisted at ingestion. Absent = not stated. */
  experienceRequirements?: ExperienceRequirements;
  /**
   * True when the job went through the normalization pipeline, so an absent
   * seniority/experienceRequirements means "not stated" rather than "legacy job
   * never normalized".
   */
  isNormalized?: boolean;
  employmentType?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryRange?: string;
  description?: string;
  requiredSkills: string[];
  preferredSkills: string[];
  postedAt?: string;
  expiresAt?: string;
  /** ISO codes. On-site: where the job is. Remote: who may apply. Empty = not known. */
  countries?: string[];
  /** Remote and open to applicants from any country. */
  worldwide?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Workspace-specific interaction state for a canonical job.
 * Separated from the canonical record to preserve multi-tenancy boundaries. */
/**
 * Derived Job Radar status (never set directly):
 * "applied" if the workspace's Application is in an applied stage, else
 * "dismissed" / "saved" from the isDismissed / isSaved flags, else "discovered".
 * Pipeline stages (interview, offer, …) live on the Application only.
 */
export type WorkspaceJobStatus =
  | "discovered"
  | "saved"
  | "applied"
  | "dismissed";

export interface WorkspaceJobState {
  id: string;
  workspaceId: string;
  jobId: string;
  status: WorkspaceJobStatus;
  isSaved: boolean;
  isDismissed: boolean;
  notes?: string;
  appliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Per-dimension raw scores (0–1 range each).
 * Weights used to combine them are configurable — see JobMatchingWeights. */
export interface JobMatchDimensionScores {
  skill: number;
  role: number;
  experience: number;
  location: number;
  seniority: number;
}

/** Concrete evidence backing the deterministic match — used in explanations. */
export interface JobMatchEvidence {
  /** Required skills the profile has. */
  matchedSkills: string[];
  /** Required skills the profile does not have. */
  missingSkills: string[];
  /** Preferred skills the profile has. */
  matchedPreferredSkills: string[];
  /** Preferred skills the profile does not have (absent on legacy matches). */
  missingPreferredSkills?: string[];
  profileSkillCount: number;
  requiredSkillCount: number;
  experienceYears: number;
  /** Job seniority used for scoring and where it came from. */
  jobSeniority?: string;
  jobSenioritySource?: "normalized" | "inferred_from_title" | "unknown";
  /** Years of experience the job requires and where it came from. */
  requiredYears?: number;
  requiredYearsSource?: "normalized" | "unknown";
  /**
   * Term-by-term keyword coverage with evidence locations (matcher v3+).
   * Absent on matches computed before it existed.
   */
  coverage?: JobKeywordCoverage;
}

/* ── Keyword coverage & evidence (deterministic, no AI) ───────────────────
 * "Job keyword coverage" is NOT an ATS score. It states, term by term, which
 * skills a posting lists and what in the Master Career Profile supports them.
 * Terms are compared by canonical skill identity (never by substring), and
 * evidence is only ever a reference to an existing profile record. A missing
 * term is a gap to report, never something to invent. */

/** Where a term is supported in the Master Career Profile. */
export type EvidenceReferenceKind =
  | "skill"
  | "technology"
  | "experience"
  | "project";

export interface EvidenceReference {
  kind: EvidenceReferenceKind;
  /** Id of the career record (stable, so a resume selection can point at it). */
  recordId: string;
  /** Human label: skill name, "Title at Company", or project name. */
  label: string;
}

/**
 * - evidenced: at least one experience or project lists the term.
 * - listed_only: the term is only in the skills/technologies lists, with no
 *   experience or project backing it. The evidence is unclear, so say so.
 * - missing: nothing in the profile lists it.
 */
export type KeywordCoverageStatus = "evidenced" | "listed_only" | "missing";

/** How the report groups terms; derived from a fixed dictionary, not a model. */
export type KeywordCoverageGroup =
  | "technical_skills"
  | "tools_frameworks"
  | "domain_knowledge";

export interface KeywordCoverageTerm {
  /** Display name (canonical spelling when the term is known). */
  term: string;
  /** Canonical identity used for every comparison. */
  key: string;
  importance: "required" | "preferred";
  group: KeywordCoverageGroup;
  status: KeywordCoverageStatus;
  /** Every profile record that supports the term (empty when missing). */
  evidence: EvidenceReference[];
  /**
   * Whether supporting evidence is part of the resume profile's current
   * selection. Absent when the match was not scored against a resume profile.
   * A skill can exist in the Master Career Profile without being selected.
   */
  selectedForResume?: boolean;
}

export interface KeywordCoverageSummary {
  /** Distinct terms the posting lists at this importance. */
  total: number;
  /** In the profile at all: evidenced + listed_only (matches the matcher). */
  matched: number;
  evidenced: number;
  listedOnly: number;
  missing: number;
  /** matched / total as 0-100, or null when the posting lists none. */
  percent: number | null;
}

export interface JobKeywordCoverage {
  required: KeywordCoverageSummary;
  preferred: KeywordCoverageSummary;
  terms: KeywordCoverageTerm[];
}

/** Persisted match result for a job × workspace × resume-profile combination.
 * The unique index is (workspaceId, jobId, resumeProfileId). */
export interface JobMatchResult {
  id: string;
  jobId: string;
  workspaceId: string;
  /** Null/absent means the match was against the raw MasterCareerProfile, not a specific ResumeProfile. */
  resumeProfileId?: string;
  overallScore: number;
  dimensionScores: JobMatchDimensionScores;
  matchedSkills: string[];
  missingSkills: string[];
  /** 0–1 confidence derived from profile completeness and data coverage. */
  confidence: number;
  /** Human-readable explanation derived deterministically from profile + job data. Never LLM-generated here. */
  explanation: string;
  evidence: JobMatchEvidence;
  profileVersion?: number;
  createdAt: string;
  updatedAt: string;
}

/** Configurable scoring weights for the deterministic matching engine.
 * Values should sum to 1.0. Adjust per-workspace or globally via config. */
export interface JobMatchingWeights {
  skill: number;
  role: number;
  experience: number;
  location: number;
  seniority: number;
}

/** Sensible defaults: skills dominate (40%), role is second (25%), then experience, location, seniority. */
export const DEFAULT_MATCHING_WEIGHTS: JobMatchingWeights = {
  skill: 0.4,
  role: 0.25,
  experience: 0.2,
  location: 0.1,
  seniority: 0.05,
};

/** Enriched UI representation of a job returned to the frontend.
 * Canonical job data merged with workspace interaction state and match result. */
export interface JobOpportunity {
  id: string;
  title: string;
  company: string;
  location: string;
  isRemote: boolean;
  remotePolicy?: string;
  seniority?: string;
  experienceRequirements?: ExperienceRequirements;
  employmentType?: string;
  salaryRange?: string;
  description?: string;
  requiredSkills: string[];
  preferredSkills: string[];
  postedAt?: string;
  source: string;
  sourceUrl?: string;
  /** The job is in a country the person said they would need a visa for. */
  needsVisa?: boolean;
  /** Legacy/convenience fields populated from match result for UI rendering */
  matchScore?: number;
  whyFits?: string;
  missingSkills?: string[];
  matchEvidence?: {
    skillScore: number;
    roleScore: number;
    experienceScore: number;
    locationScore: number;
    seniorityScore: number;
    matchedSkills: string[];
    missingSkills: string[];
    reasons: string[];
    confidence: number;
  };
  /** Present when a match has been calculated for this workspace / profile. */
  match?: {
    overallScore: number;
    dimensionScores: JobMatchDimensionScores;
    matchedSkills: string[];
    missingSkills: string[];
    confidence: number;
    explanation: string;
    evidence: JobMatchEvidence;
    profileVersion?: number;
    /** Resume Profile this match was scored against; absent for the Master Career Profile match. */
    resumeProfileId?: string;
    /** Matching algorithm version that produced this score. */
    matcherVersion?: number;
    /** When this score was computed (ISO). */
    computedAt?: string;
  };
  /** Workspace-scoped interaction state. Absent when no state record exists. */
  workspaceState?: {
    status: WorkspaceJobStatus;
    isSaved: boolean;
    isDismissed: boolean;
    notes?: string;
    appliedAt?: string;
  };
}

export interface JobAnalysisResult {
  jobId: string;
  role: string;
  /** Resolved job seniority, or "Not specified" when the posting gives none. */
  seniority: string;
  senioritySource?: "normalized" | "inferred_from_title" | "unknown";
  experienceRequirements?: ExperienceRequirements;
  locationPolicy: {
    location: string;
    isRemote: boolean;
    remotePolicy?: string;
  };
  skills: {
    requiredSkills: string[];
    preferredSkills: string[];
    /** Required skills the profile has. */
    matchedSkills: string[];
    /** Required skills the profile does not have. */
    missingSkills: string[];
    /** Preferred skills the profile has. */
    matchedPreferredSkills?: string[];
    skillMatchPercentage: number;
  };
  gaps: {
    missingRequiredSkills: string[];
    missingPreferredSkills: string[];
    experienceGap?: string;
    /** "unknown" when the posting states no years-of-experience requirement. */
    seniorityAlignment:
      | "aligned"
      | "under_qualified"
      | "over_qualified"
      | "unknown";
  };
  targetingRecommendations: {
    prioritySkillNames: string[];
    recommendedSectionOrder: ResumeSection[];
    suggestedFocus: string;
  };
  analyzedAt: string;
}

export type ResumeSectionType =
  | "summary"
  | "skills"
  | "experience"
  | "projects"
  | "education"
  | "certifications";

export interface AICoachSectionRecommendation {
  id: string;
  section: ResumeSectionType;
  title: string;
  reasoning: string;
  currentContent?: string;
  recommendedContent: string;
  status: "pending" | "accepted" | "rejected";
  /** Only set when a real score exists; never a placeholder. */
  confidenceScore?: number;
  impact?: "High" | "Medium" | "Low";
}

export interface AIRecommendation {
  id: string;
  type: "ResumeBullet" | "SkillBridge" | "OutreachStrategy" | "InterviewPrep";
  title: string;
  reasoning: string;
  confidenceScore: number;
  impactLevel: "High Impact" | "Medium Impact" | "Quick Win";
  actionable: boolean;
  userDismissed: boolean;
}

/* ── Substantive Onboarding Domain Types ──────────────────────────────── */

export interface OnboardingProfileInput {
  name: string;
  headline?: string;
  /** Town and country, for the top of the resume. */
  location?: string;
  targetRole: string;
  experienceLevel?: JobSearchLevel;
  /** The skills after checking them, which replace the imported ones. */
  skills: string[];
  /** What was read from an uploaded resume, after checking it. */
  profile?: ImportedResume;
}

/** A resume as read from a file, with its own opening paragraph. */
export type ImportedResume = MasterCareerProfileInput & { summary?: string };

/* ── Job Ingestion Types ──────────────────────────────────────────────── */

/** ISO 3166-1 alpha-2 codes of every country and territory people work in. */
export const COUNTRY_CODES = (
  "AF AL DZ AS AD AO AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BR BN BG BF BI " +
  "KH CM CA CV KY CF TD CL CN CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET " +
  "FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL " +
  "IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX " +
  "FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RE " +
  "RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL " +
  "TG TO TT TN TR TM TC TV UG UA AE GB US UY UZ VU VE VN VG VI YE ZM ZW XK"
).split(" ");

/** "yes" = remote as well as on-site, "only" = nothing on-site, "no" = never remote. */
export type JobSearchRemote = "yes" | "only" | "no";
export type JobSearchLevel = "entry" | "mid" | "senior" | "lead" | "executive";

export interface JobSearchCountry {
  /** ISO 3166-1 alpha-2, e.g. "IN". */
  code: string;
  needsVisa: boolean;
}

/** What someone is looking for and where they can work. */
export interface JobSearchSetup {
  homeCountry: string;
  homeCity: string | null;
  countries: JobSearchCountry[];
  /** On-site jobs in the home country only in these cities; empty = anywhere. */
  cities: string[];
  remote: JobSearchRemote;
  roles: string[];
  level: JobSearchLevel;
  automatic: boolean;
  monthlyLimitUsd: number;
}

/** Why a job that was found isn't shown. */
export type LeftOutReason =
  | "other_country"
  | "remote_other_country"
  | "location_unclear"
  | "no_visa"
  | "other_city"
  | "not_remote"
  | "remote_not_wanted"
  | "different_work"
  | "level"
  | "old"
  | "repeat";

export interface JobSearchReport {
  finishedAt: string;
  found: number;
  added: number;
  leftOut: { reason: LeftOutReason; count: number; examples: string[] }[];
  /** One line per place searched; `problem` is written for the user. */
  sources: { name: string; found: number; problem?: string }[];
  apifyCostUsd: number;
}

/** Keys the person brings for more job sources. */
export type JobSourceKey = "apify" | "adzuna";

export interface JobSearchStatus {
  /** False in the public demo. */
  available: boolean;
  setup: JobSearchSetup | null;
  keys: Record<JobSourceKey, boolean>;
  running: boolean;
  lastRunAt: string | null;
  lastReport: JobSearchReport | null;
}

export interface JobIngestionResult {
  source: string;
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  jobs: JobOpportunity[];
}

/* ── Market Intelligence & Career Handbook Types ──────────────────────── */

/**
 * Why an AI-backed result is unavailable. Lets the UI tell "configure a
 * provider" apart from "the provider failed" or "the reply was unusable".
 */
export type AiFailureReason =
  | "not_configured"
  | "provider_error"
  | "invalid_response"
  | "no_data";

/** How many sampled ingested listings require a skill (real counts, not estimates). */
export interface SkillDemand {
  skill: string;
  jobCount: number;
}

export interface MarketIntelligenceResponse {
  /** True only when the AI synthesis succeeded. */
  available: boolean;
  reason?: string;
  failureReason?: AiFailureReason;
  jobDataCount?: number;
  /** Number of most recent ingested listings the aggregates below were computed from. */
  sampleSize?: number;
  topRequiredSkills?: string[];
  skillDemand?: SkillDemand[];
  topRemoteRoles?: string[];
  insightsSummary?: string;
}

export interface HandbookStudyResource {
  title: string;
  url: string;
  description: string;
}

export interface HandbookCareerPath {
  fieldId: string;
  title: string;
  description: string;
  commonRoles: string[];
  coreSkills: string[];
  technologies: string[];
  keywords: string[];
  learningPath: string[];
  studyResources: HandbookStudyResource[];
}

export interface CareerHandbookResponse {
  careerPaths: HandbookCareerPath[];
}

/* ── AI Coach Extended Domain Types ───────────────────────────────────── */

export type AiCoachSection =
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education";

export interface AnalyzeRoleRequest {
  jobId?: string;
  targetRole?: string;
  resumeProfileId?: string;
}

export interface SectionCoachingRequest extends AnalyzeRoleRequest {
  section: AiCoachSection;
}

export interface ApplySectionRecommendationRequest {
  resumeProfileId: string;
  section: AiCoachSection;
  content?: string;
  selectedRecordIds?: string[];
}

export interface SectionRecommendation {
  section: AiCoachSection;
  currentContent?: string;
  recommendedContent: string;
  explanation: string;
  suggestedRecordIds?: string[];
  keywordsAdded?: string[];
}

/** Section coaching result: a validated AI recommendation, or an explicit failure. */
export interface SectionCoachingResponse {
  available: boolean;
  message?: string;
  failureReason?: AiFailureReason;
  recommendation?: SectionRecommendation;
}

export interface AiCoachAnalysisResponse {
  available: boolean;
  message?: string;
  failureReason?: AiFailureReason;
  targetRole?: string;
  company?: string;
  matchingOverview?: {
    strengths: string[];
    gaps: string[];
    overallAdvice: string;
  };
  sectionRecommendations?: Partial<
    Record<AiCoachSection, SectionRecommendation>
  >;
}

/* ── Canonical Application Domain Types ─────────────────────────────── */

export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface ApplicationJobSummary<TDate = string | Date> {
  id: string;
  title: string;
  company: string;
  location: string;
  isRemote: boolean;
  salaryRange?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  source: string;
  sourceUrl?: string | null;
  postedAt?: TDate | null;
  requiredSkills: string[];
  /** Stored fit against the career profile, 0-100. Only on lists. */
  matchScore?: number | null;
}

export interface ApplicationRecord<TDate = string | Date> {
  id: string;
  organizationId: string;
  jobId: string;
  status: ApplicationStatus;
  notes?: string | null;
  appliedAt?: TDate | null;
  /** Date-only (UTC midnight of the chosen day): when to follow up. */
  followUpAt?: TDate | null;
  /** Date-only (UTC midnight of the chosen day): application deadline. */
  deadlineAt?: TDate | null;
  resumeProfileId?: string | null;
  resumeVersionId?: string | null;
  /** Order within its board column; null = not placed by hand (shown first). */
  boardPosition?: number | null;
  /** What tracked emails say about it; absent when no email is linked. */
  email?: ApplicationEmailSummary | null;
  createdAt: TDate;
  updatedAt: TDate;
  job?: ApplicationJobSummary<TDate> | null;
}

export interface ApplicationStatusHistoryRecord<TDate = string | Date> {
  id: string;
  applicationId: string;
  status: ApplicationStatus;
  notes?: string | null;
  /** Who made the change: the person, or Gmail tracking. */
  source: "user" | "email";
  createdAt: TDate;
}

export interface CreateApplicationInput<TDate = string | Date> {
  jobId: string;
  status?: ApplicationStatus;
  notes?: string;
  appliedAt?: TDate;
  followUpAt?: TDate | null;
  deadlineAt?: TDate | null;
  resumeProfileId?: string;
  resumeVersionId?: string;
}

export interface UpdateApplicationInput<TDate = string | Date> {
  status?: ApplicationStatus;
  notes?: string;
  appliedAt?: TDate | null;
  followUpAt?: TDate | null;
  deadlineAt?: TDate | null;
  resumeProfileId?: string;
  resumeVersionId?: string;
}

/** Drop an application into a column, before another card or at the end. */
export interface MoveApplicationInput {
  status: ApplicationStatus;
  /** The card it lands in front of; null = end of the column. */
  beforeId: string | null;
}

export interface MarkAppliedInput<TDate = string | Date> {
  resumeProfileId?: string;
  notes?: string;
  appliedAt?: TDate;
}

export interface ApplicationStats {
  total: number;
  saved: number;
  applied: number;
  interviewing: number;
  offers: number;
}

/* ── Gmail tracking ───────────────────────────────────────────────────── */

export const EMAIL_KINDS = [
  "applied",
  "action",
  "assessment",
  "interview",
  "offer",
  "rejected",
] as const;

/** What a job email is about. "action" = the employer needs something. */
export type EmailKind = (typeof EMAIL_KINDS)[number];

/** One fact taken from an email, with the words it came from. */
export interface EmailDetail {
  type: "time" | "deadline" | "duration" | "link" | "request";
  text: string;
  /** Calendar day and clock time exactly as the email states them. */
  date?: string;
  time?: string;
  /** Time zone as written in the email, e.g. "IST". Never converted. */
  zone?: string;
  /** Only for known meeting, scheduling and test sites. */
  url?: string;
  quote: string;
}

export interface EmailEventRecord {
  id: string;
  applicationId: string | null;
  kind: EmailKind;
  state: "applied" | "review" | "dismissed" | "undone";
  receivedAt: string;
  fromName: string;
  subject: string;
  company: string | null;
  role: string | null;
  details: EmailDetail[];
  reviewReason: string | null;
  previousStatus: ApplicationStatus | null;
  newStatus: ApplicationStatus | null;
  createdApplication: boolean;
  /** Opens the original email in Gmail. */
  gmailUrl: string;
  /** Title and company of the linked application, when there is one. */
  application: { id: string; title: string; company: string; status: ApplicationStatus } | null;
}

export interface ApplicationEmailSummary {
  lastAt: string;
  lastKind: EmailKind;
  /** The facts most worth showing on the card, soonest first. */
  highlights: EmailDetail[];
}

export interface GmailStatus {
  /** False until the server has Google credentials, and always in the demo. */
  available: boolean;
  demo: boolean;
  connected: boolean;
  emailAddress: string | null;
  needsReconnect: boolean;
  syncing: boolean;
  /** True until the first import has finished. */
  importing: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  useAi: boolean;
  aiAvailable: boolean;
  tracked: number;
  toReview: number;
}

/** What to do with an email that is waiting for review. */
export interface ConfirmEmailInput {
  /** Link to this application; omit to create a new one. */
  applicationId?: string;
  company?: string;
  role?: string;
}

/* ── Home overview ────────────────────────────────────────────────────── */

/** What each area of the console holds and what last happened there. */
/** A job the person hasn't decided about yet, with enough to decide from. */
export type JobLead = Pick<
  JobOpportunity,
  | "id"
  | "title"
  | "company"
  | "location"
  | "isRemote"
  | "needsVisa"
  | "salaryRange"
  | "postedAt"
  | "source"
  | "sourceUrl"
  | "matchScore"
  | "requiredSkills"
  | "missingSkills"
>;

export interface WorkspaceOverview {
  profile: {
    fullName: string;
    updatedAt: string;
    hasIdentity: boolean;
    roles: number;
    skills: number;
    projects: number;
    education: number;
    certifications: number;
  } | null;
  jobs: {
    total: number;
    saved: number;
    /** The best-fitting jobs not yet saved, dismissed or applied to. */
    leads: JobLead[];
    /** How many such jobs there are in all, and how many arrived in the last day. */
    undecided: number;
    newToday: number;
    /** Saved jobs with no application yet, newest first. */
    toApply: { id: string; title: string; company: string }[];
    /** "off" in the demo; "none" until the person says what to look for. */
    search: "off" | "none" | "running" | "idle";
    last: { action: "added" | "saved"; title: string; company: string; at: string } | null;
  };
  applications: {
    byStatus: Record<ApplicationStatus, number>;
    last: { title: string; company: string; status: ApplicationStatus; at: string } | null;
    /** Emails waiting for a decision. */
    toReview: number;
  };
  resumes: {
    profiles: number;
    versions: number;
    last: { action: "created" | "edited"; name: string; at: string } | null;
  };
  coach: { aiAvailable: boolean; resumeName: string | null };
  insights: {
    jobsCompared: number;
    /** The required skill most jobs ask for that the profile lacks. */
    topGap: { skill: string; jobs: number } | null;
  };
}

export * from "./latex.js";
export * from "./onboarding.js";
