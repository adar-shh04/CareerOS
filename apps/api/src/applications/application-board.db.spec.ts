/**
 * Board moves against a real PostgreSQL database: saved order, stage changes,
 * tenant isolation and concurrent drops. Runs only against a disposable
 * database (see test/INTEGRATION_TESTS.md); every row is removed afterwards.
 */
import { randomUUID } from 'node:crypto';

import { NotFoundException } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { ApplicationsService } from './applications.service';
import type { ApplicationStatus } from './applications.types';

const describeWithDatabase = process.env.DATABASE_URL
  ? describe
  : describe.skip;

describeWithDatabase('Application board moves (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const service = new ApplicationsService(prisma);
  const wsA = randomUUID();
  const wsB = randomUUID();
  let ids: string[] = [];

  const add = async (workspaceId: string, title: string) => {
    const job = await prisma.client.job.create({
      data: {
        title,
        company: 'Board Test',
        location: 'Remote',
        ownerOrganizationId: workspaceId,
      },
    });
    return (await service.create(workspaceId, { jobId: job.id })).id;
  };

  const column = async (status: ApplicationStatus) =>
    (
      await prisma.client.application.findMany({
        where: { organizationId: wsA, status },
        orderBy: { boardPosition: 'asc' },
      })
    ).map((a) => ids.indexOf(a.id));

  beforeAll(async () => {
    for (const id of [wsA, wsB]) {
      await prisma.client.organization.create({
        data: { id, name: 'Board test', slug: `board-${id}` },
      });
    }
  });

  beforeEach(async () => {
    await prisma.client.application.deleteMany({
      where: { organizationId: { in: [wsA, wsB] } },
    });
    ids = [];
    for (const title of ['A', 'B', 'C']) ids.push(await add(wsA, title));
    for (const id of ids) {
      await service.move(wsA, id, { status: 'saved', beforeId: null });
    }
  });

  afterAll(async () => {
    await prisma.client.organization.deleteMany({
      where: { id: { in: [wsA, wsB] } },
    });
    await prisma.client.$disconnect();
  });

  it('reorders within a column without touching updated_at or history', async () => {
    const before = await prisma.client.application.findMany({
      where: { organizationId: wsA },
      orderBy: { id: 'asc' },
      select: { id: true, updatedAt: true },
    });

    await service.move(wsA, ids[2], { status: 'saved', beforeId: ids[0] });

    expect(await column('saved')).toEqual([2, 0, 1]);
    const after = await prisma.client.application.findMany({
      where: { organizationId: wsA },
      orderBy: { id: 'asc' },
      select: { id: true, updatedAt: true },
    });
    expect(after).toEqual(before);
    expect(await service.getStatusHistory(wsA, ids[2])).toHaveLength(1);
  });

  it('changes stage, records history and the applied date, and keeps the drop place', async () => {
    await service.move(wsA, ids[0], { status: 'applied', beforeId: null });
    const moved = await service.move(wsA, ids[1], {
      status: 'applied',
      beforeId: ids[0],
    });

    expect(await column('applied')).toEqual([1, 0]);
    expect(await column('saved')).toEqual([2]);
    expect(moved.appliedAt).toBeInstanceOf(Date);
    const history = await service.getStatusHistory(wsA, ids[1]);
    expect(history.map((h) => h.status).sort()).toEqual(['applied', 'saved']);
  });

  it('puts the card at the end when the target card is no longer in the column', async () => {
    await service.move(wsA, ids[0], {
      status: 'saved',
      beforeId: randomUUID(),
    });
    expect(await column('saved')).toEqual([1, 2, 0]);
  });

  it("refuses another workspace's application and leaves it alone", async () => {
    const foreign = await add(wsB, 'Foreign');
    await expect(
      service.move(wsA, foreign, { status: 'offer', beforeId: null }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((await service.findById(wsB, foreign))?.status).toBe('saved');
  });

  it('keeps every position distinct when cards are dropped at the same time', async () => {
    await Promise.all(
      ids.map((id) =>
        service.move(wsA, id, { status: 'interview', beforeId: null }),
      ),
    );
    const rows = await prisma.client.application.findMany({
      where: { organizationId: wsA, status: 'interview' },
      select: { boardPosition: true },
    });
    expect(rows.map((r) => r.boardPosition).sort()).toEqual([0, 1, 2]);
  });
});
