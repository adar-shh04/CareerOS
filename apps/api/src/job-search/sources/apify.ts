import { htmlToText } from '../../jobs/ingestion/html-to-text';
import { countryName, readPlaces, toCountryCode } from '../places';
import {
  asDate,
  asLink,
  asList,
  asNumber,
  asObject,
  asText,
  fetchJson,
  type FoundJob,
  type Loose,
  salaryRange,
  SourceProblem,
  type SourceQuery,
} from './job-source';

/**
 * Indeed, LinkedIn and Naukri through the person's own Apify account. Each
 * board is a ready-made scraper ("Actor"); the search plan only fills in what
 * to look for, so nothing is generated per person.
 */
const API = 'https://api.apify.com/v2';
/** Apify stops a run itself after this long, so nothing is left running. */
const RUN_SECONDS = 120;
const RESULTS = 40;

export interface ApifyBoard {
  name: string;
  actor: string;
  /** What one search costs at most, on Apify's free plan. */
  maxCostUsd: number;
  covers: (country: string) => boolean;
  input: (query: SourceQuery) => Loose;
  read: (item: unknown, query: SourceQuery) => FoundJob[];
}

/** Countries Indeed has a site for. It says "uk" where everyone else says "gb". */
const INDEED = new Set(
  'AR AU AT BH BE BR CA CL CN CO CR CZ DK EC EG FI FR DE GR HK HU IN ID IE IL IT JP KW LU MY MX MA NL NZ NG NO OM PK PA PE PH PL PT QA RO SA SG ZA KR ES SE CH TW TH TR UA AE GB US UY VE VN'.split(
    ' ',
  ),
);

export const APIFY_BOARDS: ApifyBoard[] = [
  {
    name: 'Indeed',
    actor: 'valig~indeed-jobs-scraper',
    maxCostUsd: 0.01,
    covers: (country) => INDEED.has(country),
    input: ({ role, country, city }) => ({
      country: country === 'GB' ? 'uk' : country.toLowerCase(),
      title: role,
      ...(city ? { location: city } : {}),
      limit: RESULTS,
      datePosted: '14',
    }),
    read: readIndeedJob,
  },
  {
    name: 'Naukri',
    actor: 'valig~naukri-jobs-scraper',
    maxCostUsd: 0.02,
    covers: (country) => country === 'IN',
    input: ({ role, city }) => ({
      keywords: role,
      ...(city ? { location: city } : {}),
      jobAge: '15',
      sort: 'f',
      limit: RESULTS,
    }),
    read: readNaukriJob,
  },
  {
    name: 'LinkedIn',
    actor: 'valig~linkedin-jobs-scraper',
    maxCostUsd: 0.02,
    covers: () => true,
    input: ({ role, country, city }) => ({
      keywords: role,
      location: city
        ? `${city}, ${countryName(country)}`
        : countryName(country),
      datePosted: 'r2592000',
      limit: RESULTS,
    }),
    read: readLinkedInJob,
  },
];

// In a header, never in the address, so the key can't end up in a log.
const auth = (key: string) => ({ Authorization: `Bearer ${key}` });

const REFUSED = new SourceProblem(
  'did not accept your key. Add it again.',
  true,
);

export async function isApifyKeyValid(key: string): Promise<boolean> {
  const { status } = await fetchJson(`${API}/users/me`, { headers: auth(key) });
  if (status === 200) return true;
  if (status === 401 || status === 403) return false;
  throw new SourceProblem('did not answer. Please try again in a minute.');
}

export interface ApifyUsage {
  spentUsd: number;
  daysLeft: number;
}

/** What the whole account has spent this month, CareerOS or not. */
export async function apifyUsage(key: string): Promise<ApifyUsage> {
  const { status, body } = await fetchJson(`${API}/users/me/usage/monthly`, {
    headers: auth(key),
  });
  if (status === 401 || status === 403) throw REFUSED;
  const data = asObject(asObject(body).data);
  const spentUsd = asNumber(data.totalUsageCreditsUsdAfterVolumeDiscount);
  // Without knowing what was spent, the limit can't be kept.
  if (status !== 200 || spentUsd === undefined) {
    throw new SourceProblem(
      'did not say how much was spent, so it was skipped.',
      true,
    );
  }
  const end = asDate(asObject(data.usageCycle).endAt);
  const daysLeft = end
    ? Math.max(1, Math.ceil((end.getTime() - Date.now()) / 86_400_000))
    : 30;
  return { spentUsd, daysLeft };
}

export async function searchApify(
  board: ApifyBoard,
  query: SourceQuery,
  key: string,
): Promise<FoundJob[]> {
  const params = new URLSearchParams({
    timeout: String(RUN_SECONDS),
    maxTotalChargeUsd: String(board.maxCostUsd),
    format: 'json',
    clean: 'true',
  });
  const { status, body } = await fetchJson(
    `${API}/acts/${board.actor}/run-sync-get-dataset-items?${params.toString()}`,
    {
      method: 'POST',
      headers: { ...auth(key), 'Content-Type': 'application/json' },
      body: JSON.stringify(board.input(query)),
    },
    (RUN_SECONDS + 20) * 1000,
  );
  if (status === 401 || status === 403) throw REFUSED;
  if (status === 402) {
    throw new SourceProblem('has no credit left on your Apify account.', true);
  }
  if (status === 404) {
    throw new SourceProblem('is no longer offered on Apify.', true);
  }
  if (status !== 200 && status !== 201) {
    throw new SourceProblem('did not answer.');
  }
  return asList(body).flatMap((item) => board.read(item, query));
}

/* ── Reading each board ────────────────────────────────────────────────── */

const REMOTE = /\bremote\b|\bwork from home\b|\bwfh\b/i;
const HYBRID = /\bhybrid\b/i;

/** Labels Indeed mixes in with skills. */
const NOT_A_SKILL =
  /\b(?:years?|degree|level|diploma|school|leave|insurance|time|shift|remote|hybrid|work|paid|bonus|contract|permanent|temporary|english|certification|education|weekend|monday|day)\b/i;

export function readIndeedJob(item: unknown): FoundJob[] {
  const job = asObject(item);
  const title = asText(job.title);
  const company = asText(asObject(job.employer).name);
  const url = asLink(job.jobUrl) || asLink(job.url);
  if (!title || !company || !url || job.expired === true) return [];
  const place = asObject(job.location);
  // The country the posting itself gives, not the one searched for.
  const country = toCountryCode(place.countryCode);
  const labels = Object.entries(asObject(job.attributes)).map(
    ([key, value]): [string, string] => [key, asText(value)],
  );
  const terms = new Set(
    [job.benefits, job.jobTypes, job.employerAttributes].flatMap((group) =>
      Object.keys(asObject(group)),
    ),
  );
  const words = labels.map(([, label]) => label);
  const hybrid = words.some((word) => HYBRID.test(word));
  const pay = asObject(job.baseSalary);
  return [
    {
      source: 'indeed',
      url,
      title,
      company,
      location: [
        asText(place.city),
        asText(place.countryName) || (country ? countryName(country) : ''),
      ]
        .filter(Boolean)
        .join(', '),
      description: asText(asObject(job.description).text),
      isRemote: !hybrid && words.some((word) => REMOTE.test(word)),
      hybrid,
      countries: country ? [country] : [],
      worldwide: false,
      employmentType:
        Object.values(asObject(job.jobTypes)).map(asText).join(', ') ||
        undefined,
      salaryText: salaryRange(
        asNumber(pay.min),
        asNumber(pay.max),
        asText(pay.currencyCode) || 'USD',
        {
          YEAR: 'a year',
          MONTH: 'a month',
          HOUR: 'an hour',
          DAY: 'a day',
          WEEK: 'a week',
        }[asText(pay.unitOfWork)] ?? '',
      ),
      postedAt: asDate(job.dateOnIndeed) ?? asDate(job.datePublished),
      skills: labels
        .filter(([key, label]) => !terms.has(key) && !NOT_A_SKILL.test(label))
        .map(([, label]) => label),
    },
  ];
}

export function readLinkedInJob(
  item: unknown,
  query: Pick<SourceQuery, 'country'>,
): FoundJob[] {
  const job = asObject(item);
  const title = asText(job.title);
  const company = asText(job.companyName);
  const url = asLink(job.url);
  if (!title || !company || !url) return [];
  const location = asText(job.location);
  const read = readPlaces(location);
  return [
    {
      source: 'linkedin',
      url,
      title,
      company,
      location: location || countryName(query.country),
      description: asText(job.description),
      isRemote: REMOTE.test(`${title} ${location}`),
      hybrid: HYBRID.test(`${title} ${location}`),
      // LinkedIn often writes only a city or area ("Greater Pune Area"). It
      // was asked for one country, so that is the answer unless the text
      // itself names another.
      countries: read.countries.length > 0 ? read.countries : [query.country],
      worldwide: false,
      employmentType: asText(job.contractType) || undefined,
      salaryText: asText(job.salary) || undefined,
      postedAt: asDate(job.postedDate),
      skills: [],
    },
  ];
}

export function readNaukriJob(item: unknown): FoundJob[] {
  const job = asObject(item);
  const title = asText(job.title);
  const company = asText(asObject(job.company).name);
  const url = asLink(job.url);
  if (!title || !company || !url) return [];
  const places = asList(job.locations)
    .map((place) => asText(asObject(place).label))
    .filter(Boolean);
  const location = places.join(', ');
  const read = readPlaces(location);
  const pay = asObject(job.salary);
  const skills = asObject(job.skills);
  const workFromHome = asText(job.wfhType);
  return [
    {
      source: 'naukri',
      url,
      title,
      company,
      location: location || 'India',
      description: htmlToText(asText(asObject(job.description).full)),
      isRemote: workFromHome === '2',
      hybrid: workFromHome === '3',
      // Naukri is an Indian board, but it does carry jobs in the Gulf.
      countries: read.countries.length > 0 ? read.countries : ['IN'],
      worldwide: false,
      minYears: asNumber(asObject(job.experience).minimum),
      employmentType: asText(job.employmentType) || undefined,
      salaryText: asNumber(pay.maximum)
        ? salaryRange(
            asNumber(pay.minimum),
            asNumber(pay.maximum),
            asText(pay.currency) || 'INR',
            'a year',
          )
        : undefined,
      postedAt: asDate(job.createdDate),
      skills: [...asList(skills.preferred), ...asList(skills.other)]
        .map(asText)
        .filter(Boolean),
    },
  ];
}
