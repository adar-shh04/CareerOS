import type { EmailDetail, EmailKind } from "@repo/types";

import type { TrackedApplication } from "./api";

export const EMAIL_KIND_LABELS: Record<EmailKind, string> = {
  applied: "Application confirmed",
  action: "Something is needed from you",
  assessment: "Test or assessment",
  interview: "Interview",
  offer: "Offer",
  rejected: "Not selected",
};

const DAY = 86_400_000;
const NO_REPLY_DAYS = 30;

/** "Tue 15 Dec, 9:00 AM IST": the email's own day, time and zone. */
export function formatWhen({ date, time, zone, text }: EmailDetail): string {
  const day =
    date &&
    new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const clock =
    time &&
    new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
  const when = [day?.replace(",", ""), clock && [clock, zone].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  return when || text;
}

/** One line for a card: what, and when if it has a date. */
export function describeDetail(detail: EmailDetail, kind: EmailKind): string {
  if (detail.type === "deadline") return `Due ${formatWhen(detail)}`;
  if (detail.type === "time") {
    const what = kind === "interview" ? "Interview" : kind === "assessment" ? "Test" : "Be ready";
    return `${what} ${formatWhen(detail)}`;
  }
  return detail.text;
}

/** Confirmed by email a month ago and silent since. */
export function hasNoReply(app: TrackedApplication, now: number): boolean {
  return (
    app.status === "applied" &&
    app.email?.lastKind === "applied" &&
    now - Date.parse(app.email.lastAt) > NO_REPLY_DAYS * DAY
  );
}

/** The soonest dated thing any employer has asked for. */
export function nextAppointment(apps: TrackedApplication[]): string | null {
  const [next] = apps
    .flatMap((app) =>
      (app.email?.highlights ?? [])
        .filter((detail) => detail.date)
        .map((detail) => ({ app, detail, key: `${detail.date ?? ""}${detail.time ?? ""}` })),
    )
    .sort((a, b) => a.key.localeCompare(b.key));
  if (!next) return null;
  const due = next.detail.type === "deadline" ? "due " : "";
  return `${next.app.job?.company ?? "Interview"}, ${due}${formatWhen(next.detail)}`;
}
