import { forward } from "@/lib/bff";

export function GET() {
  return forward("/job-search", {}, "Your job search could not be loaded.");
}

export async function PUT(request: Request) {
  const body: unknown = await request.json().catch(() => ({}));
  return forward("/job-search", { method: "PUT", body }, "Your job search could not be saved.");
}
