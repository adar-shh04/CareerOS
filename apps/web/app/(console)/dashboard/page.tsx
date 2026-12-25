import { redirect } from "next/navigation";
import React from "react";

import { CareerDashboardView } from "@/components/dashboard/career-dashboard-view";
import { PageTransition } from "@/components/ui/page-transition";
import {
  ApiError,
  fetchApplications,
  fetchCareerHandbook,
  fetchCareerProfile,
  listJobs,
} from "@/lib/api";
import { requireConsoleSession } from "@/lib/console-session";

export default async function DashboardPage() {
  const session = await requireConsoleSession();

  const displayName =
    session.user.name ??
    session.user.email.split("@")[0] ??
    "Member";

  // Real initial data fetching scoped to authenticated workspace
  let initialProfile = null;
  let initialJobs: Awaited<ReturnType<typeof listJobs>> = [];
  let initialApplications: Awaited<ReturnType<typeof fetchApplications>> = [];
  let initialHandbook: Awaited<ReturnType<typeof fetchCareerHandbook>> | null = null;

  let authenticationFailed = false;

  try {
    const [profileResult, jobsResult, appsResult, handbookResult] =
      await Promise.allSettled([
        fetchCareerProfile(session.token, session.workspace.id),
        listJobs(session.token, session.workspace.id, {
          limit: 6,
          hideDismissed: true,
        }),
        fetchApplications(session.token, session.workspace.id),
        fetchCareerHandbook(session.token, session.workspace.id),
      ]);

    // An authentication failure (401) means the session is no longer valid.
    const results = [profileResult, jobsResult, appsResult, handbookResult];
    authenticationFailed = results.some(
      (res) =>
        res.status === "rejected" &&
        res.reason instanceof ApiError &&
        res.reason.status === 401,
    );

    if (profileResult.status === "fulfilled") {
      initialProfile = profileResult.value;
    }
    if (jobsResult.status === "fulfilled") {
      initialJobs = jobsResult.value;
    }
    if (appsResult.status === "fulfilled") {
      initialApplications = appsResult.value;
    }
    if (handbookResult.status === "fulfilled") {
      initialHandbook = handbookResult.value;
    }
  } catch (err) {
    console.error("Dashboard initial data fetch error:", err);
  }

  // redirect() works by throwing; it must run outside the try/catch above or
  // the catch swallows it and the dashboard renders for a signed-out user.
  if (authenticationFailed) {
    redirect("/login");
  }

  return (
    <PageTransition>
      <CareerDashboardView
        initialProfile={initialProfile}
        initialJobs={initialJobs}
        initialApplications={initialApplications}
        initialHandbook={initialHandbook}
        userName={displayName}
      />
    </PageTransition>
  );
}
