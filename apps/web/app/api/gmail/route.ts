import { forward } from "@/lib/bff";

export function GET() {
  return forward("/gmail", {}, "Gmail status could not be loaded.");
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { useAi?: boolean };
  return forward("/gmail", { method: "PATCH", body: { useAi: body.useAi } });
}

export function DELETE() {
  return forward("/gmail", { method: "DELETE" }, "Gmail could not be disconnected.");
}
