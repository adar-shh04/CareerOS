/**
 * What Home is given, against a real PostgreSQL database. Runs only against a
 * disposable one (see test/INTEGRATION_TESTS.md).
 */
import { randomUUID } from 'node:crypto';

import { Test, type TestingModule } from '@nestjs/testing';
import type { WorkspaceOverview } from '@repo/types';

import { PrismaService } from '../database/prisma.service';
import { EMAIL_JOB_SOURCE } from '../jobs/job-source';
import type { OverviewService } from './overview.service';

const describeWithDatabase = process.env.DATABASE_URL
  ? describe
  : describe.skip;

describeWithDatabase('Home overview (PostgreSQL)', () => {
  let app: TestingModule;
  let prisma: PrismaService;
  let overview: OverviewService;
  const mine = randomUUID();
  const other = randomUUID();
  const ids: Record<string, string> = {};

  const addJob = async (
    name: string,
    more: {
      owner?: string | null;
      source?: string;
      countries?: string[];
      expiresAt?: Date;
      createdAt?: Date;
    } = {},
  ) => {
    const { owner = mine, ...rest } = more;
    const job = await prisma.client.job.create({
      data: {
        title: name,
        company: 'Adatum',
        location: 'Vienna',
        source: 'adzuna',
        countries: ['AT'],
        ownerOrganizationId: owner,
        ...rest,
      },
    });
    ids[name] = job.id;
  };
  const mark = (
    name: string,
    flags: { isSaved?: boolean; isDismissed?: boolean },
  ) =>
    prisma.client.workspaceJobState.create({
      data: { organizationId: mine, jobId: ids[name], ...flags },
    });
  const titles = (jobs: { title: string }[]) =>
    jobs.map((job) => job.title).sort();

  beforeAll(async () => {
    const { AppModule } = await import('../app.module.js');
    const { OverviewService } = await import('./overview.service.js');
    app = await Test.createTestingModule({ imports: [AppModule] }).compile();
    prisma = app.get(PrismaService);
    overview = app.get(OverviewService);

    for (const id of [mine, other]) {
      await prisma.client.organization.create({
        data: { id, name: 'Home', slug: `home-${id}` },
      });
    }
    await prisma.client.jobSearch.create({
      data: {
        organizationId: mine,
        homeCountry: 'AT',
        countries: [{ code: 'AT', needsVisa: false }],
        remote: 'no',
        roles: ['Nurse'],
        level: 'mid',
      },
    });

    const old = new Date(Date.now() - 3 * 86_400_000);
    await addJob('New');
    await addJob('Older', { createdAt: old });
    await addJob('Saved');
    await addJob('Dismissed');
    await addJob('Saved then dismissed');
    await addJob('Applied');
    await addJob('Saved and applied');
    await addJob('Closed', { expiresAt: old });
    await addJob('Other country', { countries: ['IN'] });
    await addJob('From an email', { source: EMAIL_JOB_SOURCE });
    await addJob('Someone else’s', { owner: other });
    await addJob('Shared', { owner: null });

    await mark('Saved', { isSaved: true });
    await mark('Dismissed', { isDismissed: true });
    await mark('Saved then dismissed', { isSaved: true, isDismissed: true });
    await mark('Saved and applied', { isSaved: true });
    for (const name of ['Applied', 'Saved and applied']) {
      await prisma.client.application.create({
        data: { organizationId: mine, jobId: ids[name], status: 'applied' },
      });
    }
    // Another workspace's decision about a job is not this one's.
    await prisma.client.workspaceJobState.create({
      data: { organizationId: other, jobId: ids.Shared, isDismissed: true },
    });
  }, 60_000);

  afterAll(async () => {
    await prisma.client.organization.deleteMany({
      where: { id: { in: [mine, other] } },
    });
    await prisma.client.job.delete({ where: { id: ids.Shared } });
    await app.close();
  });

  const jobsOnHome = async (
    workspaceId = mine,
  ): Promise<WorkspaceOverview['jobs']> =>
    (await overview.getOverview(workspaceId)).jobs;

  it('offers only open jobs the person can take and has not decided about', async () => {
    const jobs = await jobsOnHome();
    expect(titles(jobs.leads)).toEqual(['New', 'Older', 'Shared']);
    expect(jobs.undecided).toBe(3);
    expect(jobs.newToday).toBe(2);
  });

  it('asks about saved jobs with no application', async () => {
    expect(titles((await jobsOnHome()).toApply)).toEqual(['Saved']);
  });

  it('keeps workspaces apart', async () => {
    const jobs = await jobsOnHome(other);
    // Other suites may have left shared jobs behind; only this one's count.
    const ours = jobs.leads.filter(({ id }) => Object.values(ids).includes(id));
    expect(titles(ours)).toEqual(['Someone else’s']);
    expect(jobs.toApply).toEqual([]);
  });

  it('says whether a search is set up or running, ignoring one that died', async () => {
    expect((await jobsOnHome(other)).search).toBe('none');
    expect((await jobsOnHome()).search).toBe('idle');
    const started = (runningSince: Date) =>
      prisma.client.jobSearch.update({
        where: { organizationId: mine },
        data: { runningSince },
      });
    await started(new Date());
    expect((await jobsOnHome()).search).toBe('running');
    await started(new Date(Date.now() - 2 * 3_600_000));
    expect((await jobsOnHome()).search).toBe('idle');
  });
});
