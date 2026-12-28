# Third-Party Notices & Open Source Attribution

CareerOS leverages and builds upon the following open-source projects and libraries. We credit and acknowledge the original authors and licenses in accordance with open-source best practices.

---

## 1. opportune-jobMate

- **Repository:** `https://github.com/azrael-2704/opportune-jobMate`
- **Author / Copyright:** © 2024 Amartya Anayachala
- **License:** MIT License
- **Usage in CareerOS:** Reference architecture & logic source for resume parsing (`preprocessor/`), rule-based ATS evaluation (`analyzer/`), skill matching (`SkillBridge`/`CareerMatch`), and Jinja/DOCX resume building (`builder/`).

---

## 2. interviewstreet/hiring-agent (hackerrank-resume-ats)

- **Repository:** `https://github.com/interviewstreet/hiring-agent`
- **Author / Copyright:** HackerRank / Interviewstreet
- **License:** MIT License
- **Usage in CareerOS:** Evaluation rubric design, structured JSON extraction pipeline (`pdf.py`), category scoring rubric templates (`evaluator.py`, `prompts/templates/*.jinja`), and multi-provider LLM abstraction patterns.

---

## 3. TinyTeX and TeX Live

- **Website:** `https://yihui.org/tinytex` and `https://tug.org/texlive`
- **License:** TinyTeX is GPL-2; each TeX Live package has its own free licence
- **Usage in CareerOS:** Installed in the API's Docker image as a separate program (`pdflatex`) that makes resume PDFs. No TeX code is part of this repository.

---

### Notice & License Terms

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
