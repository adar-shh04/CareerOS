import { CreateResumeProfileForm } from "@/components/resumes/create-resume-profile-form";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function NewResumeProfilePage() {
  await requireConsoleSession();

  return (
    <PageTransition>
      <CreateResumeProfileForm />
    </PageTransition>
  );
}
