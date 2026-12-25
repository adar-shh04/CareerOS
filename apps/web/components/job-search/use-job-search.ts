"use client";

import type { JobSearchStatus, JobSourceKey } from "@repo/types";
import { useCallback, useEffect, useRef, useState } from "react";

import { type JobSearchDraft, toSetup } from "@/lib/job-search";

/** What the person is looking for. Keeps watching while a search runs. */
export function useJobSearch(onFinished?: () => void) {
  const [status, setStatus] = useState<JobSearchStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wasRunning = useRef(false);
  const finished = useRef(onFinished);
  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  const accept = useCallback((next: JobSearchStatus) => {
    if (wasRunning.current && !next.running) finished.current?.();
    wasRunning.current = next.running;
    setStatus(next);
  }, []);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/job-search", { cache: "no-store" }).catch(() => null);
    if (response?.ok) accept((await response.json()) as JobSearchStatus);
  }, [accept]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const running = status?.running ?? false;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void refresh(), 3_000);
    return () => clearInterval(timer);
  }, [running, refresh]);

  /** Runs one request; true when it worked. */
  const send = async (path: string, method: string, body?: unknown): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/job-search${path}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    }).catch(() => null);
    const answer = (await response?.json().catch(() => null)) as
      | (JobSearchStatus & { message?: string | string[] })
      | null
      | undefined;
    if (response?.ok && answer) {
      accept(answer);
    } else {
      const message = answer?.message;
      setError(
        (Array.isArray(message) ? message[0] : message) ??
          "Something went wrong. Please try again.",
      );
    }
    setBusy(false);
    return response?.ok ?? false;
  };

  return {
    status,
    error,
    busy,
    refresh,
    save: (draft: JobSearchDraft, more: { automatic?: boolean; monthlyLimitUsd?: number } = {}) =>
      send("", "PUT", { ...toSetup(draft), ...more }),
    run: () => send("/run", "POST"),
    addKey: (provider: JobSourceKey, key: string) => send("/keys", "PUT", { provider, key }),
    removeKey: (provider: JobSourceKey) => send(`/keys/${provider}`, "DELETE"),
  };
}
