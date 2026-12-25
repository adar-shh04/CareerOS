import { ApplicationTrackerView } from "@/components/applications/application-tracker-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function ApplicationsPage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <ApplicationTrackerView />
    </PageTransition>
  );
}
