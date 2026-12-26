"use client";

import type { GmailStatus } from "@repo/types";
import { useCallback, useEffect, useRef, useState } from "react";

const messageOf = async (response: Response | null) => {
  const body = (await response?.json().catch(() => null)) as { message?: string } | null | undefined;
  return body?.message ?? "Something went wrong. Please try again.";
};

/** The connected mailbox. Keeps watching while emails are being read. */
export function useGmail(onSynced?: () => void) {
  const [status, setStatus] = useState<GmailStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wasWorking = useRef(false);
  const synced = useRef(onSynced);
  useEffect(() => {
    synced.current = onSynced;
  }, [onSynced]);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/gmail", { cache: "no-store" }).catch(() => null);
    if (!response?.ok) return;
    const next = (await response.json()) as GmailStatus;
    if (wasWorking.current && !next.syncing) synced.current?.();
    wasWorking.current = next.syncing;
    setStatus(next);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const working = status?.syncing ?? false;
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void refresh(), 2_000);
    return () => clearInterval(timer);
  }, [working, refresh]);

  /** Runs one request; true when it worked. */
  const send = async (path: string, method: string, body?: unknown): Promise<Response | null> => {
    setBusy(true);
    setError(null);
    const response = await fetch(path, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    }).catch(() => null);
    if (!response?.ok) setError(await messageOf(response));
    setBusy(false);
    return response?.ok ? response : null;
  };

  return {
    status,
    error,
    busy,
    refresh,
    connect: async () => {
      const response = await send("/api/gmail/connect", "POST");
      if (response) window.location.assign(((await response.json()) as { url: string }).url);
    },
    checkNow: async () => {
      if (!(await send("/api/gmail/sync", "POST"))) return;
      wasWorking.current = true;
      setStatus((current) => current && { ...current, syncing: true });
    },
    disconnect: async () => {
      if (await send("/api/gmail", "DELETE")) await refresh();
    },
    setUseAi: async (useAi: boolean) => {
      if (await send("/api/gmail", "PATCH", { useAi })) await refresh();
    },
  };
}
