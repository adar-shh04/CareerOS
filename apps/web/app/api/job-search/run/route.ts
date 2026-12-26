import { forward } from "@/lib/bff";

/** Starts a search; it carries on in the background. */
export function POST() {
  return forward("/job-search/run", { method: "POST" }, "The search could not be started.");
}
