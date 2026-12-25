/**
 * Searching for jobs against a real PostgreSQL database, with the job boards
 * replaced by canned answers. Runs only against a disposable database (see
 * test/INTEGRATION_TESTS.md).
 */
import { randomUUID } from 'node:crypto';

import type { JobSearchReport, LeftOutReason } from '@repo/types';

import { ByokService } from '../byok/byok.service';
import { EncryptionService } from '../byok/encryption.service';
import { PrismaService } from '../database/prisma.service';
import { JobDeduplicationService } from '../jobs/ingestion/job-deduplication.service';
import { JobNormalizationService } from '../jobs/ingestion/job-normalization.service';
import { PrismaJobsRepository } from '../jobs/prisma-jobs.repository';
import type { JobSearchSetupDto } from './job-search.dto';
import { JobSearchService } from './job-search.service';

const describeWithDatabase = process.env.DATABASE_URL
  ? describe
  : describe.skip;

const today = new Date().toISOString();

const indeed = (
  title: string,
  company: string,
  city: string,
  countryCode: string,
  extra: Record<string, unknown> = {},
) => ({
  key: `${title}-${company}`,
  url: `https://www.indeed.com/viewjob?jk=${encodeURIComponent(`${title}${company}`)}`,
  title,
  employer: { name: company },
  location: { city, countryCode, countryName: countryCode },
  attributes: {},
  description: { text: 'Dispensing and patient counselling.' },
  dateOnIndeed: today,
  ...extra,
});
const himalayas = (
  title: string,
  company: string,
  locationRestrictions: string[],
  description = '',
) => ({
  title,
  companyName: company,
  applicationLink: `https://himalayas.app/companies/${encodeURIComponent(company)}/jobs/1`,
  locationRestrictions,
  description,
  pubDate: Math.floor(Date.now() / 1000),
});

describeWithDatabase('Job search (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const byok = new ByokService(prisma, new EncryptionService());
  const jobs = new PrismaJobsRepository(prisma);
  const search = new JobSearchService(
    prisma,
    byok,
    new JobNormalizationService(),
    new JobDeduplicationService(),
    jobs,
  );
  const inIndia = randomUUID();
  const inAustria = randomUUID();
  const realFetch = global.fetch;
  let boards: Record<string, unknown[]> = {};
  let requests: { url: string; authorization: string | null; body: string }[] =
    [];
  let spent = 1;

  const setup = (
    homeCountry: string,
    more: Partial<JobSearchSetupDto> = {},
  ): JobSearchSetupDto => ({
    homeCountry,
    countries: [{ code: homeCountry, needsVisa: false }],
    cities: [],
    remote: 'yes',
    roles: ['Pharmacist'],
    level: 'mid',
    ...more,
  });

  /** Runs a search to the end and returns its report. */
  const run = async (workspaceId: string): Promise<JobSearchReport> => {
    const row = await prisma.client.jobSearch.findUniqueOrThrow({
      where: { organizationId: workspaceId },
    });
    const report = await search.search(row);
    if (!report) throw new Error('The search failed.');
    return report;
  };
  const radar = async (workspaceId: string) => {
    const rows = await jobs.listCandidateJobs(workspaceId);
    const found = await jobs.findJobsByIds(rows.map((row) => row.id));
    return found.map((job) => `${job.title}, ${job.company}`).sort();
  };
  const count = (report: JobSearchReport, reason: LeftOutReason) =>
    report.leftOut.find((entry) => entry.reason === reason)?.count ?? 0;

  beforeAll(async () => {
    for (const id of [inIndia, inAustria]) {
      await prisma.client.organization.create({
        data: { id, name: 'Search', slug: `search-${id}` },
      });
    }
    await byok.storeCredential(inIndia, 'apify', 'test-apify-key');
    global.fetch = jest.fn(
      (input: string | URL | Request, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input);
        requests.push({
          url,
          authorization: new Headers(init?.headers).get('authorization'),
          body: typeof init?.body === 'string' ? init.body : '',
        });
        const reply = (body: unknown) =>
          Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
        if (url.includes('/usage/monthly')) {
          return reply({
            data: {
              totalUsageCreditsUsdAfterVolumeDiscount: spent,
              usageCycle: {
                endAt: new Date(Date.now() + 10 * 86_400_000).toISOString(),
              },
            },
          });
        }
        const board = Object.keys(boards).find((name) => url.includes(name));
        if (url.includes('himalayas')) {
          const first = url.includes('page=1');
          return reply({ jobs: first && board ? boards[board] : [] });
        }
        return reply(board ? boards[board] : []);
      },
    );
  });

  beforeEach(() => {
    boards = {};
    requests = [];
    spent = 1;
  });

  afterAll(async () => {
    global.fetch = realFetch;
    await prisma.client.job.deleteMany({
      where: { ownerOrganizationId: { in: [inIndia, inAustria] } },
    });
    await prisma.client.organization.deleteMany({
      where: { id: { in: [inIndia, inAustria] } },
    });
    await prisma.client.$disconnect();
  });

  it('shows someone in India nothing they can’t take, and says why', async () => {
    await search.save(inIndia, setup('IN'));
    boards = {
      indeed: [
        indeed('Pharmacist', 'Apollo Pvt Ltd', 'Pune', 'IN'),
        indeed('Pharmacist', 'Apotheke Wien', 'Vienna', 'AT'),
        indeed('Pharma Sales Executive', 'SellCo', 'Pune', 'IN'),
        indeed('Chief Pharmacist', 'BigCo', 'Delhi', 'IN'),
      ],
      himalayas: [
        himalayas('Remote Pharmacist', 'Everywhere', []),
        himalayas('Remote Pharmacist', 'Vienna Health', ['Austria']),
        himalayas(
          'Remote Pharmacist',
          'Sneaky',
          [],
          '<p>Candidates must be based in the United States.</p>',
        ),
      ],
      naukri: [
        {
          id: '1',
          title: 'Pharmacist',
          url: 'https://www.naukri.com/1',
          company: { name: 'Apollo' },
          locations: [{ label: 'Pune' }],
          experience: { minimum: '1' },
          description: { full: '<p>Dispensing</p>' },
          skills: { preferred: ['Dispensing'] },
          createdDate: Date.now(),
        },
      ],
    };
    const report = await run(inIndia);

    expect(await radar(inIndia)).toEqual([
      'Pharmacist, Apollo Pvt Ltd',
      'Remote Pharmacist, Everywhere',
    ]);
    expect(report).toMatchObject({ found: 8, added: 2 });
    expect(count(report, 'other_country')).toBe(1);
    expect(count(report, 'remote_other_country')).toBe(2);
    expect(count(report, 'different_work')).toBe(1);
    expect(count(report, 'level')).toBe(1);
    // The same Pune job from Naukri.
    expect(count(report, 'repeat')).toBe(1);
    const accounted = report.leftOut.reduce((sum, r) => sum + r.count, 0);
    expect(accounted + report.added).toBe(report.found);
  });

  it('asks only for the right country and keeps the key out of addresses', async () => {
    await run(inIndia);
    const indeedRequest = requests.find((r) => r.url.includes('indeed'));
    expect(JSON.parse(indeedRequest?.body ?? '{}')).toMatchObject({
      country: 'in',
      title: 'Pharmacist',
    });
    expect(indeedRequest?.authorization).toBe('Bearer test-apify-key');
    expect(indeedRequest?.url).toContain('maxTotalChargeUsd=');
    expect(requests.map((r) => r.url).join()).not.toContain('test-apify-key');
  });

  it('keeps one person’s results out of everyone else’s radar', async () => {
    expect(await radar(inAustria)).not.toContain('Pharmacist, Apollo Pvt Ltd');
    await search.save(inAustria, setup('AT'));
    expect(await radar(inAustria)).toEqual([]);
    // No Apify key here, so only free sources, and the report says so.
    boards = {
      himalayas: [himalayas('Pharmacist', 'Vienna Health', ['Austria'])],
    };
    const report = await run(inAustria);
    expect(await radar(inAustria)).toEqual(['Pharmacist, Vienna Health']);
    expect(report.sources).toContainEqual({
      name: 'On-site jobs',
      found: 0,
      problem: 'in Austria need an Adzuna or Apify key.',
    });
  });

  it('adds nothing twice', async () => {
    boards = { indeed: [indeed('Pharmacist', 'Apollo Pvt Ltd', 'Pune', 'IN')] };
    expect((await run(inIndia)).added).toBe(0);
  });

  it('hides older shared jobs that don’t say which country they are in', async () => {
    const shared = await prisma.client.job.create({
      data: {
        company: 'Old Catalogue',
        title: 'Pharmacist',
        location: 'Somewhere',
        source: 'linkedin-apify',
        fingerprint: `shared-${randomUUID()}`,
      },
    });
    expect(await radar(inIndia)).not.toContain('Pharmacist, Old Catalogue');
    await prisma.client.job.delete({ where: { id: shared.id } });
  });

  it('stops spending at the monthly limit', async () => {
    spent = 4;
    const report = await run(inIndia);
    expect(requests.some((r) => r.url.includes('/acts/'))).toBe(false);
    expect(report.sources).toContainEqual({
      name: 'Apify',
      found: 0,
      problem: 'made fewer searches to stay within your monthly limit.',
    });
  });

  it('never runs twice at once, and needs a country first', async () => {
    await expect(search.start(randomUUID())).rejects.toThrow('where you live');
    await prisma.client.jobSearch.update({
      where: { organizationId: inIndia },
      data: { runningSince: new Date() },
    });
    await expect(search.start(inIndia)).rejects.toThrow('already running');
    expect((await search.status(inIndia)).running).toBe(true);
    await prisma.client.jobSearch.update({
      where: { organizationId: inIndia },
      data: { runningSince: null },
    });
  });

  it('clears found jobs that no longer fit, but never saved ones', async () => {
    const saved = await prisma.client.job.findFirstOrThrow({
      where: { ownerOrganizationId: inIndia, company: 'Apollo Pvt Ltd' },
    });
    await prisma.client.workspaceJobState.create({
      data: { organizationId: inIndia, jobId: saved.id, isSaved: true },
    });
    await search.save(inIndia, setup('IN', { roles: ['Teacher'] }));
    expect(await radar(inIndia)).toEqual(['Pharmacist, Apollo Pvt Ltd']);
  });

  it('never counts a job key as an AI key', async () => {
    expect(await byok.listForWorkspace(inIndia)).toEqual([]);
    expect((await search.status(inIndia)).keys).toEqual({
      apify: true,
      adzuna: false,
    });
  });
});
