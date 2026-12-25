import { getApiBaseUrl } from "./config";

/** Headers the API needs from the browser's request. Everything else stays here. */
const FORWARDED = ["accept", "content-type", "cookie", "origin", "referer", "user-agent", "x-forwarded-for"];

/**
 * Passes a browser request on to the API and its answer back, cookies
 * included. Keeping the browser on one address means the sign-in cookie
 * belongs to this site, even when the API runs on another domain.
 */
export async function proxyToApi(request: Request, path: string): Promise<Response> {
  const headers = new Headers();
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const answer = await fetch(`${getApiBaseUrl()}${path}`, {
    method: request.method,
    headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
    redirect: "manual",
    cache: "no-store",
  }).catch(() => null);
  if (!answer) {
    return Response.json({ message: "CareerOS can't be reached right now. Please try again." }, { status: 502 });
  }

  const reply = new Headers();
  for (const name of ["content-type", "location", "retry-after"]) {
    const value = answer.headers.get(name);
    if (value) reply.set(name, value);
  }
  for (const cookie of answer.headers.getSetCookie()) reply.append("set-cookie", cookie);
  reply.set("cache-control", "no-store");
  return new Response(answer.status === 204 ? null : answer.body, { status: answer.status, headers: reply });
}
