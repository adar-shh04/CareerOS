import { redirect } from "next/navigation";
import { cache } from "react";

import { getServerSession } from "./server-session";

/**
 * Session for a console page. Sends signed-out users to /login and unfinished
 * workspaces to /onboarding. Cached per request, so the console layout and the
 * page it renders share one lookup.
 */
export const requireConsoleSession = cache(async () => {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.needsOnboarding) redirect("/onboarding");
  return session;
});
