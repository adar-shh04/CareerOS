import { ApplicationDetailView } from "@/components/applications/application-detail-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

interface PageProps {
  params: Promise<{ applicationId: string }>;
}

export default async function ApplicationDetailPage({ params }: PageProps) {
  await requireConsoleSession();

  const { applicationId } = await params;

  return (
    <PageTransition>
      <ApplicationDetailView applicationId={applicationId} />
    </PageTransition>
  );
}
