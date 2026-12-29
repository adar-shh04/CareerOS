import { isHeading } from './resume-headings';

/** One run of text on a PDF page, as pdf.js reports it. */
export interface PdfPiece {
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
  font?: string;
  /** The file wrote it as one run with the line above. */
  flows?: boolean;
}

/** Text on one line with no wide gap in it. */
interface Cell {
  text: string;
  x: number;
  right: number;
  /** The fonts it starts and ends in: bold and regular differ. */
  opens?: string;
  closes?: string;
  /** Where the words begin after a bullet mark. */
  wordsAt?: number;
}

interface Line {
  cells: Cell[];
  y: number;
  size: number;
  flows: boolean;
}

/** Marks the start of another column: what follows is not part of the last section. */
export const NEW_COLUMN = '\f';
/** Marks a line with a heading's words but not its looks, e.g. a skill. */
export const NOT_HEADING = '\u2060';

const MARK = /^[•●▪■◆◇♦❖➤►◦‣⁃∙·*–—-]$/u;
const LEADING_MARK = /^[•●▪■◆◇♦❖➤►◦‣⁃∙·*–—-]\s+/u;

/**
 * Turns positioned text back into the resume it came from. PDFs hold only
 * words and where they are: bullets are often drawings, wrapped lines are
 * separate, and columns run into each other. Here the positions say which
 * lines belong together, which are indented under another, and which column
 * they are in.
 *
 * Every paragraph comes out as one line, bullets start with "• ", and a gap
 * in a line becomes a tab.
 */
export function layOutPages(pages: PdfPiece[][]): string {
  const read = pages.map((pieces) => toLines(pieces));
  const gutter = read.map(findGutter).find((x) => x !== undefined);
  if (gutter === undefined) {
    return writeColumn(read, tightSpacing(read), ordinaryLook(read));
  }

  const header: Line[][] = [];
  const left: Line[][] = [];
  const right: Line[][] = [];
  pages.forEach((pieces, page) => {
    const crossing = read[page].filter((line) =>
      line.cells.some((cell) => cell.x < gutter && cell.right > gutter),
    );
    header.push(crossing);
    // Each side is read again on its own: lines beside each other are rarely
    // at quite the same height, and their spacing matters.
    const apart = pieces.filter(
      (piece) =>
        !crossing.some((line) => Math.abs(line.y - piece.y) < line.size * 0.4),
    );
    left.push(toLines(apart.filter((piece) => piece.x < gutter)));
    right.push(toLines(apart.filter((piece) => piece.x >= gutter)));
  });
  // Measured over the whole file: a narrow column may have no wrapped line.
  const tight = tightSpacing([...header, ...left, ...right]);
  const looksOrdinary = ordinaryLook([...header, ...left, ...right]);
  return [header, left, right]
    .map((column) => writeColumn(column, tight, looksOrdinary))
    .filter(Boolean)
    .join(`\n${NEW_COLUMN}\n`);
}

function toLines(pieces: PdfPiece[]): Line[] {
  const rows: { y: number; size: number; pieces: PdfPiece[] }[] = [];
  for (const piece of pieces) {
    if (!piece.text) continue;
    const row = rows.find(
      (known) => Math.abs(known.y - piece.y) < Math.max(known.size, 6) * 0.4,
    );
    if (row) {
      row.pieces.push(piece);
      if (piece.size > row.size) {
        row.size = piece.size;
        row.y = piece.y;
      }
    } else if (piece.text.trim()) {
      rows.push({ y: piece.y, size: piece.size || 10, pieces: [piece] });
    }
  }

  return rows
    .sort((a, b) => b.y - a.y)
    .map((row) => {
      const cells: Cell[] = [];
      const words = row.pieces
        .filter((piece) => piece.text.trim())
        .sort((a, b) => a.x - b.x);
      for (const piece of words) {
        const last = cells.at(-1);
        // LaTeX prints an accent on its own, over a letter already there.
        if (last && ACCENT.test(piece.text.trim()) && piece.x < last.right) {
          last.text = accentAt(last, piece);
          continue;
        }
        const gap = last ? piece.x - last.right : Infinity;
        if (last && (gap < row.size || MARK.test(last.text))) {
          if (MARK.test(last.text)) last.wordsAt = piece.x;
          const joined =
            gap > row.size * 0.12 &&
            !/\s$/.test(last.text) &&
            !/^\s/.test(piece.text);
          last.text += (joined ? ' ' : '') + piece.text;
          last.right = Math.max(last.right, piece.x + piece.width);
          last.closes = piece.font;
        } else {
          cells.push({
            text: piece.text,
            x: piece.x,
            right: piece.x + piece.width,
            opens: piece.font,
            closes: piece.font,
          });
        }
      }
      return {
        y: row.y,
        size: row.size,
        flows: words[0].flows === true,
        cells: cells.map((cell) => ({
          ...cell,
          text: closeUp(joinAccents(cell.text)),
        })),
      };
    });
}

/** "S K I L L S" is one word with its letters spread out. */
function closeUp(text: string): string {
  return /^(?:\p{L} {1,4}){3,}\p{L}$/u.test(text.trim())
    ? text
        .trim()
        .split(/ {2,}/)
        .map((word) => word.replace(/ /g, ''))
        .join(' ')
    : text;
}

const ACCENT = new RegExp('^(?:[¨´`ˆ˜¸ˇ˚]|\\p{M})$', 'u');

/** Puts a lone accent before the letter it was printed over. */
function accentAt(cell: Cell, accent: PdfPiece): string {
  const perLetter = (cell.right - cell.x) / Math.max(cell.text.length, 1);
  const at = Math.max(0, Math.round((accent.x - cell.x) / perLetter));
  return cell.text.slice(0, at) + accent.text.trim() + cell.text.slice(at);
}

/** LaTeX places accents on their own, before the letter: "¨u" is "ü". */
function joinAccents(text: string): string {
  const marks: Record<string, string> = {
    '¨': '\u0308',
    '´': '\u0301',
    ˆ: '\u0302',
    '˜': '\u0303',
    '¸': '\u0327',
    ˇ: '\u030c',
    '˚': '\u030a',
  };
  const accent = `[${Object.keys(marks).join('')}]|\\p{M}`;
  return text
    .replace(
      new RegExp(`\\s?(${accent})\\s?(\\p{L})`, 'gu'),
      (_all, mark: string, letter: string) => letter + (marks[mark] ?? mark),
    )
    .replace(/ı(?=\p{M})/gu, 'i')
    .normalize('NFC');
}

/**
 * Where the page splits into two columns, if it does. A gap alone is not
 * enough, as dates often stand apart from the text: both sides must have
 * headings of their own.
 */
function findGutter(lines: Line[]): number | undefined {
  const cells = lines.flatMap((line) => line.cells);
  if (cells.length < 8) return undefined;
  const from = Math.min(...cells.map((cell) => cell.x));
  const to = Math.max(...cells.map((cell) => cell.right));
  const headings = cells.filter((cell) => isHeading(cell.text));
  let best: { x: number; crossing: number } | undefined;

  const starts = new Set(headings.map((cell) => Math.round(cell.x)));
  for (const start of [...starts].slice(0, 30)) {
    const x = start - 3;
    if (x < from + (to - from) * 0.18 || x > from + (to - from) * 0.85)
      continue;
    const besides = headings.filter((cell) => cell.right < x);
    const beyond = headings.filter((cell) => cell.x > x);
    if (besides.length === 0 || beyond.length === 0) continue;
    const top = Math.max(
      ...lines
        .filter((line) =>
          line.cells.some(
            (cell) => besides.includes(cell) || beyond.includes(cell),
          ),
        )
        .map((line) => line.y),
    );
    // Text may cross only above the first heading: that is the page's header.
    const crossing = lines.filter(
      (line) =>
        line.y <= top &&
        line.cells.some((cell) => cell.x < x && cell.right > x),
    ).length;
    if (crossing === 0 && (!best || beyond.length > best.crossing)) {
      best = { x, crossing: beyond.length };
    }
  }
  return best?.x;
}

function writeColumn(
  pages: Line[][],
  tight: Map<number, number>,
  looksOrdinary: (line: Line) => boolean,
): string {
  const all = pages.flat();
  if (all.length === 0) return '';
  const edge = Math.max(
    ...all.flatMap((line) => line.cells.map((cell) => cell.right)),
  );
  const spacing = usualSpacing(pages);
  const someFlow = all.some((line) => line.flows);
  const out: string[] = [];
  /** Where the lines of the current section that aren't bullets start. */
  let anchors: number[] = [];
  let inSection = false;
  let previous: {
    line: Line;
    textX: number;
    /** A bullet whose words start to the right of its mark. */
    hangs: boolean;
    page: number;
  } | null = null;

  pages.forEach((lines, page) => {
    for (const line of lines) {
      const first = line.cells[0];
      const text = line.cells
        .map((cell) => cell.text.trim())
        .join('\t')
        .replace(/^([•●▪■◆◇♦❖➤►◦‣⁃∙·*–—-])\s*\t/u, '$1 ');
      const marked = LEADING_MARK.test(text);
      const samePage: boolean = previous?.page === page;
      const gap = previous && samePage ? previous.line.y - line.y : 0;

      const named = isHeading(text) && line.cells.length === 1;
      if (named && looksOrdinary(line)) {
        out.push(NOT_HEADING + text);
        previous = null;
        continue;
      }
      if (named) {
        out.push('', text);
        anchors = [];
        inSection = true;
        previous = null;
        continue;
      }
      const close =
        !samePage || gap <= (tight.get(sizeKey(line)) ?? line.size * 1.4) + 0.9;
      const goesOn =
        previous !== null &&
        !marked &&
        (!samePage || gap < line.size * 1.6) &&
        // Under a marked bullet, whatever lines up with its words is part of it.
        ((previous.hangs &&
          line.cells.length === 1 &&
          Math.abs(first.x - previous.textX) < 2.5) ||
          wraps(previous.line, previous.textX, line, edge, close, someFlow));
      if (previous && goesOn) {
        const last = out.length - 1;
        out[last] = joinWrapped(out[last], text);
        previous = { ...previous, line, page };
        continue;
      }

      if (previous && gap > spacing * 1.3) out.push('');
      const hung =
        inSection &&
        anchors.length > 0 &&
        first.x > Math.min(...anchors) + 5 &&
        !anchors.some((x) => Math.abs(x - first.x) < 2.5);
      if (marked) {
        out.push(`• ${text.replace(LEADING_MARK, '')}`);
      } else if (hung) {
        out.push(`• ${text}`);
      } else {
        out.push(text);
        anchors.push(...line.cells.map((cell) => cell.x));
      }
      previous = {
        line,
        page,
        hangs: marked && first.wordsAt !== undefined,
        textX: first.wordsAt ?? first.x,
      };
    }
  });
  return out.join('\n').trim();
}

/**
 * Whether a line carries on from the one above: it starts in the same place,
 * and its first word would not have fitted at the end of that line.
 */
function wraps(
  above: Line,
  textX: number,
  line: Line,
  edge: number,
  /** As close together as lines of one paragraph. */
  close: boolean,
  /** This file marks which lines were written as one. */
  someFlow: boolean,
): boolean {
  if (line.cells.length > 1 || above.cells.length > 1) return false;
  if (Math.abs(above.size - line.size) > 0.6) return false;
  const [cell] = line.cells;
  if (Math.abs(cell.x - textX) > Math.max(line.size * 1.1, 8)) return false;
  const [before] = above.cells;
  const text = before.text.trim();
  const [word] = cell.text.trim().split(/\s+/);
  const perLetter = (cell.right - cell.x) / Math.max(cell.text.length, 1);
  const left = edge - before.right;

  // Mid-sentence: the words themselves say it carries on.
  const long = before.right - before.x > (edge - before.x) * 0.5;
  if (
    long &&
    (UNFINISHED.test(text) ||
      (/^\p{Ll}[\p{L}'’,;-]*$/u.test(word) && !/[.!?]$/.test(text)))
  ) {
    return true;
  }
  // "Skills: ..." opens something of its own.
  if (!close || /^\p{Lu}[\p{L}\s&]{2,30}:\s/u.test(cell.text)) return false;
  if (someFlow && line.flows) return true;
  if (left > perLetter * (word.length + 1) * 1.15 + line.size * 0.3) {
    return false;
  }
  // A capital may start something new: another font or room to spare says so.
  return !someFlow && before.closes === cell.opens && left <= line.size * 2.5;
}

/** Nothing ends with one of these, so the next line belongs to it. */
const UNFINISHED =
  /(?:,|&|\b(?:a|an|the|of|and|or|with|to|for|from|near|between|their|its|our|my))$/i;

function joinWrapped(above: string, below: string): string {
  // A word split at the end of a line, unless the hyphen is its own.
  return /\p{Ll}-$/u.test(above) && /^\p{Ll}/u.test(below)
    ? `${above}${below}`
    : `${above} ${below}`;
}

/** The distance between two ordinary lines of this column. */
function usualSpacing(pages: Line[][]): number {
  const gaps = pages
    .flatMap((lines) =>
      lines.slice(1).map((line, index) => lines[index].y - line.y),
    )
    .filter((gap) => gap > 4)
    .sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length * 0.3)] ?? 14;
}

const sizeKey = (line: Line) => Math.round(line.size * 2);

/** How close lines of one paragraph are, for each size of text. */
function tightSpacing(pages: Line[][]): Map<number, number> {
  const gaps = new Map<number, number[]>();
  for (const lines of pages) {
    lines.slice(1).forEach((line, index) => {
      const above = lines[index];
      const gap = above.y - line.y;
      if (sizeKey(above) !== sizeKey(line) || gap < line.size * 0.9) return;
      gaps.set(sizeKey(line), [...(gaps.get(sizeKey(line)) ?? []), gap]);
    });
  }
  return new Map(
    [...gaps].map(([size, found]) => {
      const sorted = found.sort((a, b) => a - b);
      return [size, sorted[Math.floor(sorted.length * 0.05)]];
    }),
  );
}

const look = (line: Line) =>
  `${String(sizeKey(line))}/${line.cells[0].opens ?? ''}`;

/**
 * Tells whether a line looks like the body of the text. Where headings stand
 * out, "Training" in ordinary letters is a skill and not a new section.
 */
function ordinaryLook(pages: Line[][]): (line: Line) => boolean {
  const lines = pages.flat();
  const letters = new Map<string, number>();
  for (const line of lines) {
    const length = line.cells.reduce((sum, cell) => sum + cell.text.length, 0);
    letters.set(look(line), (letters.get(look(line)) ?? 0) + length);
  }
  const [body] = [...letters].sort((a, b) => b[1] - a[1])[0] ?? [''];
  const headings = lines.filter(
    (line) => line.cells.length === 1 && isHeading(line.cells[0].text),
  );
  const standOut = headings.filter((line) => look(line) !== body).length;
  return (line) => standOut >= 2 && look(line) === body;
}
