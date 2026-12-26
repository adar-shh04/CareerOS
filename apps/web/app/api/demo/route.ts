import { proxyToApi } from "@/lib/proxy-api";

/** Opens a private demo sandbox and signs the visitor in to it. */
export async function POST(request: Request) {
  const answer = await proxyToApi(request, "/public/demo");
  if (!answer.ok) return answer;
  answer.headers.set("location", "/dashboard");
  return new Response(null, { status: 303, headers: answer.headers });
}
