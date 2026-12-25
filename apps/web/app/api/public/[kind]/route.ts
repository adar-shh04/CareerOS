import { proxyToApi } from "@/lib/proxy-api";

/** The contact and feedback forms on the public pages. */
export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "contact" && kind !== "feedback") {
    return Response.json({ message: "Not found." }, { status: 404 });
  }
  return proxyToApi(request, `/public/${kind}`);
}
