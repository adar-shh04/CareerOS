"use client";

import type { JobSearchLevel, MasterCareerProfileInput } from "@repo/types";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Compass,
  FileCode,
  FileText,
  Loader2,
  MapPin,
  Rocket,
  Sparkles,
  Upload,
  UserCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

import { HomeFields, WorkPlaceFields } from "@/components/job-search/place-fields";
import { SourceKeys } from "@/components/job-search/source-keys";
import { useJobSearch } from "@/components/job-search/use-job-search";
import {
  countryName,
  EMPTY_DRAFT,
  type JobSearchDraft,
  missingAnswer,
  missingPlace,
  splitList,
} from "@/lib/job-search";

import { useAuth } from "../../providers/auth-provider";

type OnboardingStep =
  | "welcome"
  | "about"
  | "import"
  | "review"
  | "target"
  | "preferences"
  | "sources"
  | "workspace";

const STEPS: { id: OnboardingStep; label: string }[] = [
  { id: "welcome", label: "Welcome" },
  { id: "about", label: "About You" },
  { id: "import", label: "Import" },
  { id: "review", label: "Review" },
  { id: "target", label: "Target Roles" },
  { id: "preferences", label: "Where you can work" },
  { id: "sources", label: "Job Sites" },
  { id: "workspace", label: "Workspace" },
];

const INDUSTRIES = [
  "Healthcare",
  "Education",
  "Law",
  "Technology & Software",
  "Data & Analytics",
  "Engineering & Construction",
  "Finance & Accounting",
  "Sales & Marketing",
  "Human Resources",
  "Customer Support",
  "Design & Creative",
  "Media & Writing",
  "Science & Research",
  "Hospitality & Travel",
  "Retail",
  "Logistics & Transport",
  "Skilled Trades",
  "Government & Public Service",
  "Administration & Operations",
  "Other",
];

const EXPERIENCE_LEVELS: { id: JobSearchLevel; label: string; range: string }[] = [
  { id: "entry", label: "Entry-level", range: "0–2 years" },
  { id: "mid", label: "Mid-level", range: "3–5 years" },
  { id: "senior", label: "Senior", range: "6–8 years" },
  { id: "lead", label: "Staff / Lead", range: "8+ years" },
  { id: "executive", label: "Director / Executive", range: "10+ years" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { session, loading, refreshSession } = useAuth();
  const [currentStep, setCurrentStep] = useState<OnboardingStep>("welcome");

  // Form State
  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [place, setPlace] = useState<JobSearchDraft>(EMPTY_DRAFT);
  const jobSearch = useJobSearch();
  const [resumeText, setResumeText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<string | null>(null);

  // Extracted/Reviewed Data
  const [extractedProfile, setExtractedProfile] =
    useState<MasterCareerProfileInput | null>(null);

  // Target & Preferences
  const [field, setField] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [careerDirection, setCareerDirection] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<JobSearchLevel>("entry");
  const [skillsInput, setSkillsInput] = useState("");
  const [activelyLooking, setActivelyLooking] = useState(true);

  // Workspace
  const [workspaceName, setWorkspaceName] = useState("My Career Workspace");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Completed workspaces are redirected to the dashboard by ./layout.tsx.

  useEffect(() => {
    const userName = session?.user.name;
    if (userName) {
      setName((prev) => (prev.length > 0 ? prev : userName));
    }
    const wsName = session?.workspace.name;
    if (wsName && wsName !== "Workspace") {
      setWorkspaceName((prev) => (prev.length > 0 ? prev : wsName));
    }
  }, [session]);

  /* ── Resume Parsing Handler ─────────────────────────────────────────── */
  const handleParseResume = async () => {
    if (!selectedFile && !resumeText.trim()) {
      setError("Please select a resume file or paste text to extract.");
      return;
    }

    setIsParsing(true);
    setParseStatus("Analyzing resume structure and extracting verified evidence...");
    setError(null);

    try {
      let response: Response;

      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        response = await fetch("/api/resume-profiles/parse", {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch("/api/resume-profiles/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resumeText }),
        });
      }

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(errPayload.message ?? "Parsing failed.");
      }

      const parsed = (await response.json()) as MasterCareerProfileInput;
      setExtractedProfile(parsed);

      // Pre-fill fields from extracted data
      if (parsed.identity.fullName && !name) {
        setName(parsed.identity.fullName);
      }
      if (parsed.identity.headline) {
        setHeadline(parsed.identity.headline);
        // "Staff Nurse | ICU, 5 years": only the job title can be searched for.
        setTargetRole((parsed.identity.headline.split(/[|·•–—,]/)[0] ?? "").trim().slice(0, 80));
      }
      if (parsed.skills?.length) {
        const extractedSkillNames = parsed.skills.map((s) => s.name);
        setSkillsInput(extractedSkillNames.join(", "));
      }

      setParseStatus("Resume successfully extracted into Master Profile evidence.");
      setTimeout(() => {
        setCurrentStep("review");
      }, 600);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to parse resume. You can still proceed by entering your details manually.",
      );
    } finally {
      setIsParsing(false);
    }
  };

  /* ── Final Submission Handler ───────────────────────────────────────── */
  const handleComplete = async () => {
    const [mainRole] = splitList(targetRole);
    if (!mainRole) {
      setError("Target role is required.");
      setCurrentStep("target");
      return;
    }

    setSubmitting(true);
    setError(null);

    const search = { ...place, roles: targetRole, level: experienceLevel };
    const missing = missingAnswer(search);
    if (missing) {
      setError(missing);
      setSubmitting(false);
      setCurrentStep("preferences");
      return;
    }

    const skills = skillsInput
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      // Where someone can work comes first: no search may run without it.
      if (canSearch && !(await jobSearch.save(search, { automatic: activelyLooking }))) {
        setCurrentStep("preferences");
        return;
      }
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Candidate",
          workspaceName: workspaceName.trim() || "My Career Workspace",
          field: field || "Other",
          targetRole: mainRole,
          careerDirection: careerDirection.trim() || mainRole,
          experienceLevel,
          locationPreference: [place.homeCity.trim(), countryName(place.homeCountry)]
            .filter(Boolean)
            .join(", "),
          workArrangement:
            place.remote === "only" ? "remote" : place.remote === "no" ? "onsite" : "any",
          skills,
          jobSearchPreferences: {
            activelyLooking,
          },
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload.message ?? "Failed to save onboarding configuration.");
      }

      if (canSearch && activelyLooking) await jobSearch.run();
      await refreshSession();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to establish workspace. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canSearch = jobSearch.status?.available !== false;
  const currentStepIndex = STEPS.findIndex((s) => s.id === currentStep);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center text-muted text-xs">
        <Loader2 className="w-4 h-4 animate-spin mr-2 text-brand-deep" />
        Checking your session…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-sky to-canvas text-ink flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 relative">
      {/* Container */}
      <div className="w-full max-w-3xl rounded-xl border border-line/80 bg-white p-6 sm:p-10 flex flex-col gap-6 relative z-10">
        {/* Header Branding & Step Counter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line/80 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-ink">
                Set up CareerOS
              </h1>
              <p className="text-xs text-muted">
                A few quick steps
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-brand-deep">
              Step {currentStepIndex + 1}
            </span>
            <span className="text-muted">of {STEPS.length}:</span>
            <span className="text-ink-soft font-semibold">
              {STEPS[currentStepIndex]?.label}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-sunken h-1.5 rounded-full overflow-hidden">
          <div
            className="bg-brand h-full transition-all duration-300 rounded-full"
            style={{
              width: `${String(((currentStepIndex + 1) / STEPS.length) * 100)}%`,
            }}
          />
        </div>

        {error && (
          <div className="rounded-lg border border-danger-line bg-danger-wash p-3 text-xs text-danger">
            {error}
          </div>
        )}

        {/* ── STEP 1: WELCOME ────────────────────────────────────────────── */}
        {currentStep === "welcome" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-ink tracking-tight mb-1.5">
                Welcome to CareerOS
              </h2>
              <p className="text-xs text-muted leading-relaxed">
                Tell us about your experience once. CareerOS uses it to match jobs, build resumes and keep track of your applications.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-line/80 bg-mint-soft p-4 space-y-1">
                <div className="flex items-center gap-2 font-semibold text-brand-deep">
                  <UserCheck className="w-4 h-4" /> Career profile
                </div>
                <p className="text-ink-soft text-2xs leading-relaxed">
                  Your experience, skills and projects in one place. AI never edits it.
                </p>
              </div>

              <div className="rounded-xl border border-line/80 bg-canvas p-4 space-y-1">
                <div className="flex items-center gap-2 font-semibold text-brand-deep">
                  <Briefcase className="w-4 h-4" /> Job Radar
                </div>
                <p className="text-ink-soft text-2xs leading-relaxed">
                  See how well each job fits, and which skills match or are missing.
                </p>
              </div>

              <div className="rounded-xl border border-line/80 bg-canvas p-4 space-y-1">
                <div className="flex items-center gap-2 font-semibold text-brand-deep">
                  <FileCode className="w-4 h-4" /> Resume Studio
                </div>
                <p className="text-ink-soft text-2xs leading-relaxed">
                  A resume for each direction, and a saved version for each job.
                </p>
              </div>

              <div className="rounded-xl border border-line/80 bg-canvas p-4 space-y-1">
                <div className="flex items-center gap-2 font-semibold text-good">
                  <Sparkles className="w-4 h-4" /> AI Coach
                </div>
                <p className="text-ink-soft text-2xs leading-relaxed">
                  Suggestions for each part of your resume. Optional, using your own AI key.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCurrentStep("about");
                }}
                className="btn btn-primary"
              >
                Get Started <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: ABOUT YOU ─────────────────────────────────────────── */}
        {currentStep === "about" && (
          <div className="space-y-4 text-xs">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">
                Tell us about yourself
              </h2>
              <p className="text-xs text-muted">
                This goes at the top of your resumes.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <label className="text-ink font-semibold">
                  Full Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Morgan"
                  className="field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold">
                  Professional Headline / Current Role
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Staff Nurse, Maths Teacher, Accountant"
                  className="field"
                />
              </div>

              <HomeFields draft={place} onChange={setPlace} />
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep("welcome")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!name.trim()) {
                    setError("Please enter your name.");
                    return;
                  }
                  setError(null);
                  setCurrentStep("import");
                }}
                className="btn btn-primary"
              >
                Continue to Resume Import <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: IMPORT RESUME ─────────────────────────────────────── */}
        {currentStep === "import" && (
          <div className="space-y-4 text-xs">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">
                Import your existing resume (Optional)
              </h2>
              <p className="text-xs text-muted">
                Upload your resume (PDF, DOCX, LaTeX, or TXT) to fill in your experience, projects, education and skills. You can check everything next.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              {/* File upload area */}
              <div className="rounded-xl border border-dashed border-line-strong bg-canvas p-6 flex flex-col items-center justify-center text-center gap-3">
                <Upload className="w-8 h-8 text-brand-deep" />
                <div>
                  <label
                    htmlFor="resume-file"
                    className="cursor-pointer text-brand-deep hover:text-ink font-semibold underline underline-offset-2"
                  >
                    Click to select a resume file
                  </label>
                  <p className="text-2xs text-muted mt-1">
                    Supports PDF, DOCX, LaTeX (.tex), or plain text (max 10MB)
                  </p>
                  <input
                    id="resume-file"
                    type="file"
                    accept=".pdf,.docx,.doc,.tex,.txt"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setSelectedFile(file);
                      if (file) {
                        setError(null);
                      }
                    }}
                    className="hidden"
                  />
                </div>
                {selectedFile && (
                  <div className="flex items-center gap-2 rounded-full border border-mint-line bg-mint-soft px-3 py-1 text-xs text-brand-deep font-medium">
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[200px]">
                      {selectedFile.name}
                    </span>
                  </div>
                )}
              </div>

              {/* Or paste text */}
              <div className="space-y-1">
                <label className="text-ink font-semibold">
                  Or paste resume text / LaTeX code:
                </label>
                <textarea
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste raw text or LaTeX code here..."
                  className="field h-24 resize-none font-mono"
                />
              </div>

              {parseStatus && (
                <div className="rounded-lg border border-good-line bg-good-wash p-3 text-xs text-good flex items-center gap-2">
                  <Check className="w-4 h-4 text-good shrink-0" />
                  <span>{parseStatus}</span>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep("about")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setCurrentStep("target");
                  }}
                  className="text-xs text-muted hover:text-ink cursor-pointer"
                >
                  Skip import (Enter manually)
                </button>
                <button
                  type="button"
                  disabled={isParsing || (!selectedFile && !resumeText.trim())}
                  onClick={() => void handleParseResume()}
                  className="btn btn-primary"
                >
                  {isParsing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Extracting...
                    </>
                  ) : (
                    <>
                      Extract &amp; Review <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 4: REVIEW EXTRACTED INFORMATION ──────────────────────── */}
        {currentStep === "review" && (
          <div className="space-y-4 text-xs">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">
                Review Extracted Information
              </h2>
              <p className="text-xs text-muted">
                Verify what was extracted from your resume. You can refine everything anytime in the Career Profile editor.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="rounded-xl border border-line/80 bg-canvas p-4 space-y-2">
                <div className="text-muted font-semibold text-2xs">Identity &amp; Headline</div>
                <div className="text-sm font-bold text-ink">
                  {name || "No name detected"}
                </div>
                <div className="text-ink-soft">
                  {headline || targetRole || "No headline detected"}
                </div>
                {place.homeCountry && (
                  <div className="text-ink-soft flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-brand-deep" />{" "}
                    {[place.homeCity.trim(), countryName(place.homeCountry)].filter(Boolean).join(", ")}
                  </div>
                )}
              </div>

              {extractedProfile?.experiences && extractedProfile.experiences.length > 0 && (
                <div className="rounded-xl border border-line/80 bg-canvas p-4 space-y-2">
                  <div className="text-muted font-semibold text-2xs">
                    Extracted Roles ({extractedProfile.experiences.length})
                  </div>
                  <div className="space-y-1.5">
                    {extractedProfile.experiences.slice(0, 3).map((exp, idx) => (
                      <div key={idx} className="flex justify-between text-ink">
                        <span className="font-semibold">{exp.title}</span>
                        <span className="text-muted">{exp.company}</span>
                      </div>
                    ))}
                    {extractedProfile.experiences.length > 3 && (
                      <div className="text-2xs text-muted">
                        + {extractedProfile.experiences.length - 3} more roles captured
                      </div>
                    )}
                  </div>
                </div>
              )}

              {extractedProfile?.skills && extractedProfile.skills.length > 0 && (
                <div className="rounded-xl border border-line/80 bg-canvas p-4 space-y-2">
                  <div className="text-muted font-semibold text-2xs">
                    Identified Skills ({extractedProfile.skills.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {extractedProfile.skills.slice(0, 12).map((skill, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-line bg-white px-2 py-0.5 text-2xs text-ink font-medium"
                      >
                        {skill.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep("import")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCurrentStep("target");
                }}
                className="btn btn-primary"
              >
                Confirm &amp; Set Target Roles <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 5: FIELD & TARGET ROLES ──────────────────────────────── */}
        {currentStep === "target" && (
          <div className="space-y-4 text-xs">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">
                Field &amp; Target Role
              </h2>
              <p className="text-xs text-muted">
                These help rank the jobs on your radar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-ink font-semibold">Industry / Domain</label>
                <select
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                  className="field"
                >
                  <option value="">Choose a field</option>
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold">
                  Target Role Title <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Staff Nurse"
                  className="field"
                />
                <p className="text-muted">Add more with commas, up to 5.</p>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-ink font-semibold">
                  Career Trajectory / Specialization (Optional)
                </label>
                <input
                  type="text"
                  value={careerDirection}
                  onChange={(e) => setCareerDirection(e.target.value)}
                  placeholder="e.g. Moving from general ward to intensive care"
                  className="field"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-ink font-semibold">
                  Target Seniority Level
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setExperienceLevel(lvl.id)}
                      className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                        experienceLevel === lvl.id
                          ? "border-brand bg-mint-soft text-brand-deep font-semibold "
                          : "border-line bg-white text-ink-soft hover:text-ink hover:bg-canvas"
                      }`}
                    >
                      <div className="font-medium text-xs">{lvl.label}</div>
                      <div className="text-2xs text-muted">{lvl.range}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep("about")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (splitList(targetRole).length === 0) {
                    setError("Please enter your target role title.");
                    return;
                  }
                  if (splitList(targetRole).length > 5) {
                    setError("Add up to 5 job titles.");
                    return;
                  }
                  setError(null);
                  setCurrentStep("preferences");
                }}
                className="btn btn-primary"
              >
                Preferences &amp; Skills <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 6: JOB PREFERENCES ───────────────────────────────────── */}
        {currentStep === "preferences" && (
          <div className="space-y-4 text-xs">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">
                Where you can work
              </h2>
              <p className="text-xs text-muted">
                You&apos;ll only be shown jobs you can take.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <WorkPlaceFields
                draft={place}
                onChange={(next) => {
                  setPlace(next);
                  setError(null);
                }}
              />

              <div className="space-y-1">
                <label className="text-ink font-semibold">
                  Your main skills (comma-separated)
                </label>
                <textarea
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="e.g. Patient Care, Triage, Wound Care"
                  className="field h-20 resize-none leading-relaxed"
                />
              </div>

              <div className="rounded-xl border border-line/80 bg-canvas p-3.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-ink">
                    Find jobs for me every day
                  </div>
                  <div className="text-2xs text-muted">
                    New jobs appear in Job Radar. You can switch this off in Settings.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={activelyLooking}
                  onChange={(e) => setActivelyLooking(e.target.checked)}
                  className="h-4 w-4 rounded border-line-strong text-brand-deep focus:ring-brand"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep("target")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => {
                  const missing = missingPlace(place);
                  setError(missing);
                  if (!missing) setCurrentStep(canSearch ? "sources" : "workspace");
                }}
                className="btn btn-primary"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 7: JOB SITES ─────────────────────────────────────────── */}
        {currentStep === "sources" && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">More job sites</h2>
              <p className="text-sm text-ink-soft">
                Remote jobs are searched for free. To find on-site jobs too, add one of these keys.
                You can also do this later in Settings.
              </p>
            </div>
            {jobSearch.error && (
              <p role="alert" className="rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger">
                {jobSearch.error}
              </p>
            )}
            <SourceKeys
              saved={jobSearch.status?.keys ?? { apify: false, adzuna: false }}
              busy={jobSearch.busy}
              onAdd={jobSearch.addKey}
            />
            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep("preferences")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCurrentStep("workspace");
                }}
                className="btn btn-primary"
              >
                {jobSearch.status?.keys.apify || jobSearch.status?.keys.adzuna
                  ? "Continue"
                  : "Continue without a key"}{" "}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 8: WORKSPACE SETUP & LAUNCH ──────────────────────────── */}
        {currentStep === "workspace" && (
          <div className="space-y-4 text-xs">
            <div>
              <h2 className="text-lg font-bold text-ink tracking-tight mb-1">
                Workspace Setup &amp; Launch
              </h2>
              <p className="text-xs text-muted">
                Name your workspace. Only its members can see what is in it.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <label className="text-ink font-semibold">Workspace name</label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g. Alex Morgan Career Hub"
                  className="field"
                />
              </div>

              {/* Summary card */}
              <div className="rounded-xl border border-line/80 bg-mint-soft p-4 space-y-2">
                <div className="font-semibold text-ink">Summary of Configuration</div>
                <div className="grid grid-cols-2 gap-2 text-ink-soft">
                  <div>
                    <span className="text-ink font-medium">Candidate:</span> {name}
                  </div>
                  <div>
                    <span className="text-ink font-medium">Target Role:</span> {targetRole}
                  </div>
                  <div>
                    <span className="text-ink font-medium">Industry:</span> {field}
                  </div>
                  <div>
                    <span className="text-ink font-medium">Looking in:</span>{" "}
                    {place.countries.map((country) => countryName(country.code)).join(", ")}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-line/80 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setCurrentStep(canSearch ? "sources" : "preferences")}
                className="text-xs text-muted hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleComplete()}
                className="btn btn-primary"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Launching...
                  </>
                ) : (
                  <>
                    <Rocket className="w-4 h-4" /> Complete &amp; Enter CareerOS
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
