"use client";

import type { EmailDetail, EmailEventRecord } from "@repo/types";
import { CalendarClock, ExternalLink, Hourglass, ListChecks, Timer, Video } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { EMAIL_KIND_LABELS, formatWhen } from "@/lib/email-details";

const DETAIL: Record<EmailDetail["type"], { label: string; icon: typeof Timer }> = {
  time: { label: "When", icon: CalendarClock },
  deadline: { label: "Due", icon: Hourglass },
  duration: { label: "Takes", icon: Timer },
  link: { label: "Link", icon: Video },
  request: { label: "They ask", icon: ListChecks },
};

const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** What the employer has written about this application, newest first. */
export function ApplicationEmails({
  applicationId,
  onUndone,
}: {
  applicationId: string;
  /** `removed` when undoing the email that created the application. */
  onUndone: (removed: boolean) => void;
}) {
  const [emails, setEmails] = useState<EmailEventRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/emails?applicationId=${applicationId}`, { cache: "no-store" }).catch(() => null);
    if (response?.ok) setEmails((await response.json()) as EmailEventRecord[]);
  }, [applicationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const undo = async (email: EmailEventRecord) => {
    if (
      email.createdApplication &&
      !window.confirm("Remove this application? It was added from this email.")
    ) {
      return;
    }
    setUndoing(true);
    setError(null);
    const response = await fetch(`/api/emails/${email.id}/undo`, { method: "POST" }).catch(() => null);
    setUndoing(false);
    if (!response?.ok) {
      const reply = (await response?.json().catch(() => null)) as { message?: string } | null | undefined;
      setError(reply?.message ?? "That couldn't be undone. Please try again.");
      return;
    }
    onUndone(email.createdApplication);
    if (!email.createdApplication) await load();
  };

  if (emails.length === 0) return null;
  // Only the latest change can be taken back without tangling later ones.
  const undoable = emails.find((email) => email.state === "applied" && email.newStatus)?.id;

  return (
    <section aria-labelledby="emails-heading" className="card p-5 sm:p-6">
      <h2 id="emails-heading" className="text-lg font-bold text-ink">
        From your emails
      </h2>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <ol className="mt-4 flex flex-col gap-5">
        {emails.map((email) => (
          <li key={email.id} className="border-l-2 border-mint-line pl-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <p className="font-semibold text-ink">
                {EMAIL_KIND_LABELS[email.kind]}
                {email.state === "undone" && <span className="font-normal text-muted"> (undone)</span>}
              </p>
              <time dateTime={email.receivedAt} className="text-sm text-muted">
                {dayOf(email.receivedAt)}
              </time>
            </div>
            <p className="text-sm break-words text-ink-soft">
              {email.subject}, from {email.fromName}
            </p>

            {email.details.length > 0 && (
              <dl className="mt-3 flex flex-col gap-2">
                {email.details.map((detail) => {
                  const { label, icon: Icon } = DETAIL[detail.type];
                  const dated = detail.type === "time" || detail.type === "deadline";
                  return (
                    <div key={`${detail.type}-${detail.quote}`} className="flex gap-3 text-sm">
                      <dt className="flex w-24 shrink-0 items-center gap-1.5 self-start text-ink-soft">
                        <Icon className="h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
                        {label}
                      </dt>
                      <dd className="min-w-0 flex-1">
                        {detail.url ? (
                          <a
                            href={detail.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-brand-deep hover:underline"
                          >
                            {detail.text}
                          </a>
                        ) : (
                          <span className={dated ? "font-semibold text-ink" : "break-words text-ink"}>
                            {dated ? formatWhen(detail) : detail.text}
                          </span>
                        )}
                        {dated && (
                          <span className="block break-words text-ink-soft">&ldquo;{detail.quote}&rdquo;</span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <a
                href={email.gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-deep hover:underline"
              >
                Open email <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              {email.id === undoable && (
                <button
                  type="button"
                  onClick={() => void undo(email)}
                  disabled={undoing}
                  className="btn btn-quiet btn-sm"
                >
                  {email.createdApplication ? "This isn't mine, remove it" : "Undo this change"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
