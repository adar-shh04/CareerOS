"use client";

import { useEffect, useState } from "react";

import { timeAgo } from "@/lib/time-ago";

/** Rendered after mount: the server doesn't know the reader's clock or locale. */
export function TimeAgo({ at }: { at: string }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const update = () => setLabel(timeAgo(at, Date.now()));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [at]);

  return (
    <time dateTime={at} className="shrink-0">
      {label}
    </time>
  );
}
