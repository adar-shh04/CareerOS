import assert from "node:assert/strict";
import { test } from "node:test";

import { compileLatexToHtml } from "./latex-engine";

const SOURCE = String.raw`\begin{document}
\header{Experience}
\textbf{Acme, Senior Engineer}\hfill 2022 - Present\\
\begin{itemize}
  \item Built the billing service
\end{itemize}
\textbf{CloudFlow, Engineer}\hfill 2019 - 2022\\
\begin{itemize}[leftmargin=*]
  \item Migrated the frontend
\end{itemize}
\header{Skills}
TypeScript, React
\ 
\end{document}`;

void test("the preview keeps every bullet and every role after the first list", () => {
  const html = compileLatexToHtml(SOURCE).html;
  for (const text of ["Built the billing service", "CloudFlow", "Migrated the frontend", "TypeScript, React"]) {
    assert.ok(html.includes(text), `missing: ${text}`);
  }
});

void test("a control space is not printed as a backslash", () => {
  const html = compileLatexToHtml(SOURCE).html;
  assert.doesNotMatch(html, /React\s*\\/);
});
