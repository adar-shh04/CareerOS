/** Finds the date and time a sentence states, exactly as written. */

export interface StatedWhen {
  text: string;
  date?: string;
  time?: string;
  zone?: string;
}

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const MONTH =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY_FIRST = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)?[ -]${MONTH}\\b\\.?(?:,? ?-?(\\d{4}|\\d{2}(?![\\d:])(?! ?[ap]\\.?m)))?`,
  'i',
);
const MONTH_FIRST = new RegExp(
  `\\b${MONTH}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)(?:,? (\\d{4}))?`,
  'i',
);
const ISO = /\b(20\d{2})-(\d{2})-(\d{2})\b/;
const WEEKDAY =
  /\b(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?\b/i;
const RELATIVE = /\b(today|tomorrow)\b/i;
const CLOCK =
  /\b(\d{1,2})(?:[:.](\d{2}))?(?: ?(?:-|–|to) ?\d{1,2}(?:[:.]\d{2})?)? ?([ap])\.?m\b\.?/i;
const CLOCK_24 = /\b([01]?\d|2[0-3]):([0-5]\d)\b(?! ?[ap]\.?m)/i;
const ZONE =
  /\b(IST|EST|EDT|ET|CST|CDT|CT|MST|MDT|PST|PDT|PT|GMT|UTC|BST|CET|CEST|EET|SGT|AEST|AEDT|GST|JST)\b/;

const DAY_MS = 86_400_000;
const iso = (date: Date) => date.toISOString().slice(0, 10);

/** A real calendar day, or null (31 February and the like). */
function calendarDay(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month, day));
  return date.getUTCMonth() === month && date.getUTCDate() === day
    ? date
    : null;
}

function resolveDay(
  day: number,
  monthName: string,
  yearText: string | undefined,
  received: Date,
): string | undefined {
  const month = MONTHS.indexOf(monthName.slice(0, 3).toLowerCase());
  if (yearText) {
    const year = Number(yearText) + (yearText.length === 2 ? 2000 : 0);
    const date = calendarDay(year, month, day);
    return date ? iso(date) : undefined;
  }
  // No year: the first such day that is not clearly in the past.
  for (const offset of [0, 1]) {
    const date = calendarDay(received.getUTCFullYear() + offset, month, day);
    if (date && date.getTime() >= received.getTime() - 14 * DAY_MS) {
      return iso(date);
    }
  }
  return undefined;
}

function findDate(
  sentence: string,
  received: Date,
): { text: string; date?: string } | null {
  const isoDay = ISO.exec(sentence);
  if (isoDay) return { text: isoDay[0], date: isoDay[0] };

  const dayFirst = DAY_FIRST.exec(sentence);
  if (dayFirst) {
    return {
      text: dayFirst[0],
      date: resolveDay(Number(dayFirst[1]), dayFirst[2], dayFirst[3], received),
    };
  }
  const monthFirst = MONTH_FIRST.exec(sentence);
  if (monthFirst) {
    return {
      text: monthFirst[0],
      date: resolveDay(
        Number(monthFirst[2]),
        monthFirst[1],
        monthFirst[3],
        received,
      ),
    };
  }

  const today = Date.UTC(
    received.getUTCFullYear(),
    received.getUTCMonth(),
    received.getUTCDate(),
  );
  const relative = RELATIVE.exec(sentence);
  if (relative) {
    const days = relative[1].toLowerCase() === 'today' ? 0 : 1;
    return { text: relative[0], date: iso(new Date(today + days * DAY_MS)) };
  }
  const weekday = WEEKDAY.exec(sentence);
  // "sun", "sat" and "mon" alone are usually ordinary words.
  if (weekday && /day$/i.test(weekday[0])) {
    const target = WEEKDAYS.indexOf(weekday[1].slice(0, 3).toLowerCase());
    const ahead = (target - received.getUTCDay() + 7) % 7 || 7;
    return { text: weekday[0], date: iso(new Date(today + ahead * DAY_MS)) };
  }
  return null;
}

function findTime(sentence: string): { text: string; time: string } | null {
  const twelve = CLOCK.exec(sentence);
  if (twelve) {
    const hour = Number(twelve[1]);
    const minute = Number(twelve[2] || 0);
    if (hour >= 1 && hour <= 12 && minute < 60) {
      const h = (hour % 12) + (twelve[3].toLowerCase() === 'p' ? 12 : 0);
      return {
        text: twelve[0],
        time: `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      };
    }
  }
  const full = CLOCK_24.exec(sentence);
  return full
    ? { text: full[0], time: `${full[1].padStart(2, '0')}:${full[2]}` }
    : null;
}

export function findWhen(sentence: string, received: Date): StatedWhen | null {
  const date = findDate(sentence, received);
  const time = findTime(sentence);
  if (!date && !time) return null;
  const zone = time ? ZONE.exec(sentence)?.[1] : undefined;
  return {
    text: [date?.text, time?.text, zone].filter(Boolean).join(' '),
    ...(date?.date ? { date: date.date } : {}),
    ...(time ? { time: time.time } : {}),
    ...(zone ? { zone } : {}),
  };
}
