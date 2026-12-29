"use client";

import type { ImportedResume, JobSearchLevel } from "@repo/types";
import { ArrowLeft, ArrowRight, Compass, FileText, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { HomeFields, WorkPlaceFields } from "@/components/job-search/place-fields";
import { SourceKeys } from "@/components/job-search/source-keys";
import { useJobSearch } from "@/components/job-search/use-job-search";
import { ReviewResume } from "@/components/onboarding/review-resume";
import {
  countryName,
  EMPTY_DRAFT,
  type JobSearchDraft,
  missingAnswer,
  missingPlace,
  splitList,
  withHomeCountry,
} from "@/lib/job-search";
import { levelFrom, placeFrom, roleFrom, showDate } from "@/lib/onboarding";

import { useAuth } from "../../providers/auth-provider";

type Step = "resume" | "about" | "work" | "place" | "sites";

const TITLES: Record<Step, string> = {
  resume: "Start with your resume",
  about: "About you",
  work: "The work you want",
  place: "Where you can work",
  sites: "Search more job sites",
};

const LEVELS: { id: JobSearchLevel; label: string; detail: string }[] = [
  { id: "entry", label: "Starting out", detail: "0 to 2 years" },
  { id: "mid", label: "Experienced", detail: "3 to 5 years" },
  { id: "senior", label: "Senior", detail: "6 to 9 years" },
  { id: "lead", label: "Lead", detail: "10 years or more" },
  { id: "executive", label: "Director", detail: "Runs a department" },
];

const MOST_ROLES = 5;

/**
 * First-time setup. Every question here changes something the person will see:
 * their resume, which jobs are searched for, or how jobs are scored.
 */
export default function OnboardingPage() {
  const id = useId();
  const router = useRouter();
  const { session, loading, refreshSession } = useAuth();
  const jobSearch = useJobSearch();
  const heading = useRef<HTMLHeadingElement>(null);

  const [step, setStep] = useState<Step>("resume");
  const [file, setFile] = useState<File | null>(null);
  const [pasted, setPasted] = useState("");
  const [resume, setResume] = useState<ImportedResume | null>(null);
  const [reading, setReading] = useState(false);

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [skills, setSkills] = useState("");
  const [search, setSearch] = useState<JobSearchDraft>(EMPTY_DRAFT);
  const [daily, setDaily] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Workspaces that are set up already are sent on by ./layout.tsx.

  useEffect(() => {
    const known = session?.user.name;
    if (known) setName((now) => now || known);
  }, [session]);

  const canSearch = jobSearch.status?.available !== false;
  // Keys only add on-site jobs, so there is nothing to ask someone who wants none.
  const steps: Step[] = [
    "resume",
    "about",
    "work",
    "place",
    ...(canSearch && search.remote !== "only" ? (["sites"] as const) : []),
  ];
  const at = steps.indexOf(step);
  const isLast = at === steps.length - 1;

  const go = (to: Step | undefined) => {
    if (!to) return;
    setError(null);
    setStep(to);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  };

  const readResume = async () => {
    setReading(true);
    setError(null);
    try {
      const form = new FormData();
      if (file) form.append("file", file);
      const response = await fetch("/api/resume-profiles/parse", {
        method: "POST",
        ...(file
          ? { body: form }
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ resumeText: pasted }),
            }),
      });
      const read = (await response.json().catch(() => ({}))) as ImportedResume & { message?: string };
      if (!response.ok) throw new Error(read.message ?? "That file couldn't be read.");

      const readable = <T extends { startDate?: string; endDate?: string }>(item: T): T => ({
        ...item,
        startDate: showDate(item.startDate),
        endDate: showDate(item.endDate),
      });
      const { fullName, headline: line, location } = read.identity;
      const place = placeFrom(location);
      setResume({
        ...read,
        experiences: read.experiences?.map(readable),
        education: read.education?.map(readable),
      });
      if (fullName) setName(fullName);
      if (line) setHeadline(line);
      if (read.skills?.length) setSkills(read.skills.map((skill) => skill.name).join(", "));
      setSearch((now) => ({
        ...(place.country ? withHomeCountry(now, place.country) : now),
        homeCity: place.city || now.homeCity,
        roles: roleFrom(line) || now.roles,
        level: levelFrom(read.experiences),
      }));
      go("about");
    } catch (problem) {
      setError(
        `${problem instanceof Error ? problem.message : "That file couldn't be read."} You can try another file or carry on without one.`,
      );
    } finally {
      setReading(false);
    }
  };

  /** What is missing on this step, or null. */
  const missing = (): string | null => {
    if (step === "about") {
      if (!name.trim()) return "Enter your name.";
      return search.homeCountry ? null : "Choose the country you live in.";
    }
    if (step === "work") {
      const roles = splitList(search.roles).length;
      if (roles === 0) return "Add at least one job title.";
      return roles > MOST_ROLES ? `Add up to ${String(MOST_ROLES)} job titles.` : null;
    }
    return step === "place" ? missingPlace(search) : null;
  };

  const next = () => {
    const problem = missing();
    if (problem) {
      setError(problem);
      return;
    }
    if (isLast) void finish();
    else go(steps[at + 1]);
  };

  const finish = async () => {
    const problem = missingAnswer(search);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // Where someone can work comes first: no search may run without it.
      if (canSearch && !(await jobSearch.save(search, { automatic: daily }))) {
        setStep("place");
        return;
      }
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          headline: headline.trim() || undefined,
          location: [search.homeCity.trim(), countryName(search.homeCountry)].filter(Boolean).join(", "),
          targetRole: splitList(search.roles)[0],
          experienceLevel: search.level,
          skills: splitList(skills),
          profile: resume ?? undefined,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? "Your answers couldn't be saved. Please try again.");
      }
      if (canSearch && daily) await jobSearch.run();
      await refreshSession();
      router.push("/dashboard");
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Your answers couldn't be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-deep" aria-hidden="true" />
        Checking your session…
      </div>
    );
  }

  const busy = reading || saving;

  return (
    <main className="flex min-h-screen flex-col items-center bg-linear-to-br from-sky to-canvas px-4 py-8 text-ink sm:px-6 sm:py-12">
      <div className="w-full max-w-3xl">
        <div className="mb-5 flex items-center justify-between gap-4">
          <p className="flex items-center gap-2.5 text-xl font-bold">
            <span className="flex rounded-xl bg-brand p-1.5 text-white">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            CareerOS
          </p>
          <p className="text-sm text-ink-soft">
            Step {at + 1} of {steps.length}
          </p>
        </div>
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-surface" aria-hidden="true">
          <div
            className="h-full rounded-full bg-brand transition-all duration-300"
            style={{ width: `${String(((at + 1) / steps.length) * 100)}%` }}
          />
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-8">
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-medium tracking-tight outline-none">
            {TITLES[step]}
          </h1>

          {step === "resume" && (
            <div className="mt-2 flex flex-col gap-5">
              <p className="text-ink-soft">
                Your jobs, education, skills and contact details are filled in from it, and you check them
                next. PDF and Word files work best.
              </p>
              <label
                htmlFor={`${id}-file`}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong bg-canvas p-8 text-center has-focus-visible:border-brand hover:border-brand"
              >
                {file ? (
                  <FileText className="h-7 w-7 text-brand-deep" aria-hidden="true" />
                ) : (
                  <Upload className="h-7 w-7 text-brand-deep" aria-hidden="true" />
                )}
                <span className="font-semibold break-all text-brand-deep">{file ? file.name : "Choose a file"}</span>
                <span className="text-sm text-ink-soft">
                  {file ? "Choose a different file" : "PDF, Word (.docx), LaTeX or text, up to 10 MB"}
                </span>
                <input
                  id={`${id}-file`}
                  type="file"
                  accept=".pdf,.docx,.tex,.txt,.md"
                  onChange={(event) => {
                    setFile(event.target.files?.[0] ?? null);
                    setError(null);
                  }}
                  className="sr-only"
                />
              </label>
              {!file && (
                <div>
                  <label htmlFor={`${id}-paste`} className="mb-1.5 block text-sm font-semibold">
                    Or paste it here
                  </label>
                  <textarea
                    id={`${id}-paste`}
                    value={pasted}
                    onChange={(event) => setPasted(event.target.value)}
                    className="field h-28 resize-y"
                  />
                </div>
              )}
            </div>
          )}

          {step === "about" && (
            <div className="mt-2 flex flex-col gap-6">
              <p className="text-ink-soft">
                {resume
                  ? "Check what was read from your resume and correct anything that's wrong."
                  : "This goes at the top of your resume."}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField label="Full name" value={name} onChange={setName} autoComplete="name" />
                <TextField
                  label="Your job now"
                  optional
                  value={headline}
                  onChange={setHeadline}
                  placeholder="e.g. Staff Nurse, Maths Teacher"
                />
              </div>
              <HomeFields draft={search} onChange={setSearch} />
              {resume && <ReviewResume resume={resume} onChange={setResume} />}
            </div>
          )}

          {step === "work" && (
            <div className="mt-2 flex flex-col gap-6">
              <p className="text-ink-soft">Jobs are searched for and scored with these.</p>
              <TextField
                label="Job titles to look for"
                value={search.roles}
                onChange={(roles) => setSearch({ ...search, roles })}
                placeholder="e.g. Staff Nurse, Ward Sister"
                help="Up to 5, separated by commas."
              />
              <fieldset>
                <legend className="mb-1.5 text-sm font-semibold">Your level</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                  {LEVELS.map(({ id: level, label, detail }) => (
                    <label
                      key={level}
                      className={`cursor-pointer rounded-xl border p-3 text-sm transition-colors has-focus-visible:border-brand ${
                        search.level === level ? "border-brand bg-mint-soft" : "border-line hover:bg-canvas"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${id}-level`}
                        checked={search.level === level}
                        onChange={() => setSearch({ ...search, level })}
                        className="sr-only"
                      />
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-ink-soft">{detail}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor={`${id}-skills`} className="mb-1.5 block text-sm font-semibold">
                  Your main skills
                </label>
                <textarea
                  id={`${id}-skills`}
                  value={skills}
                  onChange={(event) => setSkills(event.target.value)}
                  placeholder="e.g. Triage, Wound care, Patient education"
                  aria-describedby={`${id}-skills-help`}
                  className="field h-28 resize-y"
                />
                <p id={`${id}-skills-help`} className="mt-1.5 text-sm text-ink-soft">
                  Separated by commas. Each job shows which of these it asks for, and which you&apos;re missing.
                </p>
              </div>
            </div>
          )}

          {step === "place" && (
            <div className="mt-2 flex flex-col gap-6">
              <p className="text-ink-soft">You&apos;ll only be shown jobs you can take.</p>
              <WorkPlaceFields
                draft={search}
                onChange={(draft) => {
                  setSearch(draft);
                  setError(null);
                }}
              />
              {canSearch && (
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4">
                  <input
                    type="checkbox"
                    checked={daily}
                    onChange={(event) => setDaily(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-brand"
                  />
                  <span className="text-sm">
                    <span className="block font-semibold">Find jobs for me every day</span>
                    <span className="block text-ink-soft">
                      The first search starts when you finish. You can switch this off in Settings.
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}

          {step === "sites" && (
            <div className="mt-2 flex flex-col gap-5">
              <p className="text-ink-soft">
                Remote jobs are searched for free. A key from one of these adds on-site jobs. You can skip
                this and add one later in Settings.
              </p>
              <SourceKeys
                saved={jobSearch.status?.keys ?? { apify: false, adzuna: false }}
                busy={jobSearch.busy}
                onAdd={jobSearch.addKey}
              />
            </div>
          )}

          {(error ?? jobSearch.error) && (
            <p
              role="alert"
              className="mt-6 rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger"
            >
              {error ?? jobSearch.error}
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {at > 0 ? (
              <button type="button" disabled={busy} onClick={() => go(steps[at - 1])} className="btn btn-quiet">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => go("about")} className="btn btn-quiet">
                {resume ? "Keep what was read" : "I don't have one"}
              </button>
            )}
            {step === "resume" ? (
              <button
                type="button"
                disabled={busy || (!file && !pasted.trim())}
                onClick={() => void readResume()}
                className="btn btn-primary"
              >
                {reading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {reading ? "Reading…" : "Read my resume"}
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={next} className="btn btn-primary">
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {saving ? "Setting up…" : isLast ? "Finish" : "Continue"}
                {!saving && !isLast && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  placeholder?: string;
  help?: string;
  autoComplete?: string;
}

function TextField({ label, value, onChange, optional, placeholder, help, autoComplete }: TextFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        maxLength={200}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="field"
      />
      {help && (
        <p id={`${id}-help`} className="mt-1.5 text-sm text-ink-soft">
          {help}
        </p>
      )}
    </div>
  );
}
