import { workspaceRequest } from "@/lib/api";
import { getServerSession } from "@/lib/server-session";

/** Relative on purpose: behind a proxy the server may not know its own address. */
const goTo = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

/** Google sends the browser back here after the consent page. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("error")) return goTo("/settings?gmail=cancelled");

  const session = await getServerSession({ fetchMetadata: false });
  if (!session) return goTo("/login?next=/settings");

  try {
    await workspaceRequest(session.token, session.workspace.id, "/gmail/callback", {
      method: "POST",
      body: { code: params.get("code") ?? "", state: params.get("state") ?? "" },
    });
    return goTo("/applications?gmail=connected");
  } catch (error) {
    const permission = error instanceof Error && error.message.includes("permission");
    return goTo(`/settings?gmail=${permission ? "permission" : "failed"}`);
  }
}
