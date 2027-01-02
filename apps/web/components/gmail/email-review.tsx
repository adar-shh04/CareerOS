"use client";

import type { ConfirmEmailInput, EmailEventRecord } from "@repo/types";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { TrackedApplication } from "@/lib/api";
import { EMAIL_KIND_LABELS } from "@/lib/email-details";

const NEW = "new";

/** Emails CareerOS wouldn't act on without asking. */
export function EmailReview({
  emails,
  applications,
  onDone,
  limit = emails.length,
}: {
  emails: EmailEventRecord[];
  applications: TrackedApplication[];
  onDone: () => void;
  /** Show this many, with a link to the rest. */
  limit?: number;
}) {
  if (emails.length === 0) return null;

  return (
    <section aria-labelledby="review-heading" className="card p-5">
      <h2 id="review-heading" className="font-bold text-ink">
        {emails.length === 1 ? "1 email needs your answer" : `${String(emails.length)} emails need your answer`}
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {emails.slice(0, limit).map((email) => (
          <ReviewItem key={email.id} email={email} applications={applications} onDone={onDone} />
        ))}
      </ul>
      {emails.length > limit && (
        <Link
          href="/applications"
          className="mt-4 inline-block text-sm font-semibold text-brand-deep hover:underline"
        >
          See all {emails.length} in Applications
        </Link>
      )}
    </section>
  );
}

function ReviewItem({
  email,
  applications,
  onDone,
}: {
  email: EmailEventRecord;
  applications: TrackedApplication[];
  onDone: () => void;
}) {
  const sameCompany = applications.filter(
    (app) => email.company && app.job?.company.toLowerCase().includes(email.company.toLowerCase()),
  );
  const [target, setTarget] = useState(sameCompany[0]?.id ?? NEW);
  const [company, setCompany] = useState(email.company ?? "");
  const [role, setRole] = useState(email.role ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (action: "confirm" | "dismiss", body?: ConfirmEmailInput) => {
    setSaving(true);
    setError(null);
    const response = await fetch(`/api/emails/${email.id}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    }).catch(() => null);
    if (response?.ok) {
      onDone();
      return;
    }
    const reply = (await response?.json().catch(() => null)) as { message?: string } | null | undefined;
    setError(reply?.message ?? "That couldn't be saved. Please try again.");
    setSaving(false);
  };

  return (
    <li className="flex flex-col gap-3 py-4 last:pb-0 2xl:flex-row 2xl:items-end 2xl:justify-between 2xl:gap-6">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-brand-deep">{EMAIL_KIND_LABELS[email.kind]}</p>
        <p className="mt-0.5 font-semibold break-words text-ink">{email.subject}</p>
        <p className="text-sm text-ink-soft">
          {email.fromName}. {email.reviewReason}{" "}
          <a
            href={email.gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-brand-deep hover:underline"
          >
            Open email <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </p>
        {error && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
      </div>

      <form
        className="flex flex-wrap items-end gap-2 2xl:shrink-0 2xl:justify-end"
        onSubmit={(event) => {
          event.preventDefault();
          void send("confirm", target === NEW ? { company, role } : { applicationId: target });
        }}
      >
        <label className="w-full text-xs font-semibold text-ink-soft sm:w-56">
          This is about
          <select value={target} onChange={(event) => setTarget(event.target.value)} className="field mt-1">
            <option value={NEW}>A new application</option>
            {[...sameCompany, ...applications.filter((app) => !sameCompany.includes(app))].map((app) => (
              <option key={app.id} value={app.id}>
                {app.job?.company}: {app.job?.title}
              </option>
            ))}
          </select>
        </label>
        {target === NEW && (
          <>
            <label className="w-full text-xs font-semibold text-ink-soft sm:w-36">
              Company
              <input
                required
                maxLength={100}
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="w-full text-xs font-semibold text-ink-soft sm:w-44">
              Role
              <input
                maxLength={200}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="field mt-1"
              />
            </label>
          </>
        )}
        <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
          {target === NEW ? "Track it" : "Link it"}
        </button>
        <button type="button" disabled={saving} onClick={() => void send("dismiss")} className="btn btn-quiet btn-sm">
          Ignore
        </button>
      </form>
    </li>
  );
}
