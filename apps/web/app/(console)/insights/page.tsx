import { MarketInsightsView } from "@/components/insights/market-insights-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function InsightsPage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <MarketInsightsView />
    </PageTransition>
  );
}
