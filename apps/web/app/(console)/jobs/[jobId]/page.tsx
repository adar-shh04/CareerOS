import { JobDetailPageView } from "@/components/jobs/job-detail-page-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

interface PageProps {
  params: Promise<{ jobId: string }>;
}

export default async function JobDetailPage({ params }: PageProps) {
  await requireConsoleSession();

  const { jobId } = await params;

  return (
    <PageTransition>
      <JobDetailPageView jobId={jobId} />
    </PageTransition>
  );
}
