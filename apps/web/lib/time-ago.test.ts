import assert from "node:assert/strict";
import { test } from "node:test";

import { timeAgo } from "./time-ago";

const now = Date.parse("2026-12-25T12:00:00Z");
const before = (ms: number) => new Date(now - ms).toISOString();

void test("describes recent moments in words", () => {
  assert.equal(timeAgo(before(20_000), now), "just now");
  assert.equal(timeAgo(before(5 * 60_000), now), "5 min ago");
  assert.equal(timeAgo(before(3_600_000), now), "1 hour ago");
  assert.equal(timeAgo(before(5 * 3_600_000), now), "5 hours ago");
  assert.equal(timeAgo(before(26 * 3_600_000), now), "yesterday");
  assert.equal(timeAgo(before(3 * 86_400_000), now), "3 days ago");
});

void test("a clock slightly ahead of ours is still just now", () => {
  assert.equal(timeAgo(before(-5_000), now), "just now");
});
