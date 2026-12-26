import assert from "node:assert/strict";
import { test } from "node:test";

import {
  COUNTRIES,
  EMPTY_DRAFT,
  foundOn,
  missingAnswer,
  missingPlace,
  toDraft,
  toSetup,
  withHomeCountry,
} from "./job-search";

void test("asks for home, countries and remote before anything else", () => {
  let draft = { ...EMPTY_DRAFT, roles: "Teacher" };
  assert.match(missingPlace(draft) ?? "", /live in/);
  draft = withHomeCountry(draft, "IN");
  assert.match(missingPlace(draft) ?? "", /remote/);
  draft = { ...draft, remote: "no" };
  assert.equal(missingAnswer(draft), null);
  assert.match(missingAnswer({ ...draft, roles: " , " }) ?? "", /job title/);
  assert.match(missingPlace({ ...draft, countries: [] }) ?? "", /at least one country/);
});

void test("moving home follows only when no other country was chosen", () => {
  const india = withHomeCountry(EMPTY_DRAFT, "IN");
  assert.deepEqual(withHomeCountry(india, "DE").countries, [{ code: "DE", needsVisa: false }]);
  const both = { ...india, countries: [...india.countries, { code: "DE", needsVisa: true }] };
  assert.deepEqual(withHomeCountry(both, "DE").countries, [
    { code: "IN", needsVisa: false },
    { code: "DE", needsVisa: false },
  ]);
});

void test("saved answers come back the same", () => {
  const setup = {
    homeCountry: "IN",
    homeCity: null,
    countries: [{ code: "IN", needsVisa: false }],
    cities: ["Pune", "Mumbai"],
    remote: "yes" as const,
    roles: ["Staff Nurse", "ICU Nurse"],
    level: "mid" as const,
  };
  const { ...again } = toSetup(toDraft({ ...setup, automatic: true, monthlyLimitUsd: 4 }));
  assert.deepEqual(again, setup);
});

void test("names every country and source", () => {
  assert.ok(COUNTRIES.length > 200);
  assert.ok(COUNTRIES.every(({ code, name }) => name && name !== code));
  assert.equal(foundOn("linkedin"), "LinkedIn");
  assert.equal(foundOn("manual"), null);
});
