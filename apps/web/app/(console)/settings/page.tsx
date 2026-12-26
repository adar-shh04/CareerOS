import { AccountSettingsView } from "@/components/settings/account-settings-view";
import { PageTransition } from "@/components/ui/page-transition";
import { requireConsoleSession } from "@/lib/console-session";

export default async function SettingsPage() {
  const session = await requireConsoleSession();

  const displayName =
    session.user.name ?? session.user.email.split("@")[0] ?? "User";

  return (
    <PageTransition>
      <AccountSettingsView
        userName={displayName}
        userEmail={session.user.email}
        workspaceName={session.workspace.name}
        workspaceSlug={session.workspace.slug}
      />
    </PageTransition>
  );
}
