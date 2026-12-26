import { forward } from "@/lib/bff";

/** Returns Google's consent page; the browser then goes there. */
export function POST() {
  return forward("/gmail/connect", { method: "POST" }, "Gmail could not be connected.");
}
