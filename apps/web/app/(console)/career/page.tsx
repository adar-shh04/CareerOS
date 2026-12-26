import { CareerProfileView } from "@/components/career/career-profile-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function CareerProfilePage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <CareerProfileView />
    </PageTransition>
  );
}
