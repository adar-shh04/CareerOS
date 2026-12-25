import assert from "node:assert/strict";
import { test } from "node:test";

import type { ApplicationStatus, TrackedApplication } from "./api";
import { placeCard, toColumns } from "./application-board";

const card = (id: string, status: ApplicationStatus, boardPosition: number | null, day = 1) =>
  ({
    id,
    status,
    boardPosition,
    updatedAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00Z`,
  }) as TrackedApplication;

void test("cards not placed by hand come first, newest first", () => {
  const apps = [card("a", "saved", 0), card("old", "saved", null, 2), card("new", "saved", null, 9)];
  assert.deepEqual(toColumns(apps).saved, ["new", "old", "a"]);
});

void test("reorders within a column", () => {
  const apps = [card("a", "saved", 0), card("b", "saved", 1), card("c", "saved", 2)];
  assert.deepEqual(toColumns(placeCard(apps, "c", "saved", "a")).saved, ["c", "a", "b"]);
  assert.deepEqual(toColumns(placeCard(apps, "a", "saved", null)).saved, ["b", "c", "a"]);
});

void test("moves to another column at the drop place and leaves the rest alone", () => {
  const apps = [card("a", "saved", 0), card("b", "applied", 0), card("c", "applied", 1)];
  const columns = toColumns(placeCard(apps, "a", "applied", "c"));
  assert.deepEqual(columns.applied, ["b", "a", "c"]);
  assert.deepEqual(columns.saved, []);
});
