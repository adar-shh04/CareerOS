import { ResumeProfileWorkspace } from "@/components/resumes/resume-profile-workspace";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

interface PageProps {
  params: Promise<{ resumeId: string }>;
}

export default async function ResumeProfilePage({ params }: PageProps) {
  await requireConsoleSession();

  const { resumeId } = await params;

  return (
    <PageTransition>
      <ResumeProfileWorkspace profileId={resumeId} />
    </PageTransition>
  );
}
