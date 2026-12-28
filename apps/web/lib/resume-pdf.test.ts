import assert from "node:assert/strict";
import { test } from "node:test";

import { resumeFileName } from "./resume-pdf";

void test("names the file after the person, role and company", () => {
  assert.equal(
    resumeFileName("Asha Rao", "Data Engineer", "Tailspin"),
    "Asha Rao - Data Engineer - Tailspin.pdf",
  );
});

void test("leaves out what is missing and what a file name can't hold", () => {
  assert.equal(
    resumeFileName("Zoë", "Nurse / Midwife", undefined),
    "Zoë - Nurse Midwife.pdf",
  );
  assert.equal(resumeFileName("../..", null), "Resume.pdf");
});
