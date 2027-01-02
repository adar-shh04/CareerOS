import assert from "node:assert/strict";
import { test } from "node:test";

import type { WorkspaceOverview } from "@repo/types";

import type { TrackedApplication } from "./api";
import { getHomeTasks } from "./home-tasks";

const TODAY = "2027-01-02";
const NOW = Date.parse("2027-01-02T12:00:00Z");

const overview = (
  toApply: WorkspaceOverview["jobs"]["toApply"] = [],
  profile: Partial<WorkspaceOverview["profile"]> = {},
) =>
  ({
    profile: { hasIdentity: true, roles: 1, skills: 3, education: 1, certifications: 0, ...profile },
    jobs: { toApply },
  }) as unknown as WorkspaceOverview;

const app = (id: string, rest: object) =>
  ({
    id,
    status: "applied",
    job: { title: `Role ${id}`, company: `Company ${id}` },
    ...rest,
  }) as unknown as TrackedApplication;

const titles = (apps: TrackedApplication[], from = overview()) =>
  getHomeTasks(from, apps, TODAY, NOW).map((task) => task.title);

void test("nothing to do means nothing listed", () => {
  assert.deepEqual(titles([app("a", {})]), []);
  assert.deepEqual(
    titles([app("a", { status: "rejected", followUpAt: "2027-01-01T00:00:00Z" })]),
    [],
  );
});

void test("dated things come first, soonest first, then the rest", () => {
  const apps = [
    app("silent", { email: { lastKind: "applied", lastAt: "2026-11-01T00:00:00Z", highlights: [] } }),
    app("saved", { status: "saved" }),
    app("offer", { status: "offer" }),
    app("interview", {
      status: "interview",
      email: {
        lastKind: "interview",
        lastAt: "2027-01-01T00:00:00Z",
        highlights: [{ type: "time", date: "2027-01-05", text: "", quote: "" }],
      },
    }),
    app("late", { followUpAt: "2026-12-31T00:00:00Z" }),
  ];
  assert.deepEqual(titles(apps, overview([], { education: 0 })), [
    "Follow up with Company late",
    "Company interview: Interview Tue 5 Jan",
    "Answer the offer from Company offer",
    "Add your education",
    "Apply for Role saved",
    "No reply from Company silent in 30 days",
  ]);
});

void test("an application with a deadline is listed once, and can be settled", () => {
  const [task, ...rest] = getHomeTasks(
    overview(),
    [app("a", { status: "saved", deadlineAt: "2027-01-02T00:00:00Z" })],
    TODAY,
    NOW,
  );
  assert.equal(rest.length, 0);
  assert.equal(task?.detail, "Company a. Deadline due today");
  assert.equal(task.urgent, true);
  assert.deepEqual(task.action?.body, { status: "applied" });
});

void test("a saved job with no application starts one", () => {
  const [task] = getHomeTasks(
    overview([{ id: "j1", title: "Nurse", company: "Adatum" }]),
    [],
    TODAY,
    NOW,
  );
  assert.equal(task?.href, "/jobs/j1");
  assert.equal(task.action?.method, "POST");
  assert.deepEqual(task.action.body, { jobId: "j1", status: "applied" });
});

void test("someone with no profile is asked to start one", () => {
  assert.deepEqual(titles([], { ...overview(), profile: null }), ["Add your name and headline"]);
});
