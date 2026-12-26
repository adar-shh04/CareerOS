import { AICoachView } from "@/components/ai-coach/ai-coach-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function AICoachPage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <AICoachView />
    </PageTransition>
  );
}
