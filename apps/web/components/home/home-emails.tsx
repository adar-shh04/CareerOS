"use client";

import type { EmailEventRecord } from "@repo/types";
import { useRouter } from "next/navigation";

import { EmailReview } from "@/components/gmail/email-review";
import type { TrackedApplication } from "@/lib/api";

/** Emails waiting for an answer; the rest are on Applications. */
export function HomeEmails(props: { emails: EmailEventRecord[]; applications: TrackedApplication[] }) {
  const router = useRouter();
  return <EmailReview {...props} limit={2} onDone={() => router.refresh()} />;
}
