import { forward } from "@/lib/bff";

export async function PUT(request: Request) {
  const body: unknown = await request.json().catch(() => ({}));
  return forward("/job-search/keys", { method: "PUT", body }, "The key could not be saved.");
}
