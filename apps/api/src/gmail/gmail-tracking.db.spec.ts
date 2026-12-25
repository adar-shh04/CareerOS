/**
 * Gmail tracking from sign-in to the board, against a real PostgreSQL database
 * and a local stand-in for Google. Runs only against a disposable database
 * (see test/INTEGRATION_TESTS.md); every row is removed afterwards.
 */
import { randomUUID } from 'node:crypto';

import { ApplicationsService } from '../applications/applications.service';
import type { AiCapabilityService } from '../byok/ai-capability.service';
import { EncryptionService } from '../byok/encryption.service';
import { PrismaService } from '../database/prisma.service';
import {
  type FakeGmail,
  gmailMessage,
  sampleMailbox,
  startFakeGmail,
} from '../testing/fake-gmail';
import { EmailTrackingService } from './email-tracking.service';
import { GmailClient } from './gmail-client';
import { GmailSyncService } from './gmail-sync.service';

const describeWithDatabase = process.env.DATABASE_URL
  ? describe
  : describe.skip;

describeWithDatabase('Gmail tracking (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const applications = new ApplicationsService(prisma);
  const tracking = new EmailTrackingService(prisma, applications);
  const ai = {
    resolveCapability: () => Promise.resolve({ available: false }),
    generateCompletion: jest.fn(),
  };
  const sync = new GmailSyncService(
    prisma,
    new GmailClient(),
    tracking,
    new EncryptionService(),
    ai as unknown as AiCapabilityService,
  );
  const userId = randomUUID();
  const savedEnv = { ...process.env };
  let ws: string;
  let other: string;
  let gmail: FakeGmail;

  const stateFrom = (url: string) =>
    new URL(url).searchParams.get('state') ?? '';
  const connect = async (workspaceId = ws) => {
    const background = jest
      .spyOn(sync, 'syncInBackground')
      .mockImplementation(() => undefined);
    await sync.connect(workspaceId, userId, {
      code: 'fake-code',
      state: stateFrom(sync.connectUrl(workspaceId, userId)),
    });
    background.mockRestore();
  };
  const board = async (workspaceId = ws) =>
    (await applications.listByWorkspace(workspaceId))
      .map(
        (a) => `${a.job?.company ?? ''} | ${a.job?.title ?? ''} | ${a.status}`,
      )
      .sort();
  const applicationAt = async (company: string) => {
    const found = (await applications.listByWorkspace(ws)).filter(
      (a) => a.job?.company === company,
    );
    expect(found).toHaveLength(1);
    return found[0];
  };

  beforeAll(async () => {
    await prisma.client.user.create({
      data: { id: userId, email: `${userId}@example.com`, name: 'Asha' },
    });
  });

  beforeEach(async () => {
    ws = randomUUID();
    other = randomUUID();
    for (const id of [ws, other]) {
      await prisma.client.organization.create({
        data: { id, name: 'Gmail test', slug: `gmail-${id}` },
      });
    }
    gmail = await startFakeGmail(sampleMailbox());
    process.env.GMAIL_TEST_SERVER_URL = gmail.url;
    process.env.GOOGLE_CLIENT_ID = 'test-client';
    process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
    process.env.BETTER_AUTH_SECRET = 'test-secret-test-secret-test-secret';
  });

  afterEach(async () => {
    process.env = { ...savedEnv };
    await gmail.close();
    await prisma.client.organization.deleteMany({
      where: { id: { in: [ws, other] } },
    });
  });

  afterAll(async () => {
    await prisma.client.user.delete({ where: { id: userId } });
    await prisma.client.$disconnect();
  });

  it('builds the board from past emails', async () => {
    await connect();
    await sync.sync(ws);

    expect(await board()).toEqual([
      'Contoso | Platform Engineer | applied',
      'Fabrikam | Software Development Engineer in Test | applied',
      'Fabrikam | Software Engineer, Web | rejected',
      'Northwind | Backend Engineer | interview',
      'Tailspin | Data Engineer | screening',
    ]);
    const northwind = await applicationAt('Northwind');
    expect(northwind.email?.highlights[0]).toMatchObject({
      type: 'time',
      time: '09:00',
      zone: 'IST',
    });
    // Dates are when things happened, not when they were imported.
    const history = await applications.getStatusHistory(ws, northwind.id);
    expect(history.map((h) => [h.status, h.source])).toEqual([
      ['interview', 'email'],
      ['applied', 'email'],
    ]);
    expect(northwind.appliedAt).toEqual(history[1].createdAt);
    expect(Date.now() - history[1].createdAt.getTime()).toBeGreaterThan(
      19 * 86_400_000,
    );

    expect(await sync.status(ws)).toMatchObject({
      connected: true,
      emailAddress: 'asha@example.com',
      importing: false,
      syncing: false,
      tracked: 5,
      toReview: 1,
    });
    expect(await board(other)).toEqual([]);
  });

  it('changes nothing when the same emails are read again', async () => {
    await connect();
    await sync.sync(ws);
    const before = await prisma.client.emailEvent.count({
      where: { organizationId: ws },
    });
    await prisma.client.gmailAccount.update({
      where: { organizationId: ws },
      data: { syncedThrough: null },
    });
    await sync.sync(ws);
    expect(
      await prisma.client.emailEvent.count({ where: { organizationId: ws } }),
    ).toBe(before);
    expect(await board()).toHaveLength(5);
  });

  it('lets a change made by hand win over older emails', async () => {
    const job = await prisma.client.job.create({
      data: {
        title: 'Backend Engineer',
        company: 'Northwind',
        location: '',
        ownerOrganizationId: ws,
      },
    });
    const { id } = await applications.create(ws, { jobId: job.id });
    await applications.update(ws, id, { status: 'withdrawn' });
    await connect();
    await sync.sync(ws);
    expect((await applicationAt('Northwind')).status).toBe('withdrawn');
    expect(await tracking.list(ws, { applicationId: id })).toHaveLength(2);
  });

  it('asks which application an unclear email belongs to', async () => {
    await connect();
    await sync.sync(ws);
    gmail.messages.push(
      gmailMessage({
        id: 'fabrikam-unclear',
        from: 'Careers Fabrikam <careers@talent.fabrikam.example>',
        subject: 'Invitation to interview',
        text: 'Hello Asha, thank you for applying. We would like to invite you to an interview.',
        at: new Date(),
      }),
      // Only one application is still open there, so make a second.
      gmailMessage({
        id: 'fabrikam-third',
        from: 'Careers Fabrikam <careers@talent.fabrikam.example>',
        subject: 'Asha, we have received your application',
        text: 'Thank you for your application for the Product Designer role.',
        at: new Date(Date.now() - 60_000),
      }),
    );
    await sync.sync(ws);

    const waiting = await tracking.list(ws, { state: 'review' });
    const email = waiting.find((e) => e.company === 'Fabrikam');
    expect(email?.reviewReason).toContain('more than one application');
    const target = (await applications.listByWorkspace(ws)).find(
      (a) => a.job?.title === 'Product Designer',
    );
    await tracking.confirm(ws, email?.id ?? '', { applicationId: target?.id });
    expect((await applications.findById(ws, target?.id ?? ''))?.status).toBe(
      'interview',
    );
    await expect(tracking.confirm(other, email?.id ?? '', {})).rejects.toThrow(
      'Email not found',
    );
  });

  it('tracks a waiting email as a new application', async () => {
    gmail.messages.push(
      gmailMessage({
        id: 'litware-test',
        from: 'Litware <jobs@litware.example>',
        subject: 'Your online assessment link',
        text: 'Hello, please complete the online assessment before the call.',
        at: new Date(),
      }),
    );
    await connect();
    await sync.sync(ws);
    const waiting = await tracking.list(ws, { state: 'review' });
    expect(waiting).toHaveLength(2);
    // One answer settles every waiting email from that company.
    await tracking.confirm(ws, waiting[1].id, { role: 'Site Engineer' });
    expect(await board()).toContain('Litware | Site Engineer | interview');
    expect(await tracking.list(ws, { state: 'review' })).toEqual([]);
  });

  it('undoes a stage change and a new application', async () => {
    await connect();
    await sync.sync(ws);
    const northwind = await applicationAt('Northwind');
    const [latest] = await tracking.list(ws, { applicationId: northwind.id });
    await tracking.undo(ws, latest.id);
    expect((await applicationAt('Northwind')).status).toBe('applied');

    const tailspin = await applicationAt('Tailspin');
    const [created] = await tracking.list(ws, { applicationId: tailspin.id });
    await tracking.undo(ws, created.id);
    expect((await board()).join()).not.toContain('Tailspin');
    // The placeholder job goes with it.
    expect(
      await prisma.client.job.count({
        where: { ownerOrganizationId: ws, company: 'Tailspin' },
      }),
    ).toBe(0);
  });

  it('asks to reconnect when Google withdraws access', async () => {
    await connect();
    gmail.accessRevoked = true;
    await sync.sync(ws);
    expect(await sync.status(ws)).toMatchObject({
      needsReconnect: true,
      syncing: false,
    });
    gmail.accessRevoked = false;
    await connect();
    await sync.sync(ws);
    expect(await sync.status(ws)).toMatchObject({
      needsReconnect: false,
      tracked: 5,
    });
  });

  it('refuses a sign-in that this person did not start', async () => {
    const state = stateFrom(sync.connectUrl(ws, userId));
    const attempt = (workspaceId: string, user: string, value: string) =>
      sync.connect(workspaceId, user, { code: 'fake-code', state: value });
    await expect(attempt(other, userId, state)).rejects.toThrow('confirmed');
    await expect(attempt(ws, randomUUID(), state)).rejects.toThrow('confirmed');
    await expect(attempt(ws, userId, `${state}x`)).rejects.toThrow('confirmed');
    gmail.scope = 'openid';
    await expect(attempt(ws, userId, state)).rejects.toThrow('permission');
    expect(
      await prisma.client.gmailAccount.count({ where: { organizationId: ws } }),
    ).toBe(0);
  });

  it('stores access encrypted and keeps the board after disconnecting', async () => {
    await connect();
    await sync.sync(ws);
    const account = await prisma.client.gmailAccount.findUniqueOrThrow({
      where: { organizationId: ws },
    });
    expect(JSON.stringify(account)).not.toContain('fake-refresh');
    await sync.disconnect(ws);
    expect(gmail.requests).toContain('POST /revoke');
    expect(await sync.status(ws)).toMatchObject({ connected: false });
    expect(await board()).toHaveLength(5);
  });

  it('accepts an AI answer only when the email contains it', async () => {
    gmail.messages = [
      gmailMessage({
        id: 'plain',
        from: 'Northwind Careers <no-reply@ashbyhq.com>',
        subject: 'We got your application',
        text: 'Thank you for applying. Team: Payments Platform.',
        at: new Date(),
      }),
    ];
    await connect();
    await sync.setUseAi(ws, true);
    ai.generateCompletion.mockResolvedValueOnce({
      text: '{"company":"Northwind","role":"Chief Executive"}',
    });
    await sync.sync(ws);
    expect(await board()).toEqual(['Northwind | Role not stated | applied']);
  });

  it('carries on past an email it cannot handle', async () => {
    await connect();
    const real = tracking.ingest.bind(tracking);
    const ingest = jest
      .spyOn(tracking, 'ingest')
      .mockImplementation((workspaceId, email, job) =>
        email.id === 'tailspin-test'
          ? Promise.reject(new Error('Invalid `tx` invocation'))
          : real(workspaceId, email, job),
      );
    await sync.sync(ws);
    expect(await board()).toHaveLength(4);
    expect((await sync.status(ws)).lastError).toBeNull();

    // When nothing works, say so without internal details.
    ingest.mockRejectedValue(new Error('Invalid `tx` invocation'));
    await prisma.client.emailEvent.deleteMany({
      where: { organizationId: ws },
    });
    await prisma.client.gmailAccount.update({
      where: { organizationId: ws },
      data: { syncedThrough: null },
    });
    await sync.sync(ws);
    expect((await sync.status(ws)).lastError).toBe(
      'Something went wrong while reading your emails.',
    );
    ingest.mockRestore();
  });

  it('runs one sync at a time', async () => {
    await connect();
    await Promise.all([sync.sync(ws), sync.sync(ws), sync.sync(ws)]);
    expect(await board()).toHaveLength(5);
    expect(gmail.requests.filter((r) => r === 'POST /token')).toHaveLength(2);
  });
});
