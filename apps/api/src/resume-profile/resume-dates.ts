/** Dates as people write them on resumes. */

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const YEAR = "(?:(?:19|20)\\d{2}|['’]\\d{2})";
const POINT = `(?:\\d{1,2}\\s+)?${MONTH}\\.?,?\\s*${YEAR}|\\d{1,2}[/.]\\d{1,2}[/.](?:19|20)\\d{2}|\\d{1,2}[/.](?:19|20)\\d{2}|(?:19|20)\\d{2}-\\d{2}(?:-\\d{2})?|(?:19|20)\\d{2}`;
const NOW =
  'present|current(?:ly)?|now|today|ongoing|till date|to date|till now|date';
const RANGE = new RegExp(
  `[([]?\\s*(?<![\\d-])(${POINT})\\s*(?:-+|–|—|\\bto\\b|\\buntil\\b|\\btill\\b)\\s*(${POINT}|(?:${NOW})\\b)\\s*[)\\]]?`,
  'i',
);
const SINCE = new RegExp(`\\bsince\\s+(${POINT})`, 'i');
const SINGLE = new RegExp(
  `[([]?\\s*(?<![\\d-])(${POINT})(?![\\d-])\\s*[)\\]]?`,
  'i',
);

export interface FoundDates {
  startDate?: string;
  endDate?: string;
  current?: boolean;
  /** The text without the dates. */
  rest: string;
}

/** "June 2021", "06/2021", "2021-06" and "Jun '21" are all "2021-06". */
export function toYearMonth(text: string | undefined): string | undefined {
  const value = (text ?? '').trim().toLowerCase();
  const year =
    /(?:19|20)\d{2}/.exec(value)?.[0] ??
    (/['’](\d{2})/.exec(value)
      ? `20${/['’](\d{2})/.exec(value)?.[1] ?? ''}`
      : undefined);
  if (!year) return undefined;
  const named = MONTHS.findIndex((month) =>
    new RegExp(`\\b${month}`).test(value),
  );
  const month =
    named >= 0
      ? named + 1
      : Number(
          /(?:19|20)\d{2}-(\d{2})/.exec(value)?.[1] ??
            /(\d{1,2})[/.](?:19|20)\d{2}/.exec(value)?.[1] ??
            0,
        );
  return month >= 1 && month <= 12
    ? `${year}-${String(month).padStart(2, '0')}`
    : year;
}

/** The first stretch of time in a line, e.g. "June 2021 – Present". */
export function findDates(line: string): FoundDates | null {
  const range = RANGE.exec(line);
  if (range) {
    const current = new RegExp(`^(?:${NOW})$`, 'i').test(range[2]);
    return {
      startDate: toYearMonth(range[1]),
      ...(current ? { current } : { endDate: toYearMonth(range[2]) }),
      rest: cut(line, range),
    };
  }
  const since = SINCE.exec(line);
  return since
    ? {
        startDate: toYearMonth(since[1]),
        current: true,
        rest: cut(line, since),
      }
    : null;
}

/** One date on its own, e.g. a certificate's year. */
export function findDate(
  line: string,
): { date: string | undefined; rest: string } | null {
  const single = SINGLE.exec(line);
  return single
    ? { date: toYearMonth(single[1]), rest: cut(line, single) }
    : null;
}

function cut(line: string, match: RegExpExecArray): string {
  return `${line.slice(0, match.index)} | ${line.slice(match.index + match[0].length)}`;
}
