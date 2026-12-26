import { connection } from "next/server";

/** True on the public demo. Read per request, so one build serves both. */
export async function isDemo(): Promise<boolean> {
  await connection();
  return process.env.DEMO_MODE === "true";
}
