import assert from "node:assert/strict";
import { test } from "node:test";

import { alsoKept, levelFrom, placeFrom, roleFrom, showDate } from "./onboarding";

void test("takes the job title out of a headline", () => {
  assert.equal(roleFrom("Staff Nurse | ICU"), "Staff Nurse");
  assert.equal(roleFrom(undefined), "");
});

void test("fills in the country only when it is sure", () => {
  assert.deepEqual(placeFrom("Pune, India"), { country: "IN", city: "Pune" });
  assert.deepEqual(placeFrom("Pune"), { country: "", city: "Pune" });
  assert.deepEqual(placeFrom(undefined), { country: "", city: "" });
});

void test("guesses the level from the years worked", () => {
  const job = (startDate: string, endDate?: string) => ({
    id: "1",
    title: "Nurse",
    company: "City",
    startDate,
    endDate,
    current: !endDate,
  });
  const now = new Date("2026-06-15");
  assert.equal(levelFrom([], now), "entry");
  assert.equal(levelFrom([job("2022-01")], now), "mid");
  assert.equal(levelFrom([job("2018-07", "2021-05"), job("2021-06")], now), "senior");
  assert.equal(levelFrom([job("2010")], now), "lead");
});

void test("shows dates as people write them", () => {
  assert.equal(showDate("2021-06"), "Jun 2021");
  assert.equal(showDate("2021"), "2021");
  assert.equal(showDate(undefined), "");
});

void test("says what else was kept", () => {
  assert.equal(
    alsoKept({
      identity: { fullName: "A" },
      certifications: [{ id: "1", name: "BLS" }],
      summary: "Nurse",
    }),
    "1 certificate, your summary",
  );
});
