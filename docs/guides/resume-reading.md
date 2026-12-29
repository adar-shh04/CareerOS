# How resumes are read

An uploaded resume fills in the career profile. With an AI key, the AI reads it. Without one, these rules do, for every profession.

## Steps

1. **Rebuild the page.** A PDF holds only words and their positions: bullets are often drawings, and columns run into each other. `pdf-layout.ts` uses the positions to find columns, join wrapped lines (a line wraps only if the next word would not have fitted) and tell what is indented under what. Word files are read from their real lists and tables (`docx-layout.ts`), LaTeX from its commands (`latex-to-text.ts`).
2. **Find the sections.** `resume-headings.ts` knows the words headings are made of. Every word must belong, so "Skills Trainer" is not a heading, and where headings look different from the text, "Training" in ordinary letters is a skill.
3. **Split each section into entries**, from dates, bullets and gaps.
4. **Tell the parts apart.** Dates in any style, words for jobs, employers, schools and degrees, and known places decide which piece is which (`resume-text.ts`). What isn't clear is left for the person to fill in, never made up.
5. **Check it.** The person sees and corrects everything before it is saved.

## Accuracy

Measured field by field (name, contact details, each job title, employer, date and bullet point, education, projects, skills, certificates) on 434 real PDF, Word and LaTeX files, made from 29 invented people in 12 page designs, 2 Word designs and 2 LaTeX templates.

| Resumes | Right on first try |
|---|---|
| The reader before this one | 24% |
| 1st unseen batch | 93.5% |
| 2nd unseen batch, made harder | 92.8% |
| 3rd unseen batch | **97.5%** |

After each batch the causes were fixed, so all four batches now score 99.7% to 100%. The unseen figure is the one to expect from a new resume.

`resume-reading.spec.ts` keeps 18 of these layouts, where every field must be right. The scripts that make and score the files are in `apps/api/test/resumes/bench`.

## Known limits

- Scanned resumes are pictures, with no text to read.
- Unusual layouts, or employers and job titles with no telling word, can put a field in the wrong place.
