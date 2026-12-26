import { JobBoard } from "@/components/jobs/job-board";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function SavedJobsPage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <JobBoard initialSavedOnly={true} />
    </PageTransition>
  );
}
