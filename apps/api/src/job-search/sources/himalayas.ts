import { htmlToText } from '../../jobs/ingestion/html-to-text';
import { readPlaces } from '../places';
import {
  asDate,
  asLink,
  asList,
  asNumber,
  asObject,
  asText,
  fetchJson,
  type FoundJob,
  salaryRange,
  SourceProblem,
  type SourceQuery,
} from './job-source';

/**
 * Himalayas: remote jobs in every field, free and without a key. Each job
 * lists the countries that may apply. Terms: himalayas.app/terms#api (link to
 * the job on Himalayas, use the application link unchanged).
 */
const PAGES = 2;

const PER: Record<string, string> = {
  annual: 'a year',
  monthly: 'a month',
  hourly: 'an hour',
  daily: 'a day',
  weekly: 'a week',
};

export async function searchHimalayas(query: SourceQuery): Promise<FoundJob[]> {
  const jobs: FoundJob[] = [];
  for (let page = 1; page <= PAGES; page++) {
    const params = new URLSearchParams({
      q: query.role,
      country: query.country,
      ai_training: 'hide',
      sort: 'recent',
      page: String(page),
    });
    const { status, body } = await fetchJson(
      `https://himalayas.app/jobs/api/search?${params.toString()}`,
    );
    if (status === 429) {
      throw new SourceProblem('is busy. The next search will try again.', true);
    }
    if (status !== 200) throw new SourceProblem('did not answer.');
    const items = asList(asObject(body).jobs);
    jobs.push(...items.flatMap(readHimalayasJob));
    if (items.length === 0) break;
  }
  return jobs;
}

export function readHimalayasJob(item: unknown): FoundJob[] {
  const job = asObject(item);
  const title = asText(job.title);
  const company = asText(job.companyName);
  const url = asLink(job.applicationLink);
  if (!title || !company || !url) return [];

  const limitedTo = asList(job.locationRestrictions)
    .map(asText)
    .filter(Boolean);
  const countries = [
    ...new Set(limitedTo.flatMap((name) => readPlaces(name).countries)),
  ];
  const published = asNumber(job.pubDate);
  return [
    {
      source: 'himalayas',
      url,
      title,
      company,
      location:
        limitedTo.length === 0
          ? 'Remote, worldwide'
          : `Remote, ${limitedTo.slice(0, 3).join(', ')}${limitedTo.length > 3 ? ` and ${String(limitedTo.length - 3)} more` : ''}`,
      description: htmlToText(asText(job.description)),
      isRemote: true,
      hybrid: false,
      countries,
      worldwide: limitedTo.length === 0,
      employmentType: asText(job.employmentType) || undefined,
      salaryText: salaryRange(
        asNumber(job.minSalary),
        asNumber(job.maxSalary),
        asText(job.currency) || 'USD',
        PER[asText(job.salaryPeriod)] ?? '',
      ),
      postedAt: published ? asDate(published * 1000) : undefined,
      skills: [],
    },
  ];
}
