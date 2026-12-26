import {
  asDate,
  asLink,
  asList,
  asNumber,
  asObject,
  asText,
  fetchJson,
  type FoundJob,
  NEWEST_DAYS,
  salaryRange,
  SourceProblem,
  type SourceQuery,
} from './job-source';

/** Adzuna: on-site jobs in every field. A free key, one country at a time. */
const CURRENCIES: Record<string, string> = {
  GB: 'GBP',
  US: 'USD',
  AT: 'EUR',
  AU: 'AUD',
  BE: 'EUR',
  BR: 'BRL',
  CA: 'CAD',
  CH: 'CHF',
  DE: 'EUR',
  ES: 'EUR',
  FR: 'EUR',
  IN: 'INR',
  IT: 'EUR',
  MX: 'MXN',
  NL: 'EUR',
  NZ: 'NZD',
  PL: 'PLN',
  SG: 'SGD',
  ZA: 'ZAR',
};
export const ADZUNA_COUNTRIES = Object.keys(CURRENCIES);

const API = 'https://api.adzuna.com/v1/api/jobs';

/** The key is stored as "app id:app key". */
function credentials(key: string): { app_id: string; app_key: string } {
  const [id, secret] = key.split(':').map((part) => part.trim());
  return { app_id: id, app_key: secret };
}

export async function isAdzunaKeyValid(key: string): Promise<boolean> {
  const params = new URLSearchParams(credentials(key));
  const { status } = await fetchJson(
    `${API}/gb/categories?${params.toString()}`,
  );
  if (status === 200) return true;
  if (status === 401 || status === 403) return false;
  throw new SourceProblem('did not answer. Please try again in a minute.');
}

export async function searchAdzuna(
  query: SourceQuery,
  key: string,
): Promise<FoundJob[]> {
  const params = new URLSearchParams({
    ...credentials(key),
    results_per_page: '50',
    what: query.role,
    ...(query.city ? { where: query.city } : {}),
    max_days_old: String(NEWEST_DAYS),
    sort_by: 'date',
  });
  const { status, body } = await fetchJson(
    `${API}/${query.country.toLowerCase()}/search/1?${params.toString()}`,
  );
  if (status === 401 || status === 403) {
    throw new SourceProblem('did not accept your key. Add it again.', true);
  }
  if (status === 429) {
    throw new SourceProblem('has used up your free searches for now.', true);
  }
  if (status !== 200) throw new SourceProblem('did not answer.');
  return asList(asObject(body).results).flatMap((item) =>
    readAdzunaJob(item, query.country),
  );
}

export function readAdzunaJob(item: unknown, country: string): FoundJob[] {
  const job = asObject(item);
  // Adzuna marks the matching words: "<strong>Staff</strong> Nurse"
  const plain = (value: unknown) => asText(value).replace(/<[^>]+>/g, '');
  const title = plain(job.title);
  const company = plain(asObject(job.company).display_name);
  const url = asLink(job.redirect_url);
  if (!title || !company || !url) return [];
  const location = plain(asObject(job.location).display_name);
  // Adzuna has no remote flag, so only a title or place that says so counts.
  const isRemote = /\bremote\b|work from home/i.test(`${title} ${location}`);
  const predicted = asText(job.salary_is_predicted) === '1';
  return [
    {
      source: 'adzuna',
      url,
      title,
      company,
      location,
      description: plain(job.description),
      isRemote,
      hybrid: /\bhybrid\b/i.test(title),
      // It searches one country's site, so that is where the job is.
      countries: [country],
      worldwide: false,
      employmentType:
        asText(job.contract_time) === 'part_time' ? 'Part-time' : undefined,
      // Adzuna fills gaps with its own estimate; that isn't the employer's offer.
      salaryText: predicted
        ? undefined
        : salaryRange(
            asNumber(job.salary_min),
            asNumber(job.salary_max),
            CURRENCIES[country] ?? 'USD',
            'a year',
          ),
      postedAt: asDate(job.created),
      skills: [],
    },
  ];
}
