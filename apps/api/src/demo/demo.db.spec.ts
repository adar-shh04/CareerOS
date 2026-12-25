/**
 * The public demo against a real PostgreSQL database: a filled sandbox per
 * visitor, isolation, and cleanup that touches nothing else. Runs only against
 * a disposable database (see test/INTEGRATION_TESTS.md).
 */
import { randomUUID } from 'node:crypto';

import type { ExecutionContext } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';

import { ApplicationsService } from '../applications/applications.service';
import { PrismaService } from '../database/prisma.service';
import { DemoGuard } from './demo.guard';
import type { DemoService } from './demo.service';
import { DEMO_EMAIL_DOMAIN } from './demo-mode';

const describeWithDatabase = process.env.DATABASE_URL
  ? describe
  : describe.skip;

describeWithDatabase('Public demo (PostgreSQL)', () => {
  let app: TestingModule;
  let prisma: PrismaService;
  let demo: DemoService;
  const realUser = randomUUID();
  const realOrg = randomUUID();
  const inDemo = { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } };

  beforeAll(async () => {
    process.env.DEMO_MODE = 'true';
    // Loaded here, not at the top: these pull in the ESM-only better-auth, which
    // Jest can't parse without --experimental-vm-modules (CI's unit run).
    const { AppModule } = await import('../app.module.js');
    const { DemoService } = await import('./demo.service.js');
    app = await Test.createTestingModule({ imports: [AppModule] }).compile();
    prisma = app.get(PrismaService);
    demo = app.get(DemoService);
    // Whatever an interrupted earlier run left behind.
    await demo.removeExpired(Date.now() + 48 * 3_600_000);
    await prisma.client.user.create({
      data: {
        id: realUser,
        email: `${realUser}@example.com`,
        name: 'Real',
        createdAt: new Date('2020-01-01'),
      },
    });
    await prisma.client.organization.create({
      data: {
        id: realOrg,
        name: 'Real',
        slug: `real-${realOrg}`,
        members: { create: { userId: realUser, role: 'owner' } },
      },
    });
  }, 60_000);

  afterAll(async () => {
    await demo.removeExpired(Date.now() + 48 * 3_600_000);
    await prisma.client.organization.delete({ where: { id: realOrg } });
    await prisma.client.user.delete({ where: { id: realUser } });
    await app.close();
    delete process.env.DEMO_MODE;
  });

  it('fills a private sandbox for each visitor, then removes only those', async () => {
    const cookies = await demo.start();
    await demo.start();
    expect(cookies.join()).toContain('session_token');

    const users = await prisma.client.user.findMany({
      where: inDemo,
      include: { memberships: true },
    });
    expect(users).toHaveLength(2);
    const [a, b] = users.map((user) => user.memberships[0].organizationId);
    expect(a).not.toBe(b);

    const applications = await app.get(ApplicationsService).listByWorkspace(a);
    expect(applications.map((x) => x.status).sort()).toEqual([
      'applied',
      'applied',
      'interview',
      'rejected',
      'screening',
    ]);
    expect(
      await prisma.client.resumeVersion.count({ where: { organizationId: a } }),
    ).toBe(1);

    expect(await demo.removeExpired()).toBe(0);
    expect(await demo.removeExpired(Date.now() + 25 * 3_600_000)).toBe(2);
    expect(
      await prisma.client.organization.count({ where: { id: { in: [a, b] } } }),
    ).toBe(0);
    expect(
      await prisma.client.job.count({ where: { ownerOrganizationId: a } }),
    ).toBe(0);
    expect(
      await prisma.client.organization.count({ where: { id: realOrg } }),
    ).toBe(1);
    expect(await prisma.client.user.count({ where: { id: realUser } })).toBe(1);
  }, 60_000);

  it('switches off what could cost money or reach outside', () => {
    const allowed = (method: string, path: string) => {
      const context = {
        switchToHttp: () => ({ getRequest: () => ({ method, path }) }),
      } as unknown as ExecutionContext;
      try {
        return new DemoGuard().canActivate(context);
      } catch {
        return false;
      }
    };
    const ws = '/workspaces/current';
    for (const path of [
      '/byok',
      '/gmail/connect',
      '/job-search/run',
      '/JOBS/import-url/',
      '/resume-profiles/parse',
    ]) {
      expect(allowed('POST', ws + path)).toBe(false);
    }
    expect(allowed('GET', `${ws}/gmail`)).toBe(true);
    expect(allowed('POST', `${ws}/applications`)).toBe(true);
    process.env.DEMO_MODE = 'false';
    expect(allowed('POST', `${ws}/job-search/run`)).toBe(true);
    process.env.DEMO_MODE = 'true';
  });
});
