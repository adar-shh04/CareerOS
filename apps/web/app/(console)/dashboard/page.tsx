import { redirect } from "next/navigation";

import { HomeView } from "@/components/home/home-view";
import { PageTransition } from "@/components/ui/page-transition";
import { ApiError, fetchApplications, fetchWorkspaceOverview } from "@/lib/api";
import { requireConsoleSession } from "@/lib/console-session";

export default async function HomePage() {
  const session = await requireConsoleSession();
  const { token, workspace, user } = session;
  const name = user.name ?? user.email.split("@")[0] ?? "there";

  const [overview, applications] = await Promise.all([
    fetchWorkspaceOverview(token, workspace.id),
    fetchApplications(token, workspace.id),
  ]).catch((error: unknown) => {
    // Signed out since the session check; anything else shows the error page.
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  });

  return (
    <PageTransition>
      <HomeView
        firstName={name.split(" ")[0] ?? name}
        overview={overview}
        applications={applications}
      />
    </PageTransition>
  );
}
