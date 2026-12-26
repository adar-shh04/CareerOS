"use client";

import type { JobSourceKey } from "@repo/types";
import { Check } from "lucide-react";
import { useId, useState } from "react";

interface SourceKeysProps {
  saved: Record<JobSourceKey, boolean>;
  busy: boolean;
  onAdd: (provider: JobSourceKey, key: string) => Promise<boolean>;
  onRemove?: (provider: JobSourceKey) => void;
}

/** Keys that open up more job sites. Both are optional. */
export function SourceKeys({ saved, busy, onAdd, onRemove }: SourceKeysProps) {
  return (
    <div className="flex flex-col gap-4">
      <KeyRow
        name="Adzuna"
        detail="Free. On-site jobs in 19 countries, including India, the UK and the US."
        link="https://developer.adzuna.com/signup"
        parts={["App ID", "App key"]}
        saved={saved.adzuna}
        busy={busy}
        onAdd={(key) => onAdd("adzuna", key)}
        onRemove={onRemove && (() => onRemove("adzuna"))}
      />
      <KeyRow
        name="Apify"
        detail="Adds Indeed, LinkedIn and Naukri. Searches use your Apify credit, up to the limit you set."
        link="https://console.apify.com/settings/integrations"
        parts={["API token"]}
        saved={saved.apify}
        busy={busy}
        onAdd={(key) => onAdd("apify", key)}
        onRemove={onRemove && (() => onRemove("apify"))}
      />
    </div>
  );
}

interface KeyRowProps {
  name: string;
  detail: string;
  link: string;
  parts: string[];
  saved: boolean;
  busy: boolean;
  onAdd: (key: string) => Promise<boolean>;
  onRemove?: () => void;
}

function KeyRow({ name, detail, link, parts, saved, busy, onAdd, onRemove }: KeyRowProps) {
  const id = useId();
  const [values, setValues] = useState(() => parts.map(() => ""));
  const complete = values.every((value) => value.trim());

  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">{name}</h3>
        {saved && (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-good">
            <Check className="h-4 w-4" aria-hidden="true" /> Key added
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        {detail}{" "}
        {!saved && (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-brand-deep hover:underline"
          >
            Get a key
          </a>
        )}
      </p>
      {saved ? (
        onRemove && (
          <button type="button" onClick={onRemove} disabled={busy} className="btn btn-quiet btn-sm mt-2">
            Remove key
          </button>
        )
      ) : (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          {parts.map((part, index) => (
            <div key={part} className="flex-1">
              <label htmlFor={`${id}-${String(index)}`} className="mb-1 block text-sm text-ink-soft">
                {part}
              </label>
              <input
                id={`${id}-${String(index)}`}
                type="password"
                autoComplete="off"
                value={values[index]}
                onChange={(event) =>
                  setValues(values.map((value, i) => (i === index ? event.target.value : value)))
                }
                className="field"
              />
            </div>
          ))}
          <button
            type="button"
            disabled={busy || !complete}
            onClick={() => {
              void onAdd(values.map((value) => value.trim()).join(":")).then((added) => {
                if (added) setValues(parts.map(() => ""));
              });
            }}
            className="btn btn-secondary"
          >
            Add key
          </button>
        </div>
      )}
    </div>
  );
}
