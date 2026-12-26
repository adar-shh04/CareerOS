import { createHash, randomUUID } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ApplicationStatus,
  ConfirmEmailInput,
  EmailDetail,
  EmailEventRecord,
  EmailKind,
} from '@repo/types';

import { ApplicationsService } from '../applications/applications.service';
import { PrismaService } from '../database/prisma.service';
import type { EmailEvent, Prisma } from '../generated/prisma/client';
import { EMAIL_JOB_SOURCE } from '../jobs/job-source';
import type { JobEmail } from './email-classifier';
import type { EmailContent } from './email-content';
import {
  cleanCompany,
  cleanRole,
  companyDomain,
  isJobBoard,
  roleSimilarity,
  sameCompany,
} from './email-identity';

type Tx = Prisma.TransactionClient;

export const UNKNOWN_ROLE = 'Role not stated';

const TARGET: Record<EmailKind, ApplicationStatus | null> = {
  applied: 'applied',
  action: null,
  assessment: 'screening',
  interview: 'interview',
  offer: 'offer',
  rejected: 'rejected',
};
const RANK: Record<string, number> = {
  saved: 0,
  applied: 1,
  screening: 2,
  interview: 3,
  offer: 4,
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Candidate {
  id: string;
  status: string;
  title: string;
  company: string;
  /** When the person last changed the stage by hand. */
  changedByUserAt: Date | null;
  events: {
    kind: string;
    receivedAt: Date;
    fromAddress: string;
    threadId: string;
  }[];
}

const eventInclude = {
  application: {
    select: {
      id: true,
      status: true,
      job: { select: { title: true, company: true } },
    },
  },
} satisfies Prisma.EmailEventInclude;

type EventRow = EmailEvent & {
  application?: {
    id: string;
    status: string;
    job: { title: string; company: string };
  } | null;
};

/** "Reminder - Re: Your next step" and "Your next step" are one subject. */
const plainSubject = (subject: string) =>
  subject
    .toLowerCase()
    .replace(/^(?:\s*(?:re|fwd?|reminder|final reminder)\s*[:–-]\s*)+/, '')
    .trim();

/** Applies job emails to the workspace's applications. */
@Injectable()
export class EmailTrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly applications: ApplicationsService,
  ) {}

  /** Which of these messages were already handled. */
  async known(workspaceId: string, messageIds: string[]): Promise<Set<string>> {
    const rows = await this.prisma.client.emailEvent.findMany({
      where: {
        organizationId: workspaceId,
        gmailMessageId: { in: messageIds },
      },
      select: { gmailMessageId: true },
    });
    return new Set(rows.map((r) => r.gmailMessageId));
  }

  /** Handle one job email. Safe to call twice for the same message. */
  async ingest(
    workspaceId: string,
    email: EmailContent,
    job: JobEmail,
  ): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      await this.lock(tx, workspaceId);
      const seen = await tx.emailEvent.findUnique({
        where: {
          organizationId_gmailMessageId: {
            organizationId: workspaceId,
            gmailMessageId: email.id,
          },
        },
        select: { id: true },
      });
      if (seen) return;

      const data = {
        organizationId: workspaceId,
        gmailMessageId: email.id,
        gmailThreadId: email.threadId,
        receivedAt: email.receivedAt,
        fromName: email.fromName.slice(0, 200),
        fromAddress: email.fromAddress.slice(0, 300),
        subject: email.subject,
        kind: job.kind,
        company: job.company,
        role: job.role,
        details: job.details as unknown as Prisma.InputJsonValue,
      };
      const review = async (reviewReason: string) => {
        // One question per conversation, not one per reminder.
        const waiting = await tx.emailEvent.findMany({
          where: {
            organizationId: workspaceId,
            state: { in: ['review', 'dismissed'] },
            fromAddress: data.fromAddress,
          },
          select: { subject: true },
        });
        const subject = plainSubject(email.subject);
        if (waiting.some((w) => plainSubject(w.subject) === subject)) return;
        await tx.emailEvent.create({
          data: { ...data, state: 'review', reviewReason },
        });
      };

      const names = [job.company, ...job.otherNames].filter(
        (name): name is string => name !== null,
      );
      if (names.length === 0) {
        if (!job.unsubmitted) {
          await review("The email doesn't name the company.");
        }
        return;
      }

      const removed = await tx.emailEvent.findFirst({
        where: {
          organizationId: workspaceId,
          createdApplication: true,
          applicationId: null,
          company: { not: null, in: names },
        },
        orderBy: { receivedAt: 'desc' },
      });
      const match = this.match(
        await this.candidates(tx, workspaceId),
        names,
        email,
        job,
      );

      if (match === 'ambiguous') {
        await review(
          `You have more than one application at ${names[0]}. Which one is this about?`,
        );
        return;
      }

      if (!match) {
        // An application the person removed stays removed.
        if (
          removed &&
          (!job.role ||
            !removed.role ||
            roleSimilarity(job.role, removed.role) >= 0.5) &&
          job.kind !== 'applied'
        ) {
          return;
        }
        // Not sent yet, so there is nothing to track.
        if (job.unsubmitted) return;
        const target = TARGET[job.kind];
        if (!target || !job.mentionsApplication) {
          await review("This isn't linked to an application you're tracking.");
          return;
        }
        const applicationId = await this.createApplication(tx, workspaceId, {
          company: names[0],
          role: job.role,
          status: target,
          at: email.receivedAt,
        });
        await tx.emailEvent.create({
          data: {
            ...data,
            applicationId,
            state: 'applied',
            newStatus: target,
            createdApplication: true,
          },
        });
        return;
      }

      if (job.role && match.title === UNKNOWN_ROLE) {
        await this.nameRole(tx, workspaceId, match.id, job.role);
      }

      const { next, question } = this.nextStatus(match, job.kind, email);
      if (question) {
        await review(question);
        return;
      }
      if (next) {
        await this.applications.changeStatusInTransaction(
          tx,
          workspaceId,
          match.id,
          { status: next, at: email.receivedAt, source: 'email' },
        );
      }
      await tx.emailEvent.create({
        data: {
          ...data,
          applicationId: match.id,
          state: 'applied',
          previousStatus: next ? match.status : null,
          newStatus: next,
        },
      });
    });
  }

  /* ── Decisions the person makes ───────────────────────────────────────── */

  async list(
    workspaceId: string,
    filter: { state?: string; applicationId?: string },
  ): Promise<EmailEventRecord[]> {
    if (filter.applicationId && !uuidPattern.test(filter.applicationId)) {
      return [];
    }
    const rows = await this.prisma.client.emailEvent.findMany({
      where: {
        organizationId: workspaceId,
        ...(filter.state ? { state: filter.state } : {}),
        ...(filter.applicationId
          ? { applicationId: filter.applicationId }
          : {}),
      },
      include: eventInclude,
      orderBy: [{ receivedAt: 'desc' }, { id: 'asc' }],
      take: 100,
    });
    const account = await this.prisma.client.gmailAccount.findUnique({
      where: { organizationId: workspaceId },
      select: { emailAddress: true },
    });
    return rows.map((row) => this.map(row, account?.emailAddress));
  }

  async dismiss(workspaceId: string, eventId: string): Promise<void> {
    const { count } = await this.prisma.client.emailEvent.updateMany({
      where: {
        id: { in: uuidPattern.test(eventId) ? [eventId] : [] },
        organizationId: workspaceId,
        state: 'review',
      },
      data: { state: 'dismissed' },
    });
    if (count === 0) throw new NotFoundException('Email not found.');
  }

  /** The person says which application a waiting email belongs to. */
  async confirm(
    workspaceId: string,
    eventId: string,
    input: ConfirmEmailInput,
  ): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      await this.lock(tx, workspaceId);
      const event = await this.find(tx, workspaceId, eventId, 'review');
      if (input.applicationId) {
        const application = uuidPattern.test(input.applicationId)
          ? await tx.application.findFirst({
              where: { id: input.applicationId, organizationId: workspaceId },
              select: { id: true },
            })
          : null;
        if (!application) throw new NotFoundException('Application not found.');
        await this.link(tx, workspaceId, event, application.id);
        await this.linkRest(tx, workspaceId, event, application.id);
        return;
      }

      const company = cleanCompany(input.company ?? event.company ?? '');
      if (!company) {
        throw new BadRequestException('Enter the company name.');
      }
      const role = input.role?.trim()
        ? input.role.trim().slice(0, 200)
        : event.role;
      const status = TARGET[event.kind as EmailKind] ?? 'applied';
      const applicationId = await this.createApplication(tx, workspaceId, {
        company,
        role,
        status,
        at: event.receivedAt,
      });
      await tx.emailEvent.update({
        where: { id: event.id },
        data: {
          applicationId,
          company,
          role,
          state: 'applied',
          reviewReason: null,
          newStatus: status,
          createdApplication: true,
        },
      });
      await this.linkRest(
        tx,
        workspaceId,
        { ...event, company },
        applicationId,
      );
    });
  }

  /** Attach a waiting email to an application the person pointed at. */
  private async link(
    tx: Tx,
    workspaceId: string,
    event: EmailEvent,
    applicationId: string,
  ): Promise<void> {
    const application = await tx.application.findUniqueOrThrow({
      where: { id: applicationId },
      include: { job: { select: { title: true } } },
    });
    if (event.role && application.job.title === UNKNOWN_ROLE) {
      await this.nameRole(tx, workspaceId, applicationId, event.role);
    }
    // Chosen by hand, so it may reopen a closed application, but an old email
    // still never moves one backwards.
    const target = TARGET[event.kind as EmailKind];
    const next =
      target &&
      target !== application.status &&
      (target === 'rejected' ||
        !(application.status in RANK) ||
        RANK[target] > RANK[application.status])
        ? target
        : null;
    if (next) {
      await this.applications.changeStatusInTransaction(
        tx,
        workspaceId,
        applicationId,
        { status: next, at: event.receivedAt, source: 'email' },
      );
    }
    await tx.emailEvent.update({
      where: { id: event.id },
      data: {
        applicationId,
        state: 'applied',
        reviewReason: null,
        previousStatus: next ? application.status : null,
        newStatus: next,
      },
    });
  }

  /**
   * One answer is enough: other waiting emails from the same company go to the
   * same application, unless they name a different role.
   */
  private async linkRest(
    tx: Tx,
    workspaceId: string,
    answered: EmailEvent,
    applicationId: string,
  ): Promise<void> {
    const { company, role } = answered;
    if (!company) return;
    const waiting = await tx.emailEvent.findMany({
      where: { organizationId: workspaceId, state: 'review' },
      orderBy: { receivedAt: 'asc' },
    });
    for (const event of waiting) {
      if (
        event.company &&
        sameCompany(event.company, company) &&
        (!event.role || !role || roleSimilarity(event.role, role) >= 0.5)
      ) {
        await this.link(tx, workspaceId, event, applicationId);
      }
    }
  }

  /** Take back what an email changed. */
  async undo(workspaceId: string, eventId: string): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      await this.lock(tx, workspaceId);
      const event = await this.find(tx, workspaceId, eventId, 'applied');
      const application = event.applicationId
        ? await tx.application.findUnique({
            where: { id: event.applicationId },
          })
        : null;
      if (!application || !event.newStatus) {
        throw new BadRequestException('This email did not change anything.');
      }
      if (application.status !== event.newStatus) {
        throw new ConflictException(
          'The application has moved on since this email. Change its stage instead.',
        );
      }

      if (event.createdApplication) {
        const others = await tx.emailEvent.count({
          where: { applicationId: application.id, id: { not: event.id } },
        });
        if (others > 0 || application.notes) {
          throw new ConflictException(
            'This application has other emails or notes. Delete it from its page instead.',
          );
        }
        await this.applications.deleteInTransaction(
          tx,
          workspaceId,
          application.id,
        );
      } else {
        await this.applications.changeStatusInTransaction(
          tx,
          workspaceId,
          application.id,
          {
            status: (event.previousStatus ?? 'applied') as ApplicationStatus,
            at: new Date(),
            source: 'user',
            notes: 'Undid a change made from an email.',
          },
        );
      }
      await tx.emailEvent.update({
        where: { id: event.id },
        data: { state: 'undone' },
      });
    });
  }

  /* ── Rules ────────────────────────────────────────────────────────────── */

  /** The application an email is about, null for none, or 'ambiguous'. */
  private match(
    all: Candidate[],
    names: string[],
    email: EmailContent,
    job: JobEmail,
  ): Candidate | 'ambiguous' | null {
    const domain = companyDomain(email.fromAddress);
    const here = all.filter(
      (c) =>
        names.some((name) => sameCompany(name, c.company)) ||
        (domain !== null &&
          c.events.some((e) => companyDomain(e.fromAddress) === domain)),
    );
    if (here.length === 0) return null;

    const scored = here
      .map((c) => ({
        c,
        score:
          job.role && c.title !== UNKNOWN_ROLE
            ? roleSimilarity(job.role, c.title)
            : null,
      }))
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    const exact = scored.filter((s) => s.score === 1);
    if (exact.length > 0) return exact[0].c;

    if (job.kind === 'applied') {
      // A job board's receipt and the employer's own confirmation arrive
      // together and may word the title differently.
      const board = isJobBoard(email.fromAddress);
      const pair = here.filter((c) =>
        c.events.some(
          (e) =>
            e.kind === 'applied' &&
            isJobBoard(e.fromAddress) !== board &&
            Math.abs(e.receivedAt.getTime() - email.receivedAt.getTime()) <
              2 * HOUR,
        ),
      );
      if (pair.length === 1) return pair[0];

      // Without a title on one side, only a very recent one is the same.
      const recent = scored.filter(
        ({ c, score }) =>
          score === null &&
          c.events.some(
            (e) =>
              Math.abs(e.receivedAt.getTime() - email.receivedAt.getTime()) <
              2 * DAY,
          ),
      );
      if (recent.length === 1) return recent[0].c;
      // Tracked by hand before the confirmation arrived.
      const saved = scored.filter(
        ({ c, score }) => c.events.length === 0 && (score ?? 1) >= 0.5,
      );
      if (saved.length === 1) return saved[0].c;
      return null;
    }

    if (!job.role) {
      const thread = here.filter((c) =>
        c.events.some((e) => e.threadId === email.threadId),
      );
      if (thread.length === 1) return thread[0];
      const open = here.filter(
        (c) => !['rejected', 'withdrawn'].includes(c.status),
      );
      if (open.length === 1) return open[0];
      if (here.length === 1) return here[0];
      return 'ambiguous';
    }

    const [best, second] = scored;
    // Companies shorten titles in later emails, so a lone application there is
    // a match unless the titles share nothing.
    if (here.length === 1) {
      return best.score === null || best.score > 0 ? best.c : null;
    }
    if (best.score !== null && best.score >= 0.5) {
      return (second.score ?? 0) >= best.score ? 'ambiguous' : best.c;
    }
    const untitled = scored.filter((s) => s.score === null);
    if (untitled.length === 1) return untitled[0].c;
    return best.score === null || best.score > 0 ? 'ambiguous' : null;
  }

  private nextStatus(
    match: Candidate,
    kind: EmailKind,
    email: EmailContent,
  ): { next: ApplicationStatus | null; question?: string } {
    const target = TARGET[kind];
    const none = { next: null };
    if (!target || target === match.status) return none;

    // What the person did by hand after the email arrived wins.
    if (
      match.status !== 'saved' &&
      match.changedByUserAt &&
      match.changedByUserAt >= email.receivedAt
    ) {
      return none;
    }
    if (match.status === 'withdrawn') return none;
    if (match.status === 'rejected') {
      return kind === 'applied'
        ? none
        : {
            next: null,
            question:
              'This application is marked as rejected, but the email says otherwise.',
          };
    }
    if (target === 'rejected') {
      return match.status === 'offer'
        ? {
            next: null,
            question:
              'You have an offer here, but this looks like a rejection.',
          }
        : { next: target };
    }
    return RANK[target] > RANK[match.status] ? { next: target } : none;
  }

  /* ── Data ─────────────────────────────────────────────────────────────── */

  /** Emails and board moves in one workspace are handled one at a time. */
  private async lock(tx: Tx, workspaceId: string): Promise<void> {
    await tx.$queryRaw`
      SELECT id FROM organizations WHERE id = ${workspaceId}::uuid FOR UPDATE`;
    await tx.$queryRaw`
      SELECT id FROM applications
      WHERE organization_id = ${workspaceId}::uuid
      ORDER BY id
      FOR UPDATE`;
  }

  private async find(
    tx: Tx,
    workspaceId: string,
    eventId: string,
    state: string,
  ): Promise<EmailEvent> {
    const event = uuidPattern.test(eventId)
      ? await tx.emailEvent.findFirst({
          where: { id: eventId, organizationId: workspaceId, state },
        })
      : null;
    if (!event) throw new NotFoundException('Email not found.');
    return event;
  }

  private async candidates(tx: Tx, workspaceId: string): Promise<Candidate[]> {
    const rows = await tx.application.findMany({
      where: { organizationId: workspaceId },
      select: {
        id: true,
        status: true,
        job: { select: { title: true, company: true } },
        history: {
          where: { source: 'user' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
        emailEvents: {
          select: {
            kind: true,
            receivedAt: true,
            fromAddress: true,
            gmailThreadId: true,
          },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      status: row.status,
      title: row.job.title,
      company: row.job.company,
      changedByUserAt: row.history[0]?.createdAt ?? null,
      events: row.emailEvents.map((e) => ({
        kind: e.kind,
        receivedAt: e.receivedAt,
        fromAddress: e.fromAddress,
        threadId: e.gmailThreadId,
      })),
    }));
  }

  private async createApplication(
    tx: Tx,
    workspaceId: string,
    input: {
      company: string;
      role: string | null;
      status: ApplicationStatus;
      at: Date;
    },
  ): Promise<string> {
    const title = input.role ?? UNKNOWN_ROLE;

    // A job already on the person's radar is reused, description and all.
    const known = await tx.job.findMany({
      where: {
        OR: [
          { ownerOrganizationId: workspaceId },
          {
            ownerOrganizationId: null,
            workspaceStates: {
              some: { organizationId: workspaceId, isSaved: true },
            },
          },
        ],
        applications: { none: { organizationId: workspaceId } },
      },
      select: { id: true, title: true, company: true },
    });
    const existing = input.role
      ? known.find(
          (job) =>
            sameCompany(job.company, input.company) &&
            roleSimilarity(job.title, title) === 1,
        )
      : undefined;

    const jobId =
      existing?.id ??
      (
        await tx.job.create({
          data: {
            title,
            company: input.company,
            location: '',
            source: EMAIL_JOB_SOURCE,
            ownerOrganizationId: workspaceId,
            // Two applications to the same title are still two applications.
            fingerprint: createHash('sha256')
              .update(
                `gmail|${workspaceId}|${input.company}|${title}|${randomUUID()}`,
              )
              .digest('hex'),
          },
          select: { id: true },
        })
      ).id;

    return this.applications.createInTransaction(tx, workspaceId, {
      jobId,
      status: input.status,
      at: input.at,
      source: 'email',
    });
  }

  /** A later email named the role that the first one left out. */
  private async nameRole(
    tx: Tx,
    workspaceId: string,
    applicationId: string,
    role: string,
  ): Promise<void> {
    await tx.job.updateMany({
      where: {
        source: EMAIL_JOB_SOURCE,
        title: UNKNOWN_ROLE,
        ownerOrganizationId: workspaceId,
        applications: { some: { id: applicationId } },
      },
      data: { title: cleanRole(role) ?? role },
    });
  }

  private map(row: EventRow, mailbox?: string): EmailEventRecord {
    return {
      id: row.id,
      applicationId: row.applicationId,
      kind: row.kind as EmailKind,
      state: row.state as EmailEventRecord['state'],
      receivedAt: row.receivedAt.toISOString(),
      fromName: row.fromName || row.fromAddress,
      subject: row.subject,
      company: row.company,
      role: row.role,
      details: row.details as unknown as EmailDetail[],
      reviewReason: row.reviewReason,
      previousStatus: row.previousStatus as ApplicationStatus | null,
      newStatus: row.newStatus as ApplicationStatus | null,
      createdApplication: row.createdApplication,
      gmailUrl: `https://mail.google.com/mail/${
        mailbox ? `?authuser=${encodeURIComponent(mailbox)}` : ''
      }#all/${encodeURIComponent(row.gmailThreadId)}`,
      application: row.application
        ? {
            id: row.application.id,
            title: row.application.job.title,
            company: row.application.job.company,
            status: row.application.status as ApplicationStatus,
          }
        : null,
    };
  }
}
