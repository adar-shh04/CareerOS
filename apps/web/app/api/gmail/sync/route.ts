import { forward } from "@/lib/bff";

export function POST() {
  return forward("/gmail/sync", { method: "POST" }, "Gmail could not be checked.");
}
