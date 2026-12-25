import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { TimeAgo } from "./time-ago";

interface AreaCardProps {
  href: string;
  name: string;
  icon: LucideIcon;
  /** The one fact worth knowing about this area right now. */
  headline: string;
  detail: string;
  /** What last happened here. Omitted when nothing has yet. */
  last?: { text: string; at: string } | null;
  /** Shown in place of `last` when there is none. */
  empty?: string;
  children?: ReactNode;
}

/** One area of the console: where it stands and what was last done in it. */
export function AreaCard({ href, name, icon: Icon, headline, detail, last, empty = "Nothing here yet", children }: AreaCardProps) {
  return (
    <Link
      href={href}
      className="card group flex min-h-52 flex-col p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-brand"
    >
      <span className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-brand-deep transition-colors group-hover:bg-brand group-hover:text-white">
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <span className="text-sm font-bold text-ink-soft">{name}</span>
      </span>
      <span className="mt-4 text-xl font-medium tracking-tight text-balance text-ink">{headline}</span>
      <span className="mt-1 text-sm text-ink-soft">{detail}</span>
      {children}
      <span className="min-h-4 flex-1" />
      <span className="flex items-baseline justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
        {last ? (
          <>
            <span className="truncate">{last.text}</span>
            <TimeAgo at={last.at} />
          </>
        ) : (
          empty
        )}
      </span>
    </Link>
  );
}
