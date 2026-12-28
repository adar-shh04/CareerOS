/**
 * What happens to LaTeX just before and after it is compiled: characters that
 * pdfLaTeX has no letter for, and errors put in words people can act on.
 */

/** Common characters pdfLaTeX cannot print on its own, with a stand-in. */
const STAND_INS: Record<string, string> = {
  '₹': 'Rs.\\,',
  '✓': '\\ensuremath{\\surd}',
  '✔': '\\ensuremath{\\surd}',
  '≥': '\\ensuremath{\\geq}',
  '≤': '\\ensuremath{\\leq}',
  '≈': '\\ensuremath{\\approx}',
  '≠': '\\ensuremath{\\neq}',
  '⇒': '\\ensuremath{\\Rightarrow}',
  '−': '\\ensuremath{-}',
  '●': '\\textbullet{}',
  '▪': '\\textbullet{}',
  '■': '\\textbullet{}',
  '◦': '\\ensuremath{\\circ}',
  '★': '\\ensuremath{\\star}',
  '‑': '-',
  '\u2009': ' ',
  '\u202f': ' ',
  '\u200b': '',
  '\u200c': '',
  '\u200d': '',
  '\u2060': '',
  '\ufe0f': '',
  '\ufeff': '',
};

/** Line breaks are never added or removed, so error line numbers still fit. */
export function prepareLatex(source: string): string {
  return Array.from(source.normalize('NFC'), (ch) => STAND_INS[ch] ?? ch).join(
    '',
  );
}

/** The first problem in a pdfLaTeX log, or null when it compiled cleanly. */
export function explainLatexLog(log: string): string | null {
  const letters = new Set(
    [...log.matchAll(/^! LaTeX Error: Unicode character (.+?) \(U\+/gm)].map(
      ([, letter]) => letter,
    ),
  );
  if (letters.size > 0) {
    const shown = [...letters].slice(0, 8).join(' ');
    return `The PDF can't show these characters yet: ${shown}. Replace them and try again.`;
  }

  const missing = /^! LaTeX Error: File `([^'\n]+)' not found/m.exec(log)?.[1];
  if (missing) {
    return missing.endsWith('.sty') || missing.endsWith('.cls')
      ? `This resume uses the LaTeX package "${missing.replace(/\.\w+$/, '')}", which isn't available here. Remove it or use another one.`
      : `This resume needs the file "${missing}". Pictures and extra files can't be used here.`;
  }

  const error = /^! (?:LaTeX Error: |Package \S+ Error: )?(.+)$/m.exec(log);
  if (!error?.[1]) return null;
  const line = /^l\.(\d+)/m.exec(log.slice(error.index))?.[1];
  const what = error[1].trim().replace(/\.$/, '');
  return `The LaTeX has a mistake${line ? ` on line ${line}` : ''}: ${what}.`;
}
