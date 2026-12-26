"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";

/** Opens a sandbox, which takes a few seconds the first time a server wakes. */
export function StartDemo({ className, label = "Try the demo" }: { className: string; label?: string }) {
  const [state, setState] = useState<"idle" | "opening" | "failed">("idle");

  const start = async () => {
    setState("opening");
    const response = await fetch("/api/demo", { method: "POST", redirect: "manual" }).catch(() => null);
    // A redirect we did not follow is the sign-in having worked.
    if (response?.type === "opaqueredirect") window.location.assign("/dashboard");
    else setState("failed");
  };

  return (
    <button type="button" className={className} onClick={() => void start()} disabled={state === "opening"} aria-live="polite">
      {state === "opening" ? "Opening the demo…" : state === "failed" ? "Couldn't open it. Try again" : label}{" "}
      <ArrowRight aria-hidden="true" />
    </button>
  );
}
