import type { ReactNode } from "react";

import { ConsoleShell } from "@/components/console/console-shell";
import { requireConsoleSession } from "@/lib/console-session";

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const session = await requireConsoleSession();

  return (
    <ConsoleShell
      userName={session.user.name ?? session.user.email.split("@")[0] ?? "Member"}
      userEmail={session.user.email}
      userAvatar={session.user.avatar}
    >
      {children}
    </ConsoleShell>
  );
}
