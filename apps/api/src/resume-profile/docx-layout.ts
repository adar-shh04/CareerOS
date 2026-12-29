import { NEW_COLUMN } from './pdf-layout';
import { isHeading } from './resume-headings';

/**
 * The text of a Word document converted to HTML, one paragraph per line.
 * Reading the plain text instead would lose which lines are bullets.
 */
export function layOutWord(html: string): string {
  // Tables inside tables are rare; the inner one is simply read as lines.
  const text = html.replace(
    /<tr>([\s\S]*?)<\/tr>/g,
    (_all, row: string) => `\n${layOutRow(row)}\n`,
  );
  return toText(text)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function layOutRow(row: string): string {
  const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)]
    .map(([, cell]) =>
      toText(cell)
        .split('\n')
        .map((line) => line.trimEnd())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0);
  // Columns with headings of their own are two halves of a page.
  if (cells.filter((lines) => lines.some(isHeading)).length > 1) {
    return cells.map((lines) => lines.join('\n')).join(`\n${NEW_COLUMN}\n`);
  }
  return [
    cells.map((lines) => lines[0]).join('\t'),
    ...cells.flatMap((lines) => lines.slice(1)),
  ].join('\n');
}

function toText(html: string): string {
  return html
    .replace(/<li>/g, '\n• ')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(?:p|h[1-6]|li|ul|ol|table)>/g, '\n')
    .replace(/<h[1-6][^>]*>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}
