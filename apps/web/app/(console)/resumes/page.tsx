import { ResumeStudioOverview } from "@/components/resumes/resume-studio-overview";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function ResumesPage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <ResumeStudioOverview />
    </PageTransition>
  );
}
