"use client";

import type { JobSearchRemote } from "@repo/types";
import { X } from "lucide-react";
import { useId } from "react";

import {
  COUNTRIES,
  countryName,
  type JobSearchDraft,
  withHomeCountry,
} from "@/lib/job-search";

interface FieldsProps {
  draft: JobSearchDraft;
  onChange: (draft: JobSearchDraft) => void;
}

const MOST_COUNTRIES = 5;

export function HomeFields({ draft, onChange }: FieldsProps) {
  const id = useId();
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-country`} className="mb-1.5 block text-sm font-semibold text-ink">
          Country you live in
        </label>
        <select
          id={`${id}-country`}
          value={draft.homeCountry}
          onChange={(event) => onChange(withHomeCountry(draft, event.target.value))}
          className="field"
        >
          <option value="">Choose a country</option>
          {COUNTRIES.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-city`} className="mb-1.5 block text-sm font-semibold text-ink">
          City <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={`${id}-city`}
          type="text"
          value={draft.homeCity}
          maxLength={80}
          onChange={(event) => onChange({ ...draft, homeCity: event.target.value })}
          className="field"
        />
      </div>
    </div>
  );
}

const REMOTE_CHOICES: { value: JobSearchRemote; label: string; detail: string }[] = [
  { value: "yes", label: "Yes, as well", detail: "Remote and on-site jobs" },
  { value: "only", label: "Only remote", detail: "Nothing on-site" },
  { value: "no", label: "No", detail: "On-site and hybrid only" },
];

export function WorkPlaceFields({ draft, onChange }: FieldsProps) {
  const id = useId();
  const chosen = new Set(draft.countries.map((country) => country.code));
  const home = draft.homeCountry ? countryName(draft.homeCountry) : "";

  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-ink">Do you want remote work?</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {REMOTE_CHOICES.map(({ value, label, detail }) => (
            <label
              key={value}
              className={`cursor-pointer rounded-xl border p-3 text-sm transition-colors has-focus-visible:border-brand ${
                draft.remote === value ? "border-brand bg-mint-soft" : "border-line hover:bg-canvas"
              }`}
            >
              <input
                type="radio"
                name={`${id}-remote`}
                value={value}
                checked={draft.remote === value}
                onChange={() => onChange({ ...draft, remote: value })}
                className="sr-only"
              />
              <span className="block font-semibold text-ink">{label}</span>
              <span className="block text-ink-soft">{detail}</span>
            </label>
          ))}
        </div>
        {home && draft.remote !== "" && draft.remote !== "no" && (
          <p className="mt-2 text-sm text-ink-soft">
            You&apos;ll only see remote jobs that accept people in {home}.
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor={`${id}-add`} className="mb-1.5 block text-sm font-semibold text-ink">
          Countries to look for work in
        </label>
        {draft.countries.length > 0 && (
          <ul className="mb-2 flex flex-col gap-2">
            {draft.countries.map((country) => (
              <li
                key={country.code}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line px-3 py-2 text-sm"
              >
                <span className="font-semibold text-ink">{countryName(country.code)}</span>
                {country.code !== draft.homeCountry && (
                  <label className="flex items-center gap-2 text-ink-soft">
                    <input
                      type="checkbox"
                      checked={country.needsVisa}
                      onChange={(event) =>
                        onChange({
                          ...draft,
                          countries: draft.countries.map((other) =>
                            other.code === country.code
                              ? { ...other, needsVisa: event.target.checked }
                              : other,
                          ),
                        })
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    I&apos;d need a visa to work here
                  </label>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${countryName(country.code)}`}
                  onClick={() =>
                    onChange({
                      ...draft,
                      countries: draft.countries.filter((other) => other.code !== country.code),
                    })
                  }
                  className="ml-auto rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {draft.countries.length < MOST_COUNTRIES && (
          <select
            id={`${id}-add`}
            value=""
            onChange={(event) => {
              const code = event.target.value;
              if (!code) return;
              onChange({
                ...draft,
                // Assume a visa is needed until told otherwise.
                countries: [...draft.countries, { code, needsVisa: code !== draft.homeCountry }],
              });
            }}
            className="field"
          >
            <option value="">{chosen.size > 0 ? "Add another country" : "Choose a country"}</option>
            {COUNTRIES.filter(({ code }) => !chosen.has(code)).map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        )}
        <p className="mt-2 text-sm text-ink-soft">Jobs anywhere else are never shown.</p>
      </div>

      {draft.remote !== "only" && chosen.has(draft.homeCountry) && (
        <div>
          <label htmlFor={`${id}-cities`} className="mb-1.5 block text-sm font-semibold text-ink">
            Only these cities in {home} <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id={`${id}-cities`}
            type="text"
            value={draft.cities}
            onChange={(event) => onChange({ ...draft, cities: event.target.value })}
            aria-describedby={`${id}-cities-help`}
            className="field"
          />
          <p id={`${id}-cities-help`} className="mt-2 text-sm text-ink-soft">
            Separate them with commas. Leave it empty to look everywhere.
          </p>
        </div>
      )}
    </div>
  );
}
