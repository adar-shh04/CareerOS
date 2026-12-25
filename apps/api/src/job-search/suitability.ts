import type {
  JobSearchCountry,
  JobSearchLevel,
  JobSearchRemote,
  LeftOutReason,
} from '@repo/types';

import { isInCity, readPlaces } from './places';
import { isWantedWork } from './professions';

/** What someone told CareerOS about the work they can take. */
export interface SearchWishes {
  homeCountry: string;
  countries: JobSearchCountry[];
  /** On-site jobs only in these cities; empty means anywhere in the country. */
  cities: string[];
  remote: JobSearchRemote;
  roles: string[];
  level: JobSearchLevel;
}

/** The parts of a job the decision needs. */
export interface JobFacts {
  title: string;
  location: string;
  description: string;
  isRemote: boolean;
  /** On-site: where it is. Remote: who may apply. */
  countries: string[];
  /** Remote, and the source says anyone may apply. */
  worldwide: boolean;
  /** Stated by the source; otherwise read from the description. */
  minYears?: number;
}

export type Verdict =
  | { suitable: true; needsVisa: boolean }
  | { suitable: false; reason: LeftOutReason };

const no = (reason: LeftOutReason): Verdict => ({ suitable: false, reason });

/**
 * Can this person take this job, and is it the work they asked for?
 *
 * Where someone may work is a rule, not a preference: a job elsewhere is left
 * out however well it fits, and so is one that doesn't say where it is.
 */
export function judge(job: JobFacts, wishes: SearchWishes): Verdict {
  const place = judgePlace(job, wishes);
  if (!place.suitable) return place;
  if (!isWantedWork(job.title, wishes.roles)) return no('different_work');
  if (!isRightLevel(job, wishes)) return no('level');
  return place;
}

/** Only the part about where the job is and who may do it. */
export function judgePlace(
  job: Omit<JobFacts, 'minYears'>,
  wishes: Pick<SearchWishes, 'homeCountry' | 'countries' | 'cities' | 'remote'>,
): Verdict {
  // Countries this person can be employed in without a visa.
  const allowed = new Set([
    wishes.homeCountry,
    ...wishes.countries.filter((c) => !c.needsVisa).map((c) => c.code),
  ]);

  if (job.isRemote) {
    if (wishes.remote === 'no') return no('remote_not_wanted');
    // The description can be stricter than the board: "Worldwide" with
    // "must be based in the US" further down is a US job.
    const stated = statedCountries(`${job.title}\n${job.description}`);
    if (stated.length > 0 && !stated.some((code) => allowed.has(code))) {
      return no('remote_other_country');
    }
    if (job.worldwide) {
      // "Maths Tutor (remote, Europe)" isn't worldwide, whatever the board says.
      const named = readPlaces(job.title).countries;
      return named.length === 0 || named.some((code) => allowed.has(code))
        ? { suitable: true, needsVisa: false }
        : no('remote_other_country');
    }
    if (job.countries.length === 0) return no('location_unclear');
    return job.countries.some((code) => allowed.has(code))
      ? { suitable: true, needsVisa: false }
      : no('remote_other_country');
  }

  if (wishes.remote === 'only') return no('not_remote');
  if (job.countries.length === 0) return no('location_unclear');
  const target = wishes.countries.filter((c) => job.countries.includes(c.code));
  if (target.length === 0) return no('other_country');
  const visa = needsVisa(job, wishes);
  if (visa && refusesSponsorship(job.description)) return no('no_visa');
  if (
    wishes.cities.length > 0 &&
    // Cities belong to the home country; a job abroad isn't held to them.
    target.some((c) => c.code === wishes.homeCountry) &&
    !wishes.cities.some((city) => isInCity(job.location, city))
  ) {
    return no('other_city');
  }
  return { suitable: true, needsVisa: visa };
}

/** On-site, and only in countries they said they need a visa for. */
export function needsVisa(
  job: { isRemote: boolean; countries?: string[] },
  wishes: Pick<SearchWishes, 'countries'>,
): boolean {
  if (job.isRemote) return false;
  const target = wishes.countries.filter((c) =>
    job.countries?.includes(c.code),
  );
  return target.length > 0 && target.every((c) => c.needsVisa);
}

/* ── What the description says about who may apply ──────────────────────── */

const PLACE = '([^.;:\\n]{2,60})';
const WHO_MAY_APPLY = [
  `\\bmust (?:currently )?(?:be |have )?(?:physically )?(?:located|based|living|residing|reside|live|a resident|residents|work) (?:in|within|of|from) ${PLACE}`,
  `\\b(?:candidates|applicants|people|those|residents) (?:who are )?(?:currently )?(?:located|based|living|residing|resident)? ?(?:in|from|of) ${PLACE} only\\b`,
  `\\bonly (?:open to|accepting|considering|hiring|available to|for) (?:candidates|applicants|people|residents)? ?(?:who are )?(?:located |based |living |residing )?(?:in|from|within|of)? ?${PLACE}`,
  `\\b(?:open|available) only (?:to|for) (?:candidates|applicants|residents|people)? ?(?:located |based |residing )?(?:in|from|of)? ?${PLACE}`,
  `\\b(?:legally )?(?:authori[sz]ed|eligible|permitted|entitled) to work in ${PLACE}`,
  `\\bright to work in ${PLACE}`,
  `\\bwork authori[sz]ation (?:in|for) ${PLACE}`,
].map((source) => new RegExp(source, 'gi'));
/** "US only", "(UK-based)", "US citizens" */
const SHORT_FORM =
  /(?<![A-Za-z.])(USA?|U\.S\.|UK|U\.K\.|UAE|EU|Canada|India|Australia|Europe|Germany)[ -](?:only|based only|citizens?|residents? only|persons? only)\b/g;

export function statedCountries(text: string): string[] {
  const found = new Set<string>();
  const read = (part: string) => {
    readPlaces(part.replace(/\bEU\b/g, 'European Union')).countries.forEach(
      (code) => found.add(code),
    );
  };
  for (const pattern of WHO_MAY_APPLY) {
    for (const match of text.matchAll(pattern)) read(match[1]);
  }
  for (const match of text.matchAll(SHORT_FORM)) read(match[1]);
  return [...found];
}

const NO_SPONSORSHIP =
  /\b(?:no|not|unable to|cannot|can't|won't|without)\b[^.\n]{0,50}\b(?:sponsor(?:ship|ed|ing)?|work visas?)\b|\bsponsorship (?:is )?not (?:available|offered|provided)\b/i;

const refusesSponsorship = (description: string) =>
  NO_SPONSORSHIP.test(description);

/* ── Experience ────────────────────────────────────────────────────────── */

const MOST_YEARS_ASKED: Record<JobSearchLevel, number> = {
  entry: 2,
  mid: 5,
  senior: 10,
  lead: Infinity,
  executive: Infinity,
};
const FOR_SENIORS =
  /\b(?:senior|sr|lead|principal|head|director|vp|vice president|chief|manager)\b/gi;
const FOR_LEADERS = /\b(?:principal|head|director|vp|vice president|chief)\b/gi;
const FOR_BEGINNERS =
  /\b(?:intern|internship|trainee|apprentice|fresher|junior|jr|graduate programme|entry[- ]level)\b/i;
/** Training grades in hospitals, not seniority. */
const NOT_SENIORITY = /\b(?:senior resident|lead generation|head ?hunter)\b/gi;

export function isRightLevel(
  job: Pick<JobFacts, 'title' | 'description' | 'minYears'>,
  wishes: Pick<SearchWishes, 'level' | 'roles'>,
): boolean {
  const title = job.title.replace(NOT_SENIORITY, ' ');
  const asked = wishes.roles.join(' ').toLowerCase();
  // Someone looking for "Store Manager" wants the word manager.
  const says = (pattern: RegExp) =>
    [...title.matchAll(pattern)].some(
      ([word]) => !asked.includes(word.toLowerCase()),
    );
  if (wishes.level === 'entry' && says(FOR_SENIORS)) return false;
  if (wishes.level === 'mid' && says(FOR_LEADERS)) return false;
  if (
    wishes.level !== 'entry' &&
    wishes.level !== 'mid' &&
    FOR_BEGINNERS.test(title)
  ) {
    return false;
  }
  const years = job.minYears ?? yearsAsked(`${job.title}\n${job.description}`);
  return years === undefined || years <= MOST_YEARS_ASKED[wishes.level];
}

const YEARS =
  /(\d{1,2})(?:\.\d)?\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}(?:\.\d)?\s*\+?\s*)?(?:years?|yrs?)\b/gi;

/**
 * The least experience the text asks for. Only counts years near the word
 * "experience", so "25 years of history" and "aged 18 to 40 years" don't.
 */
export function yearsAsked(text: string): number | undefined {
  for (const match of text.matchAll(YEARS)) {
    const before = text.slice(Math.max(0, match.index - 40), match.index);
    const after = text.slice(
      match.index + match[0].length,
      match.index + match[0].length + 80,
    );
    if (
      /(?:up ?to|max(?:imum)?(?: of)?|less than|under|within)\s*$/i.test(before)
    ) {
      continue;
    }
    if (
      /^\s*(?:old|of age)\b/i.test(after) ||
      /\bage[ds]?\b[^.]*$/i.test(before)
    ) {
      continue;
    }
    if (
      !/\bexp(?:erience|\b)/i.test(before) &&
      !/^[^.\n]*\bexp(?:erience|\b)/i.test(after)
    ) {
      continue;
    }
    const years = Number(match[1]);
    if (years <= 30) return years;
  }
  return undefined;
}
