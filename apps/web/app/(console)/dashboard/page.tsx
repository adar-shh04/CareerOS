import type { EmailEventRecord } from "@repo/types";
import { redirect } from "next/navigation";

import { HomeView } from "@/components/home/home-view";
import { PageTransition } from "@/components/ui/page-transition";
import { ApiError, fetchApplications, fetchWorkspaceOverview, workspaceRequest } from "@/lib/api";
import { requireConsoleSession } from "@/lib/console-session";

export default async function HomePage() {
  const session = await requireConsoleSession();
  const { token, workspace, user } = session;
  const [overview, applications, emails] = await Promise.all([
    fetchWorkspaceOverview(token, workspace.id),
    fetchApplications(token, workspace.id),
    workspaceRequest<EmailEventRecord[]>(token, workspace.id, "/emails?state=review"),
  ]).catch((error: unknown) => {
    // Signed out since the session check; anything else shows the error page.
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  });
  // The profile's name is the one they last chose; the account's is from sign-up.
  const name =
    [overview.profile?.fullName, user.name, user.email.split("@")[0]].find((n) => n?.trim())?.trim() ??
    "there";

  return (
    <PageTransition>
      <HomeView
        firstName={name.split(" ")[0] ?? name}
        overview={overview}
        applications={applications}
        emails={emails}
        serverNow={new Date().toISOString()}
      />
    </PageTransition>
  );
}
