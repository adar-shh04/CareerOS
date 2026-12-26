import { forward } from "@/lib/bff";

export function GET(request: Request) {
  const given = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of ["state", "applicationId"]) {
    const value = given.get(key);
    if (value) query.set(key, value);
  }
  return forward(`/emails?${query.toString()}`, {}, "Emails could not be loaded.");
}
