"use client";

import type { JobLead, WorkspaceOverview } from "@repo/types";
import { ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useJobSearch } from "@/components/job-search/use-job-search";
import { JobMatchBadge } from "@/components/jobs/job-match-badge";
import { foundOn } from "@/lib/job-search";
import { describeSkillFit } from "@/lib/skill-fit";

import { TimeAgo } from "./time-ago";

type Decision = "saved" | "dismissed";

/** The best jobs nobody has decided on yet: keep or drop each one from here. */
export function JobLeads({ jobs }: { jobs: WorkspaceOverview["jobs"] }) {
  const router = useRouter();
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const { leads, undecided, newToday, search } = jobs;
  const decided = leads.filter((lead) => decisions[lead.id]).length;

  return (
    <section aria-labelledby="leads-heading" className="card min-w-0 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="leads-heading" className="text-xl font-medium tracking-tight text-ink">
          Jobs to decide on
        </h2>
        {undecided > 0 && (
          <Link href="/jobs" className="text-sm font-semibold text-brand-deep hover:underline">
            Open Job Radar
          </Link>
        )}
      </div>
      {undecided > 0 && (
        <p className="mt-1 text-sm text-ink-soft">
          {undecided > leads.length ? `Your best ${String(leads.length)} of ${String(undecided)}` : "Best match first"}
          {newToday > 0 && `. ${String(newToday)} added in the last day`}
        </p>
      )}
      {search === "running" && <SearchProgress />}

      {leads.length === 0 && search !== "running" && <NoLeads jobs={jobs} />}
      <ul className="mt-2 divide-y divide-line">
        {leads.map((lead) => (
          <LeadRow
            key={lead.id}
            lead={lead}
            decision={decisions[lead.id]}
            onDecide={(decision) =>
              setDecisions(({ [lead.id]: _, ...others }) =>
                decision ? { ...others, [lead.id]: decision } : others,
              )
            }
          />
        ))}
      </ul>
      {decided > 0 && (
        <button type="button" onClick={() => router.refresh()} className="btn btn-secondary btn-sm min-h-10 sm:min-h-0">
          {undecided > leads.length ? "Show the next jobs" : "Clear the ones you decided"}
        </button>
      )}
    </section>
  );
}

const REQUESTS = {
  save: { method: "POST", path: "/save" },
  dismiss: { method: "POST", path: "/dismiss" },
  restore: { method: "POST", path: "/restore" },
  unsave: { method: "PATCH", path: "/state", body: JSON.stringify({ isSaved: false }) },
} as const;

function LeadRow({
  lead,
  decision,
  onDecide,
}: {
  lead: JobLead;
  decision?: Decision;
  onDecide: (decision: Decision | null) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const source = foundOn(lead.source);
  const fit = describeSkillFit(lead);

  const send = async (request: keyof typeof REQUESTS, next: Decision | null) => {
    setSaving(true);
    setFailed(false);
    const { path, ...init } = REQUESTS[request];
    const response = await fetch(`/api/jobs/${lead.id}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json" },
    }).catch(() => null);
    setSaving(false);
    if (response?.ok) onDecide(next);
    else setFailed(true);
  };

  const error = failed && (
    <p role="alert" className="text-sm text-danger">
      That couldn&apos;t be saved. Please try again.
    </p>
  );

  if (decision) {
    return (
      <li className="py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
          <p role="status" className="min-w-0 flex-1 basis-48 break-words">
            {decision === "saved" ? "Saved" : "Hidden"}: {lead.title} at {lead.company}
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={() => void send(decision === "saved" ? "unsave" : "restore", null)}
            className="btn btn-quiet btn-sm min-h-10 sm:min-h-0"
          >
            Undo
          </button>
        </div>
        {error}
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold break-words text-ink">
            <Link href={`/jobs/${lead.id}`} className="hover:text-brand-deep hover:underline">
              {lead.title}
            </Link>
          </h3>
          <p className="mt-0.5 text-sm break-words text-ink-soft">
            <span className="font-semibold">{lead.company}</span>
            {lead.location && <span className="text-muted">, {lead.location}</span>}
          </p>
        </div>
        {lead.matchScore != null && <JobMatchBadge score={lead.matchScore} />}
      </div>
      {fit && <p className="text-sm leading-relaxed break-words text-ink-soft">{fit}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {lead.salaryRange && <span className="font-semibold text-ink">{lead.salaryRange}</span>}
        {lead.isRemote && !lead.location.startsWith("Remote") && <span>Remote</span>}
        {lead.needsVisa && <span className="font-semibold text-danger">Needs a visa</span>}
        {lead.postedAt && (
          <span>
            Posted <TimeAgo at={lead.postedAt} />
          </span>
        )}
        {source && <span>Found on {source}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void send("save", "saved")}
          aria-label={`Save ${lead.title}`}
          className="btn btn-secondary btn-sm min-h-10 sm:min-h-0"
        >
          Save
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void send("dismiss", "dismissed")}
          aria-label={`Hide ${lead.title}`}
          className="btn btn-quiet btn-sm min-h-10 sm:min-h-0"
        >
          Not for me
        </button>
        {lead.sourceUrl && (
          <a
            href={lead.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-quiet btn-sm min-h-10 sm:min-h-0"
          >
            Job ad <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
      {error}
    </li>
  );
}

/** Loads the new jobs by itself once the search ends. */
function SearchProgress() {
  const router = useRouter();
  const running = useJobSearch().status?.running;
  useEffect(() => {
    if (running === false) router.refresh();
  }, [running, router]);

  return (
    <p className="mt-2 flex items-center gap-2 text-sm text-ink-soft" role="status">
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-deep" aria-hidden="true" />
      Searching for jobs. They&apos;ll appear here in a few minutes.
    </p>
  );
}

function NoLeads({ jobs }: { jobs: WorkspaceOverview["jobs"] }) {
  const { search, total } = jobs;
  const text =
    search === "none"
      ? "Say what you do and where you can work, and CareerOS will find jobs you can take."
      : total > 0
        ? "You've decided on every job so far."
        : search === "idle"
          ? "The last search found nothing that fits. Try more job titles or places, or add a job yourself."
          : "Add a job you like to see how well it fits.";
  return (
    <div className="mt-2 flex flex-col gap-4">
      <p className="text-sm text-ink-soft">{text}</p>
      <div className="flex flex-wrap gap-2">
        {search === "none" && (
          <Link href="/settings#job-search" className="btn btn-primary">
            Set up job search
          </Link>
        )}
        {search === "idle" && (
          <Link href="/settings#job-search" className="btn btn-secondary">
            Change what to look for
          </Link>
        )}
        <Link href="/jobs" className={`btn ${search === "off" ? "btn-primary" : "btn-secondary"}`}>
          Add a job
        </Link>
      </div>
    </div>
  );
}
