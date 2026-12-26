"use client";

import { Radar } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

import {
  EMPTY_DRAFT,
  type JobSearchDraft,
  missingAnswer,
  splitList,
  toDraft,
} from "@/lib/job-search";

import { HomeFields, WorkPlaceFields } from "./place-fields";
import { SourceKeys } from "./source-keys";
import { useJobSearch } from "./use-job-search";

const LEVELS: { value: JobSearchDraft["level"]; label: string }[] = [
  { value: "entry", label: "Just starting (0–2 years)" },
  { value: "mid", label: "Some experience (3–5 years)" },
  { value: "senior", label: "Experienced (6–10 years)" },
  { value: "lead", label: "Leading others" },
  { value: "executive", label: "Director or above" },
];

/** What Job Radar looks for, where, and with which keys. */
export function JobSearchSettings() {
  const id = useId();
  const { status, error, busy, save, run, addKey, removeKey } = useJobSearch();
  const [draft, setDraft] = useState<JobSearchDraft>(EMPTY_DRAFT);
  const [automatic, setAutomatic] = useState(true);
  const [limit, setLimit] = useState("4");
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // So a problem shows next to what caused it.
  const [usingKeys, setUsingKeys] = useState(false);

  // Fill the form once; later refreshes must not undo what is being typed.
  const setup = status?.setup;
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (!setup || filled) return;
    setDraft(toDraft(setup));
    setAutomatic(setup.automatic);
    setLimit(String(setup.monthlyLimitUsd));
    setFilled(true);
  }, [setup, filled]);

  const change = (next: JobSearchDraft) => {
    setDraft(next);
    setSaved(false);
  };

  const submit = async () => {
    setUsingKeys(false);
    const missing =
      missingAnswer(draft) ??
      (splitList(draft.roles).length > 5 ? "Add up to 5 job titles." : null);
    setProblem(missing);
    if (missing) return;
    const amount = Number(limit);
    const worked = await save(draft, {
      automatic,
      ...(Number.isFinite(amount) && amount >= 0 ? { monthlyLimitUsd: amount } : {}),
    });
    setSaved(worked);
    setFilled(true);
  };

  const alert = problem ?? (usingKeys ? null : error);

  return (
    <section id="job-search" className="card scroll-mt-24 p-5 sm:p-6" aria-labelledby={`${id}-heading`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mint-soft text-brand-deep">
          <Radar className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-heading`} className="text-lg font-bold text-ink">
            Job search
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            What Job Radar looks for, and where you can take a job.
          </p>

          {!status ? (
            <p className="mt-4 text-sm text-muted">Loading…</p>
          ) : !status.available ? (
            <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm text-ink-soft">
              Switched off in the demo.
            </p>
          ) : (
            <div className="mt-5 flex flex-col gap-6">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
                className="flex flex-col gap-5"
              >
                <div>
                  <label htmlFor={`${id}-roles`} className="mb-1.5 block text-sm font-semibold text-ink">
                    Job titles
                  </label>
                  <input
                    id={`${id}-roles`}
                    type="text"
                    value={draft.roles}
                    onChange={(event) => change({ ...draft, roles: event.target.value })}
                    aria-describedby={`${id}-roles-help`}
                    className="field"
                  />
                  <p id={`${id}-roles-help`} className="mt-2 text-sm text-ink-soft">
                    Up to 5, separated by commas. For example: Staff Nurse, ICU Nurse.
                  </p>
                </div>
                <div>
                  <label htmlFor={`${id}-level`} className="mb-1.5 block text-sm font-semibold text-ink">
                    Experience
                  </label>
                  <select
                    id={`${id}-level`}
                    value={draft.level}
                    onChange={(event) =>
                      change({ ...draft, level: event.target.value as JobSearchDraft["level"] })
                    }
                    className="field"
                  >
                    {LEVELS.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <HomeFields draft={draft} onChange={change} />
                <WorkPlaceFields draft={draft} onChange={change} />
                <label className="flex items-center gap-3 text-sm font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={automatic}
                    onChange={(event) => {
                      setAutomatic(event.target.checked);
                      setSaved(false);
                    }}
                    className="h-4 w-4 accent-brand"
                  />
                  Search once a day by itself
                </label>
                {status.keys.apify && (
                  <div>
                    <label htmlFor={`${id}-limit`} className="mb-1.5 block text-sm font-semibold text-ink">
                      Most to spend on Apify in a month (US$)
                    </label>
                    <input
                      id={`${id}-limit`}
                      type="number"
                      min={0}
                      max={1000}
                      step="0.5"
                      value={limit}
                      onChange={(event) => {
                        setLimit(event.target.value);
                        setSaved(false);
                      }}
                      className="field sm:max-w-40"
                    />
                    <p className="mt-2 text-sm text-ink-soft">
                      Searches stop once your whole Apify account has spent this much.
                    </p>
                  </div>
                )}
                {alert && (
                  <p role="alert" className="rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger">
                    {alert}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={busy} className="btn btn-primary">
                    Save
                  </button>
                  {status.setup && (
                    <button
                      type="button"
                      onClick={() => {
                        setUsingKeys(false);
                        void run();
                      }}
                      disabled={busy || status.running}
                      className="btn btn-secondary"
                    >
                      {status.running ? "Searching…" : "Search now"}
                    </button>
                  )}
                  <span aria-live="polite" className="text-sm text-ink-soft">
                    {saved && "Saved."}{" "}
                    {status.running && (
                      <Link href="/jobs" className="font-semibold text-brand-deep hover:underline">
                        See results in Job Radar
                      </Link>
                    )}
                  </span>
                </div>
              </form>

              <div className="border-t border-line pt-5">
                <h3 className="text-sm font-bold text-ink">More job sites</h3>
                <p className="mb-3 mt-1 text-sm text-ink-soft">
                  Without a key you only get remote jobs. Add one to find on-site jobs too.
                </p>
                <SourceKeys
                  saved={status.keys}
                  busy={busy}
                  onAdd={(provider, key) => {
                    setUsingKeys(true);
                    return addKey(provider, key);
                  }}
                  onRemove={(provider) => {
                    setUsingKeys(true);
                    void removeKey(provider);
                  }}
                />
                {usingKeys && error && (
                  <p role="alert" className="mt-3 rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger">
                    {error}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
