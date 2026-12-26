import { proxyToApi } from "@/lib/proxy-api";

/** Better Auth runs in the API; the browser talks to it through this site. */
function handler(request: Request) {
  const { pathname, search } = new URL(request.url);
  return proxyToApi(request, `${pathname}${search}`);
}

export { handler as GET, handler as POST };
