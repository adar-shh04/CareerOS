"use client";

import { Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { TimeAgo } from "@/components/home/time-ago";

import { useGmail } from "./use-gmail";

const OUTCOMES: Record<string, string> = {
  cancelled: "Gmail wasn't connected. You can try again whenever you like.",
  permission: "CareerOS needs permission to read Gmail. Connect again and leave the box ticked.",
  failed: "Gmail couldn't be connected. Please try again.",
};

/** Connect, check and disconnect the mailbox job emails are read from. */
export function GmailSettings() {
  const { status, error, busy, connect, checkNow, disconnect, setUseAi } = useGmail();
  const outcome = OUTCOMES[useSearchParams().get("gmail") ?? ""];
  const problem = error ?? (status?.connected ? null : outcome);

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="gmail-heading">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mint-soft text-brand-deep">
          <Mail className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="gmail-heading" className="text-lg font-bold text-ink">
            Gmail tracking
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            CareerOS finds confirmations, interviews and rejections in your inbox and updates your
            applications for you. It can only read, never send or delete.
          </p>

          {problem && (
            <p role="alert" className="mt-4 rounded-xl border border-danger-line bg-danger-wash px-4 py-3 text-sm text-danger">
              {problem}
            </p>
          )}

          {!status ? (
            <p className="mt-4 text-sm text-muted">Loading…</p>
          ) : status.demo ? (
            <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm text-ink-soft">
              Switched off in the demo. The applications you see here were filled in from sample
              emails by the same feature.
            </p>
          ) : !status.available ? (
            <p className="mt-4 rounded-xl bg-canvas px-4 py-3 text-sm text-ink-soft">
              This server isn&apos;t set up for Gmail yet. Whoever runs it needs to add Google
              credentials. The steps are in <span className="font-semibold">docs/guides/gmail-setup.md</span>.
            </p>
          ) : !status.connected ? (
            <button
              type="button"
              onClick={() => void connect()}
              disabled={busy}
              className="btn btn-primary mt-4"
            >
              Connect Gmail
            </button>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              <div className="rounded-xl bg-canvas px-4 py-3 text-sm">
                <p className="truncate font-semibold text-ink">{status.emailAddress}</p>
                <p className="mt-0.5 text-ink-soft" aria-live="polite">
                  {status.needsReconnect ? (
                    "Google needs you to connect again."
                  ) : status.syncing ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      {status.importing ? "Reading the last six months of job emails…" : "Checking for new emails…"}
                    </span>
                  ) : status.lastError ? (
                    `Last check failed: ${status.lastError}`
                  ) : status.lastSyncedAt ? (
                    <>
                      Checked <TimeAgo at={status.lastSyncedAt} />.{" "}
                      <Link href="/applications" className="font-semibold text-brand-deep hover:underline">
                        {status.tracked === 1 ? "1 application" : `${String(status.tracked)} applications`} tracked
                      </Link>
                    </>
                  ) : (
                    "Connected"
                  )}
                </p>
              </div>

              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={status.useAi}
                  disabled={busy || (!status.aiAvailable && !status.useAi)}
                  onChange={(event) => void setUseAi(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand"
                />
                <span>
                  <span className="font-semibold text-ink">Use AI when an email doesn&apos;t clearly name the company or role</span>
                  <span className="mt-0.5 block text-ink-soft">
                    {status.aiAvailable
                      ? "Sends the text of those emails to your AI provider. Everything else stays on this server."
                      : "Add an AI key below to turn this on."}
                  </span>
                </span>
              </label>

              <div className="flex flex-wrap gap-2">
                {status.needsReconnect ? (
                  <button type="button" onClick={() => void connect()} disabled={busy} className="btn btn-primary btn-sm">
                    Connect again
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void checkNow()}
                    disabled={busy || status.syncing}
                    className="btn btn-secondary btn-sm"
                  >
                    Check now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Disconnect Gmail? Your applications stay as they are, but stop updating.")) {
                      void disconnect();
                    }
                  }}
                  disabled={busy}
                  className="btn btn-quiet btn-sm"
                >
                  Disconnect
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
