import { ResumeVersionViewer } from "@/components/resumes/resume-version-viewer";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

interface PageProps {
  params: Promise<{ resumeId: string; versionId: string }>;
}

export default async function ResumeVersionPage({ params }: PageProps) {
  await requireConsoleSession();

  const { resumeId, versionId } = await params;

  return (
    <PageTransition>
      <ResumeVersionViewer profileId={resumeId} versionId={versionId} />
    </PageTransition>
  );
}
