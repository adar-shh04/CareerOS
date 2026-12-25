import type { ReactNode } from "react";
import { ViewTransition } from "react";

/**
 * Fades the old page out and the new one in. Goes in each page, not the
 * layout, so that navigation unmounts one and mounts the next.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
