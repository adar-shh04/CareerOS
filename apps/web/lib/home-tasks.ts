import type { WorkspaceOverview } from "@repo/types";

import type { TrackedApplication } from "./api";
import { getReminders, reminderLabel } from "./application-reminders";
import { describeDetail, hasNoReply } from "./email-details";

/** One thing to do next, with a way to do it. */
export interface HomeTask {
  id: string;
  title: string;
  detail: string;
  href: string;
  /** Overdue or due today. */
  urgent?: boolean;
  /** Settles the task from Home. */
  action?: { label: string; path: string; method: "POST" | "PATCH"; body: object; done: string };
}

/** Lower comes first; within one rank, the earlier date, then the order given. */
enum Rank {
  Dated,
  Waiting,
  Profile,
  Apply,
  Silent,
}

const PROFILE_TASKS: { id: string; missing: (p: NonNullable<WorkspaceOverview["profile"]>) => boolean; title: string; detail: string }[] = [
  {
    id: "personal",
    missing: (p) => !p.hasIdentity,
    title: "Add your name and headline",
    detail: "They go on every resume",
  },
  {
    id: "experience",
    missing: (p) => p.roles === 0,
    title: "Add your experience",
    detail: "Your job matches are scored against it",
  },
  {
    id: "skills",
    missing: (p) => p.skills === 0,
    title: "Add your skills",
    detail: "They count the most when matching jobs",
  },
  {
    id: "education",
    missing: (p) => p.education === 0,
    title: "Add your education",
    detail: "Many jobs ask for it",
  },
];

const markApplied = (title: string) => ({
  label: "I've applied",
  done: `${title} is now under Applied.`,
});

/** What to do next, most pressing first. `today` is the reader's own day. */
export function getHomeTasks(
  overview: WorkspaceOverview,
  applications: TrackedApplication[],
  today: string,
  now: number,
): HomeTask[] {
  const found: { rank: Rank; date: string; task: HomeTask }[] = [];
  const add = (rank: Rank, task: HomeTask, date = "") => found.push({ rank, date, task });

  for (const app of applications) {
    if (app.status === "rejected" || app.status === "withdrawn") continue;
    const title = app.job?.title ?? "A job you track";
    const company = app.job?.company ?? "the company";
    const href = `/applications/${app.id}`;
    const path = `/api/applications/${app.id}`;
    const { email } = app;
    let covered = false;

    for (const detail of email?.highlights ?? []) {
      if (!detail.date) continue;
      covered = true;
      add(
        Rank.Dated,
        {
          id: `${app.id}-${detail.type}-${detail.date}`,
          title: `${company}: ${describeDetail(detail, email?.lastKind ?? "action")}`,
          detail: title,
          href,
          urgent: detail.date <= today,
        },
        detail.date,
      );
    }

    for (const reminder of getReminders(app, today)) {
      covered = true;
      const followUp = reminder.kind === "followUp";
      add(
        Rank.Dated,
        {
          id: `${app.id}-${reminder.kind}-${reminder.date}`,
          title: followUp ? `Follow up with ${company}` : `Apply for ${title}`,
          detail: `${followUp ? title : company}. ${reminderLabel(reminder)}`,
          href,
          urgent: reminder.urgency !== "soon",
          action: followUp
            ? { label: "Done", done: "Follow-up done.", path, method: "PATCH", body: { followUpAt: null } }
            : { ...markApplied(title), path, method: "PATCH", body: { status: "applied" } },
        },
        reminder.date,
      );
    }
    if (covered) continue;

    const request = email?.highlights[0];
    if (request) {
      add(Rank.Waiting, { id: `${app.id}-request`, title: `${company}: ${request.text}`, detail: title, href });
    } else if (app.status === "offer") {
      add(Rank.Waiting, { id: `${app.id}-offer`, title: `Answer the offer from ${company}`, detail: title, href });
    } else if (app.status === "saved") {
      add(Rank.Apply, {
        id: `${app.id}-apply`,
        title: `Apply for ${title}`,
        detail: company,
        href,
        action: { ...markApplied(title), path, method: "PATCH", body: { status: "applied" } },
      });
    } else if (hasNoReply(app, now)) {
      add(Rank.Silent, {
        id: `${app.id}-silent`,
        title: `No reply from ${company} in 30 days`,
        detail: `${title}. Follow up, or close it`,
        href,
      });
    }
  }

  const gap = overview.profile
    ? PROFILE_TASKS.find(({ missing }) => overview.profile && missing(overview.profile))
    : PROFILE_TASKS[0];
  if (gap) add(Rank.Profile, { id: gap.id, title: gap.title, detail: gap.detail, href: "/career" });

  for (const job of overview.jobs.toApply) {
    add(Rank.Apply, {
      id: `job-${job.id}`,
      title: `Apply for ${job.title}`,
      detail: job.company,
      href: `/jobs/${job.id}`,
      action: {
        ...markApplied(job.title),
        path: "/api/applications",
        method: "POST",
        body: { jobId: job.id, status: "applied" },
      },
    });
  }

  return found
    .sort((a, b) => a.rank - b.rank || a.date.localeCompare(b.date))
    .map(({ task }) => task);
}
