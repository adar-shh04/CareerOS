# Onboarding: work in progress

Branch `feat/onboarding-that-helps`. Not finished: do not merge yet.

## What was wrong (proved 2026-12-29)

1. **The uploaded resume was thrown away.** Onboarding showed it for review, then sent only the name, role and skills. Jobs, education, projects, certificates, email and links were lost (`apps/web/app/onboarding/page.tsx`, `handleComplete`).
2. **The reader put things in the wrong place.** A nurse's job became "June 2021" at "Present"; bullet points became project names; a lawyer became a "Software Professional"; most skills were missed.
3. **Resumes never updated.** `WorkspaceService.completeOnboarding` and `ResumeProfileService.create` store generated LaTeX, so a resume stays as it was at sign-up even after the profile is filled in. PDF export shows this too.
4. **The headline typed in "About you" is dropped** and replaced by "Role · Field".
5. **Answers that change nothing:** career trajectory (never read), industry (only used in that headline), workspace name.
6. **Level** is used for searching but not for match scores, which count 0 years when no job has a date.

## Done on this branch

- `resume-text.ts`: one rule-based reader for every profession. `latex-to-text.ts` feeds LaTeX through it. `resume-dates.ts` turns any date into `YYYY-MM`.
- The AI path keeps every field (it used to drop links, locations and more) and is told never to invent anything.
- Checked by eye on the made-up resumes in `apps/api/test/resumes/` (nurse, lawyer, teacher, engineer) and by counts on 12 real LaTeX resumes: every job had a title, employer and start date.

## Left to do, in order

1. Fix 3 lint errors: `resume-parser.service.ts` (`withIds`) and `resume-text.ts` (`readSkills`, the `label`/`listed` types). Then run all API tests.
2. **Accuracy test on real files (owner's request: as close to 100% as possible, and explain how it was achieved).** The owner saw wrong project names and education, probably from a PDF. Make PDF, DOCX, LaTeX and text versions of many made-up resumes with known answers, including two-column layouts, and score every field. PDF has not been tested at all yet. Keep the score as an automated test. Report the measured number, never a promised 100%.
3. Send the imported resume when onboarding completes: accept `profile` and `headline` in `CompleteOnboardingDto`, save through `CareerProfileService`, add the account's email, and use the resume's own summary as `summaryGuidance`.
4. Make the review step editable (job title, employer, dates, education, projects), so a mistake can be fixed before saving.
5. Stop storing generated LaTeX. Store it only when someone changes it, and treat a saved source equal to the generated one as unchanged.
6. LaTeX generator: show `2021-06` as "Jun 2021", and cope with a missing employer.
7. Match scores: use the chosen level when no job has dates, read dates with `toYearMonth`, and raise `MATCHER_VERSION`.
8. Shorten onboarding: drop industry, trajectory and workspace name. Skip the job-site keys step for people who only want remote work.
9. Test as a new user, merge, check live.

## Paused 2026-12-29, later

- PDFs are now read from where each word sits on the page (`pdf-layout.ts`), Word files from their real lists (`docx-layout.ts`).
- Test set: 16 made-up people, 208 real PDF, Word and LaTeX files. Scripts in `apps/api/test/resumes/bench/` (they still point at a temporary folder).
- Scores, field by field: old reader 24% (tuning set). New reader 100% on the 8 people it was tuned with, **93.5% on 8 unseen people and 2 unseen layouts**. That second number is the honest one so far.
- The last commit has fixes for the unseen misses. **They have not been checked yet.** `test_tomasz-nowak_8.pdf` crashed the reader ("Cannot read properties of undefined (reading 'replace')"); confirm that is gone.
- Next: rescore both sets, then write a third batch of new people and layouts for the final number, since the second set is no longer unseen. Run lint and all API tests; the parser spec mocks `extractRawText` and `getText`, which are no longer used.

## Also asked for

- **Phones and tablets (live now):** the landing page header doesn't collapse on a phone, so its links wrap and run off the screen. Check every page at phone, tablet and desktop widths. Do this on its own branch from `main`, as it is visible to visitors.
- Done: the GitHub page links to `https://mlcareer.vercel.app`.
