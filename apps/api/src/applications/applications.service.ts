import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import {
  type Application,
  type EmailEvent,
  type Job,
  Prisma,
} from '../generated/prisma/client';
import { EMAIL_JOB_SOURCE } from '../jobs/job-source';
import { deriveJobStateStatus } from '../jobs/job-state';
import { summarizeEmails } from './application-emails';
import type {
  ApplicationJobSummary,
  ApplicationRecord,
  ApplicationStatus,
  ApplicationStatusHistoryRecord,
  CreateApplicationInput,
  MarkAppliedInput,
  MoveApplicationInput,
  UpdateApplicationInput,
} from './applications.types';
import { APPLICATION_STATUSES } from './applications.types';

type ApplicationWithJob = Application & {
  job?: (Job & { matches?: { overallScore: number }[] }) | null;
  emailEvents?: Pick<EmailEvent, 'kind' | 'receivedAt' | 'details'>[];
};

type Tx = Prisma.TransactionClient;
type StatusSource = ApplicationStatusHistoryRecord['source'];

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Order of cards in a board column. The web app sorts the same way. */
const BOARD_ORDER = [
  { boardPosition: { sort: 'asc', nulls: 'first' } },
  { updatedAt: 'desc' },
  { id: 'asc' },
] satisfies Prisma.ApplicationOrderByWithRelationInput[];

/** The emails behind what a card shows, newest first. */
const LINKED_EMAILS = {
  where: { state: 'applied' },
  orderBy: { receivedAt: 'desc' },
  take: 5,
  select: { kind: true, receivedAt: true, details: true },
} satisfies Prisma.Application$emailEventsArgs;

/** Pipeline stages that can only be reached after the user has applied. */
const POST_APPLY_STATUSES: readonly ApplicationStatus[] = [
  'applied',
  'screening',
  'interview',
  'offer',
  'rejected',
];

/**
 * Application is the canonical record of a user's application to a job.
 *
 * WorkspaceJobState mirrors it so the Job Radar and the Applications CRM agree:
 * - application in an applied stage  → job state status "applied", same appliedAt
 * - application "saved"              → job state saved (status "saved", isSaved)
 * - application deleted              → an "applied" job state reverts to
 *                                      "saved"/"discovered"
 * Every mutation below updates both records in one transaction.
 */
@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Query ──────────────────────────────────────────────────────────────

  async listByWorkspace(workspaceId: string): Promise<ApplicationRecord[]> {
    const rows = await this.prisma.client.application.findMany({
      where: { organizationId: workspaceId },
      include: {
        job: {
          include: {
            matches: {
              where: { organizationId: workspaceId, resumeProfileId: null },
              select: { overallScore: true },
            },
          },
        },
        emailEvents: LINKED_EMAILS,
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map((r: ApplicationWithJob) => this.map(r));
  }

  async findById(
    workspaceId: string,
    applicationId: string,
  ): Promise<ApplicationRecord | null> {
    if (!uuidPattern.test(applicationId)) return null;
    const row = await this.prisma.client.application.findFirst({
      where: { id: applicationId, organizationId: workspaceId },
      include: { job: true, emailEvents: LINKED_EMAILS },
    });
    return row ? this.map(row) : null;
  }

  /**
   * The Application facts Job Radar state must mirror: null when the workspace
   * has not applied to the job, otherwise the applied-stage appliedAt.
   */
  async getAppliedMirror(
    workspaceId: string,
    jobId: string,
  ): Promise<{ appliedAt: Date | null } | null> {
    const row = await this.prisma.client.application.findFirst({
      where: { organizationId: workspaceId, jobId },
      select: { status: true, appliedAt: true },
    });
    return row && this.isAppliedStage(row.status, row.appliedAt)
      ? { appliedAt: row.appliedAt }
      : null;
  }

  async getStatusHistory(
    workspaceId: string,
    applicationId: string,
  ): Promise<ApplicationStatusHistoryRecord[]> {
    const app = await this.findById(workspaceId, applicationId);
    if (!app)
      throw new NotFoundException(`Application ${applicationId} not found.`);

    const rows = await this.prisma.client.applicationStatusHistory.findMany({
      where: { applicationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });

    return rows.map((r) => ({
      id: r.id,
      applicationId: r.applicationId,
      status: r.status as ApplicationStatus,
      notes: r.notes,
      source: r.source === 'email' ? 'email' : 'user',
      createdAt: r.createdAt,
    }));
  }

  // ── Mutations ─────────────────────────────────────────────────────────

  async create(
    workspaceId: string,
    input: CreateApplicationInput,
  ): Promise<ApplicationRecord> {
    const status = input.status ?? 'saved';
    this.assertValidStatus(status);
    await this.assertJobExists(input.jobId, workspaceId);
    await this.assertResumeReferences(workspaceId, input);

    const existing = await this.prisma.client.application.findFirst({
      where: { organizationId: workspaceId, jobId: input.jobId },
    });

    if (existing) {
      throw new BadRequestException(
        `An application for job ${input.jobId} already exists in this workspace.`,
      );
    }

    // Tracking a job you already built a targeted resume for links that
    // resume automatically (only when the caller chose no resume themselves).
    const targeted =
      !input.resumeProfileId && !input.resumeVersionId
        ? await this.latestTargetedVersion(workspaceId, input.jobId)
        : null;

    const row = await this.prisma.client
      .$transaction(async (tx) => {
        const created = await tx.application.create({
          data: {
            organizationId: workspaceId,
            jobId: input.jobId,
            status,
            notes: input.notes ?? null,
            appliedAt:
              input.appliedAt ?? (status === 'applied' ? new Date() : null),
            followUpAt: input.followUpAt ?? null,
            deadlineAt: input.deadlineAt ?? null,
            resumeProfileId:
              input.resumeProfileId ?? targeted?.resumeProfileId ?? null,
            resumeVersionId:
              input.resumeVersionId ?? targeted?.resumeVersionId ?? null,
          },
          include: { job: true },
        });

        await tx.applicationStatusHistory.create({
          data: {
            applicationId: created.id,
            status,
            notes: `Application created with status "${status}".`,
          },
        });

        await this.syncWorkspaceJobState(tx, workspaceId, created);
        return created;
      })
      .catch((error: unknown) => {
        // A concurrent request created it between the check and the insert.
        if (isUniqueViolation(error)) {
          throw new BadRequestException(
            `An application for job ${input.jobId} already exists in this workspace.`,
          );
        }
        throw error;
      });

    return this.map(row);
  }

  async update(
    workspaceId: string,
    applicationId: string,
    input: UpdateApplicationInput,
  ): Promise<ApplicationRecord> {
    const existing = await this.findById(workspaceId, applicationId);
    if (!existing) {
      throw new NotFoundException(`Application ${applicationId} not found.`);
    }

    if (input.status) {
      this.assertValidStatus(input.status);
    }
    await this.assertResumeReferences(
      workspaceId,
      {
        resumeProfileId: input.resumeProfileId,
        resumeVersionId: input.resumeVersionId,
      },
      input.resumeProfileId ?? existing.resumeProfileId,
    );

    // Moving to "applied" records when it happened unless the caller set it.
    const appliedAt =
      input.appliedAt !== undefined
        ? input.appliedAt
        : input.status === 'applied' && !existing.appliedAt
          ? new Date()
          : undefined;

    // A resume version belongs to exactly one profile: switching profile
    // without naming a new version drops the old profile's version.
    const profileChanged =
      input.resumeProfileId !== undefined &&
      input.resumeProfileId !== existing.resumeProfileId;
    const resumeVersionId =
      input.resumeVersionId ?? (profileChanged ? null : undefined);

    const row = await this.prisma.client.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: {
          ...(input.status ? { status: input.status } : {}),
          // A new column is a new list: the card starts at the top of it.
          ...(input.status && input.status !== existing.status
            ? { boardPosition: null }
            : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(appliedAt !== undefined ? { appliedAt } : {}),
          ...(input.followUpAt !== undefined
            ? { followUpAt: input.followUpAt }
            : {}),
          ...(input.deadlineAt !== undefined
            ? { deadlineAt: input.deadlineAt }
            : {}),
          ...(input.resumeProfileId !== undefined
            ? { resumeProfileId: input.resumeProfileId }
            : {}),
          ...(resumeVersionId !== undefined ? { resumeVersionId } : {}),
        },
        include: { job: true },
      });

      if (input.status && input.status !== existing.status) {
        await tx.applicationStatusHistory.create({
          data: {
            applicationId,
            status: input.status,
            notes: input.notes ?? null,
          },
        });
      }

      await this.syncWorkspaceJobState(tx, workspaceId, updated);
      return updated;
    });

    return this.map(row);
  }

  /**
   * Drop an application into a board column at a given place and save that
   * column's order. Changing column is a normal stage change (history, applied
   * date, Job Radar state). Moves in one workspace run one at a time.
   */
  async move(
    workspaceId: string,
    applicationId: string,
    input: MoveApplicationInput,
  ): Promise<ApplicationRecord> {
    this.assertValidStatus(input.status);
    if (!uuidPattern.test(applicationId)) {
      throw new NotFoundException(`Application ${applicationId} not found.`);
    }

    const row = await this.prisma.client.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM applications
        WHERE organization_id = ${workspaceId}::uuid
        ORDER BY id
        FOR UPDATE`;

      const existing = await tx.application.findFirst({
        where: { id: applicationId, organizationId: workspaceId },
        include: { job: true },
      });
      if (!existing) {
        throw new NotFoundException(`Application ${applicationId} not found.`);
      }

      let current: ApplicationWithJob = existing;
      if (existing.status !== input.status) {
        current = await tx.application.update({
          where: { id: applicationId },
          data: {
            status: input.status,
            ...(input.status === 'applied' && !existing.appliedAt
              ? { appliedAt: new Date() }
              : {}),
          },
          include: { job: true },
        });
        await tx.applicationStatusHistory.create({
          data: { applicationId, status: input.status, notes: null },
        });
        await this.syncWorkspaceJobState(tx, workspaceId, current);
      }

      const others = await tx.application.findMany({
        where: {
          organizationId: workspaceId,
          status: input.status,
          id: { not: applicationId },
        },
        select: { id: true },
        orderBy: BOARD_ORDER,
      });
      const ids = others.map((o) => o.id);
      const index = input.beforeId ? ids.indexOf(input.beforeId) : -1;
      ids.splice(index === -1 ? ids.length : index, 0, applicationId);

      // Raw SQL on purpose: Prisma would also bump updated_at on every card in
      // the column, and that date means "the user last changed this".
      await tx.$executeRaw`
        UPDATE applications AS a
        SET board_position = o.position - 1
        FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS o(id, position)
        WHERE a.id = o.id AND a.organization_id = ${workspaceId}::uuid`;

      return { ...current, boardPosition: ids.indexOf(applicationId) };
    });

    return this.map(row);
  }

  /**
   * Record that the workspace applied to a job, creating the Application if
   * needed. An application already past "applied" keeps its stage; a supplied
   * resume profile is always recorded.
   */
  async markApplied(
    workspaceId: string,
    jobId: string,
    input: MarkAppliedInput = {},
  ): Promise<ApplicationRecord> {
    await this.assertJobExists(jobId, workspaceId);
    await this.assertResumeReferences(workspaceId, {
      resumeProfileId: input.resumeProfileId,
    });

    const targeted = !input.resumeProfileId
      ? await this.latestTargetedVersion(workspaceId, jobId)
      : null;

    // A concurrent request may insert the application between our read and
    // insert (unique organization_id + job_id); one retry then finds it.
    const run = () =>
      this.prisma.client.$transaction(async (tx) => {
        const existing = await tx.application.findFirst({
          where: { organizationId: workspaceId, jobId },
        });

        if (!existing) {
          const created = await tx.application.create({
            data: {
              organizationId: workspaceId,
              jobId,
              status: 'applied',
              notes: input.notes ?? null,
              appliedAt: input.appliedAt ?? new Date(),
              resumeProfileId:
                input.resumeProfileId ?? targeted?.resumeProfileId ?? null,
              resumeVersionId: targeted?.resumeVersionId ?? null,
            },
            include: { job: true },
          });
          await tx.applicationStatusHistory.create({
            data: {
              applicationId: created.id,
              status: 'applied',
              notes: input.notes ?? 'Marked as applied.',
            },
          });
          await this.syncWorkspaceJobState(tx, workspaceId, created);
          return created;
        }

        const advancing = !this.isAppliedStage(
          existing.status,
          existing.appliedAt,
        );
        const updated = await tx.application.update({
          where: { id: existing.id },
          data: {
            ...(advancing ? { status: 'applied', boardPosition: null } : {}),
            ...(input.appliedAt
              ? { appliedAt: input.appliedAt }
              : existing.appliedAt
                ? {}
                : { appliedAt: new Date() }),
            ...(input.resumeProfileId &&
            input.resumeProfileId !== existing.resumeProfileId
              ? {
                  resumeProfileId: input.resumeProfileId,
                  resumeVersionId: null,
                }
              : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
          },
          include: { job: true },
        });

        if (advancing) {
          await tx.applicationStatusHistory.create({
            data: {
              applicationId: existing.id,
              status: 'applied',
              notes: input.notes ?? 'Marked as applied.',
            },
          });
        }

        await this.syncWorkspaceJobState(tx, workspaceId, updated);
        return updated;
      });

    const row = await run().catch((error: unknown) => {
      if (isUniqueViolation(error)) return run();
      throw error;
    });

    return this.map(row);
  }

  async delete(workspaceId: string, applicationId: string): Promise<void> {
    const existing = await this.findById(workspaceId, applicationId);
    if (!existing) {
      throw new NotFoundException(`Application ${applicationId} not found.`);
    }

    await this.prisma.client.$transaction(async (tx) => {
      await tx.application.delete({ where: { id: applicationId } });
      await this.syncWorkspaceJobState(tx, workspaceId, {
        jobId: existing.jobId,
        status: null,
        appliedAt: null,
      });
      if (existing.job?.source === EMAIL_JOB_SOURCE) {
        await this.dropEmailJob(tx, workspaceId, existing.jobId);
      }
    });
  }

  // ── Changes made from emails ───────────────────────────────────────────
  // These run inside the caller's transaction, so an email and what it changed
  // are saved together, and carry the date the email arrived.

  async createInTransaction(
    tx: Tx,
    workspaceId: string,
    input: {
      jobId: string;
      status: ApplicationStatus;
      at: Date;
      source: StatusSource;
    },
  ): Promise<string> {
    const created = await tx.application.create({
      data: {
        organizationId: workspaceId,
        jobId: input.jobId,
        status: input.status,
        appliedAt: input.at,
      },
    });
    await tx.applicationStatusHistory.create({
      data: {
        applicationId: created.id,
        status: input.status,
        source: input.source,
        createdAt: input.at,
      },
    });
    await this.syncWorkspaceJobState(tx, workspaceId, created);
    return created.id;
  }

  async changeStatusInTransaction(
    tx: Tx,
    workspaceId: string,
    applicationId: string,
    input: {
      status: ApplicationStatus;
      at: Date;
      source: StatusSource;
      notes?: string;
    },
  ): Promise<void> {
    const current = await tx.application.findFirst({
      where: { id: applicationId, organizationId: workspaceId },
    });
    if (!current) {
      throw new NotFoundException(`Application ${applicationId} not found.`);
    }
    const updated = await tx.application.update({
      where: { id: applicationId },
      data: {
        status: input.status,
        boardPosition: null,
        // Any reply from the employer means the application was sent.
        ...(input.status !== 'saved' && !current.appliedAt
          ? { appliedAt: input.at }
          : {}),
      },
    });
    await tx.applicationStatusHistory.create({
      data: {
        applicationId,
        status: input.status,
        source: input.source,
        notes: input.notes ?? null,
        createdAt: input.at,
      },
    });
    await this.syncWorkspaceJobState(tx, workspaceId, updated);
  }

  async deleteInTransaction(
    tx: Tx,
    workspaceId: string,
    applicationId: string,
  ): Promise<void> {
    const deleted = await tx.application.delete({
      where: { id: applicationId, organizationId: workspaceId },
    });
    await this.syncWorkspaceJobState(tx, workspaceId, {
      jobId: deleted.jobId,
      status: null,
      appliedAt: null,
    });
    await this.dropEmailJob(tx, workspaceId, deleted.jobId);
  }

  /** A job known only from an email is of no use without its application. */
  private async dropEmailJob(
    tx: Tx,
    workspaceId: string,
    jobId: string,
  ): Promise<void> {
    await tx.job.deleteMany({
      where: {
        id: jobId,
        source: EMAIL_JOB_SOURCE,
        ownerOrganizationId: workspaceId,
      },
    });
  }

  // ── Private helpers ────────────────────────────────────────────────────

  private isAppliedStage(status: string, appliedAt: Date | null): boolean {
    return (
      POST_APPLY_STATUSES.includes(status as ApplicationStatus) ||
      (status === 'withdrawn' && appliedAt !== null)
    );
  }

  /**
   * Mirror an Application (or its deletion, status=null) onto WorkspaceJobState
   * using the single Job Radar invariant (jobs/job-state.ts):
   *   status    = derived from (applied-stage Application, isDismissed, isSaved)
   *   appliedAt = the applied-stage Application's appliedAt, else null
   * Tracking an Application at "saved" also bookmarks the job (isSaved).
   */
  private async syncWorkspaceJobState(
    tx: Tx,
    workspaceId: string,
    app: { jobId: string; status: string | null; appliedAt: Date | null },
  ): Promise<void> {
    const where = {
      organizationId_jobId: { organizationId: workspaceId, jobId: app.jobId },
    };
    const state = await tx.workspaceJobState.findUnique({ where });

    const applied =
      app.status !== null && this.isAppliedStage(app.status, app.appliedAt);
    const isSaved = app.status === 'saved' ? true : (state?.isSaved ?? false);
    const isDismissed = state?.isDismissed ?? false;
    const data = {
      isSaved,
      isDismissed,
      status: deriveJobStateStatus({ applied, isSaved, isDismissed }),
      appliedAt: applied ? app.appliedAt : null,
    };

    // No row and nothing to record (e.g. a never-applied withdrawal).
    if (!state && !applied && !isSaved) return;

    await tx.workspaceJobState.upsert({
      where,
      update: data,
      create: { organizationId: workspaceId, jobId: app.jobId, ...data },
    });
  }

  /**
   * The newest targeted resume version this workspace created for the job
   * (Job Radar records the job in the version's artifact metadata).
   */
  private async latestTargetedVersion(
    workspaceId: string,
    jobId: string,
  ): Promise<{ resumeProfileId: string; resumeVersionId: string } | null> {
    const version = await this.prisma.client.resumeVersion.findFirst({
      where: {
        organizationId: workspaceId,
        artifactMetadata: { path: ['jobId'], equals: jobId },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, resumeProfileId: true },
    });
    return version
      ? {
          resumeProfileId: version.resumeProfileId,
          resumeVersionId: version.id,
        }
      : null;
  }

  /**
   * Called when a targeted resume is created for a job. If the workspace
   * already tracks that job, link the new version to the application, unless
   * the application has moved past "saved" and already has a resume version:
   * the resume you actually applied with must not change silently.
   * No application => nothing to do (it is linked when you track the job).
   */
  async linkTargetedResume(
    workspaceId: string,
    jobId: string,
    resumeProfileId: string,
    resumeVersionId: string,
  ): Promise<boolean> {
    const application = await this.prisma.client.application.findFirst({
      where: { organizationId: workspaceId, jobId },
    });
    if (!application) return false;
    if (application.status !== 'saved' && application.resumeVersionId) {
      return false;
    }
    await this.prisma.client.application.update({
      where: { id: application.id },
      data: { resumeProfileId, resumeVersionId },
    });
    return true;
  }

  private async assertJobExists(
    jobId: string,
    workspaceId: string,
  ): Promise<void> {
    const job = uuidPattern.test(jobId)
      ? await this.prisma.client.job.findFirst({
          where: {
            id: jobId,
            OR: [
              { ownerOrganizationId: null },
              { ownerOrganizationId: workspaceId },
            ],
          },
          select: { id: true },
        })
      : null;
    if (!job) {
      throw new NotFoundException(`Job ${jobId} not found.`);
    }
  }

  /**
   * Caller-supplied resume references must belong to this workspace, and a
   * supplied version must belong to the application's resume profile.
   */
  private async assertResumeReferences(
    workspaceId: string,
    refs: { resumeProfileId?: string | null; resumeVersionId?: string | null },
    versionProfileScope: string | null | undefined = refs.resumeProfileId,
  ): Promise<void> {
    if (refs.resumeProfileId) {
      const profile = uuidPattern.test(refs.resumeProfileId)
        ? await this.prisma.client.resumeProfile.findFirst({
            where: { id: refs.resumeProfileId, organizationId: workspaceId },
            select: { id: true },
          })
        : null;
      if (!profile) {
        throw new NotFoundException('Resume profile not found.');
      }
    }

    if (refs.resumeVersionId) {
      const version = uuidPattern.test(refs.resumeVersionId)
        ? await this.prisma.client.resumeVersion.findFirst({
            where: {
              id: refs.resumeVersionId,
              organizationId: workspaceId,
              ...(versionProfileScope
                ? { resumeProfileId: versionProfileScope }
                : {}),
            },
            select: { id: true },
          })
        : null;
      if (!version) {
        throw new NotFoundException('Resume version not found.');
      }
    }
  }

  private assertValidStatus(
    status: string,
  ): asserts status is ApplicationStatus {
    if (!APPLICATION_STATUSES.includes(status as ApplicationStatus)) {
      throw new BadRequestException(
        `Invalid application status "${status}". Valid values: ${APPLICATION_STATUSES.join(', ')}.`,
      );
    }
  }

  private map(row: ApplicationWithJob): ApplicationRecord {
    const job: ApplicationJobSummary | null = row.job
      ? {
          id: row.job.id,
          title: row.job.title,
          company: row.job.company,
          location: row.job.location,
          isRemote: row.job.isRemote,
          salaryRange: row.job.salaryRange,
          salaryMin: row.job.salaryMin,
          salaryMax: row.job.salaryMax,
          salaryCurrency: row.job.salaryCurrency,
          source: row.job.source,
          sourceUrl: row.job.sourceUrl,
          postedAt: row.job.postedAt,
          requiredSkills: row.job.requiredSkills,
          matchScore: row.job.matches?.[0]
            ? Math.round(row.job.matches[0].overallScore * 100)
            : null,
        }
      : null;

    return {
      id: row.id,
      organizationId: row.organizationId,
      jobId: row.jobId,
      status: row.status as ApplicationStatus,
      notes: row.notes,
      appliedAt: row.appliedAt,
      followUpAt: row.followUpAt,
      deadlineAt: row.deadlineAt,
      resumeProfileId: row.resumeProfileId,
      resumeVersionId: row.resumeVersionId,
      boardPosition: row.boardPosition,
      email: summarizeEmails(row.emailEvents ?? [], new Date()),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      job,
    };
  }
}
