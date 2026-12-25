"use client";

import { Loader2, Mail } from "lucide-react";
import Link from "next/link";

import { TimeAgo } from "@/components/home/time-ago";

import type { useGmail } from "./use-gmail";

/** One line above the board: is Gmail keeping it up to date? */
export function GmailBar({ gmail }: { gmail: ReturnType<typeof useGmail> }) {
  const { status, error, busy, connect, checkNow } = gmail;
  if (status?.demo) {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-soft">
        <Mail className="h-4 w-4 shrink-0 text-brand-deep" aria-hidden="true" />
        Gmail tracking filled this in from sample emails. Open a card to see what each one said.
      </p>
    );
  }
  if (!status?.available) return null;

  if (!status.connected || status.needsReconnect) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-mint-line bg-mint-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-brand-deep" aria-hidden="true" />
          <div>
            <p className="font-bold text-ink">
              {status.connected ? "Gmail needs you to connect again" : "Let Gmail keep this up to date"}
            </p>
            <p className="text-sm text-ink-soft">
              {error ??
                "CareerOS reads your job emails, adds what you applied to and moves each one along. It can't send or delete anything."}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => void connect()} disabled={busy} className="btn btn-primary shrink-0">
          {status.connected ? "Connect again" : "Connect Gmail"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft" aria-live="polite">
      {status.syncing ? (
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-brand-deep" aria-hidden="true" />
          {status.importing
            ? "Reading the last six months of job emails. This can take a minute or two."
            : "Checking Gmail…"}
        </span>
      ) : (
        <>
          <span className="inline-flex items-center gap-2">
            <Mail className="h-4 w-4 text-brand-deep" aria-hidden="true" />
            {error ?? status.lastError ? (
              <span>
                Gmail check failed: {error ?? status.lastError}{" "}
                <Link href="/settings" className="font-semibold text-brand-deep hover:underline">
                  Open settings
                </Link>
              </span>
            ) : status.lastSyncedAt ? (
              <span>
                Kept up to date by Gmail, checked <TimeAgo at={status.lastSyncedAt} />
              </span>
            ) : (
              "Gmail connected"
            )}
          </span>
          <button type="button" onClick={() => void checkNow()} disabled={busy} className="btn btn-quiet btn-sm">
            Check now
          </button>
        </>
      )}
    </div>
  );
}
