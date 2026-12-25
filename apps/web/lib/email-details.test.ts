import assert from "node:assert/strict";
import { test } from "node:test";

import type { EmailDetail } from "@repo/types";

import type { TrackedApplication } from "./api";
import { describeDetail, formatWhen, hasNoReply } from "./email-details";

const detail = (rest: Partial<EmailDetail>): EmailDetail => ({
  type: "time",
  text: "as written",
  quote: "",
  ...rest,
});

void test("shows the email's own day, time and zone", () => {
  assert.equal(
    formatWhen(detail({ date: "2026-12-15", time: "09:00", zone: "IST" })),
    "Tue 15 Dec, 9:00 AM IST",
  );
  assert.equal(formatWhen(detail({ time: "18:00" })), "6:00 PM");
  assert.equal(formatWhen(detail({})), "as written");
});

void test("says what a date is for", () => {
  const when = { date: "2026-12-15" };
  assert.equal(describeDetail(detail(when), "interview"), "Interview Tue 15 Dec");
  assert.equal(describeDetail(detail({ ...when, type: "deadline" }), "assessment"), "Due Tue 15 Dec");
  assert.equal(
    describeDetail(detail({ type: "request", text: "Bring your ID" }), "interview"),
    "Bring your ID",
  );
});

void test("notices a month of silence, only after a confirmation", () => {
  const now = Date.parse("2026-12-25T00:00:00Z");
  const app = (lastAt: string, lastKind = "applied", status = "applied") =>
    ({ status, email: { lastAt, lastKind, highlights: [] } }) as unknown as TrackedApplication;
  assert.equal(hasNoReply(app("2026-11-01T00:00:00Z"), now), true);
  assert.equal(hasNoReply(app("2026-12-01T00:00:00Z"), now), false);
  assert.equal(hasNoReply(app("2026-11-01T00:00:00Z", "assessment", "screening"), now), false);
});
