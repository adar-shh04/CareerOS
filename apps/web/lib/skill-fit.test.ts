import assert from "node:assert/strict";
import { test } from "node:test";

import { describeSkillFit } from "./skill-fit";

const fit = (requiredSkills: string[], missingSkills?: string[]) =>
  describeSkillFit({ requiredSkills, missingSkills });

void test("says how many skills match and names the missing ones as the job spells them", () => {
  assert.equal(fit(["Go", "SQL", "React"], ["react"]), "You have 2 of the 3 skills it asks for. Missing: React.");
  assert.equal(fit(["A", "B", "C", "D", "E"], ["a", "b", "c", "d"]), "You have 1 of the 5 skills it asks for. Missing: A, B, C and 1 more.");
  assert.equal(fit(["Go", "SQL"], ["go", "sql"]), "It asks for Go, SQL, which your profile doesn't list.");
  assert.equal(fit(["Go", "SQL"], []), "You have all 2 skills it asks for.");
});

void test("says nothing when the job lists no skills or was never matched", () => {
  assert.equal(fit([], []), null);
  assert.equal(fit(["Go"]), null);
});
