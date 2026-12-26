"use client";

import { CalendarClock } from "lucide-react";
import { useEffect, useState } from "react";

import type { TrackedApplication } from "@/lib/api";
import { describeDetail, hasNoReply } from "@/lib/email-details";

/** What the employer's emails add to a card: the next date, or a request. */
export function EmailBadges({ app }: { app: TrackedApplication }) {
  // The server doesn't know the reader's clock.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const { email } = app;
  if (!email) return null;

  return (
    <>
      {email.highlights.map((detail) =>
        detail.date || detail.time ? (
          <span
            key={detail.quote}
            className="inline-flex items-center gap-1 rounded-full border border-coral-line bg-coral-wash px-2.5 py-0.5 text-2xs font-semibold text-coral-deep"
          >
            <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
            {describeDetail(detail, email.lastKind)}
          </span>
        ) : (
          <span key={detail.quote} className="line-clamp-2 basis-full text-xs text-ink-soft">
            {detail.text}
          </span>
        ),
      )}
      {now !== null && hasNoReply(app, now) && (
        <span className="rounded-full border border-line bg-sunken px-2.5 py-0.5 text-2xs font-semibold text-ink-soft">
          No reply in 30 days
        </span>
      )}
    </>
  );
}
