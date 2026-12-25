"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ConsoleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[console] page failed to render:", error);
  }, [error]);

  return (
    <div className="card mx-auto mt-10 flex max-w-lg flex-col items-start gap-4 p-8" role="alert">
      <h1 className="text-2xl font-medium tracking-tight text-ink">This page couldn&apos;t load</h1>
      <p className="text-sm leading-relaxed text-ink-soft">
        Your data is safe. Try again, and if it keeps happening check that the CareerOS API is running.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/dashboard" className="btn btn-secondary">
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
