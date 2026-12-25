import { randomBytes, randomUUID } from 'node:crypto';

import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';

import { auth } from '../auth/better-auth.instance';
import { CareerProfileService } from '../career-profile/career-profile.service';
import { PrismaService } from '../database/prisma.service';
import { classifyEmail } from '../gmail/email-classifier';
import { readMessage } from '../gmail/email-content';
import { EmailTrackingService } from '../gmail/email-tracking.service';
import { JobsService } from '../jobs/jobs.service';
import { ResumeProfileService } from '../resume-profile/resume-profile.service';
import { WorkspaceService } from '../workspace/workspace.service';
import { DEMO_EMAIL_DOMAIN, isDemo } from './demo-mode';
import { SAMPLE_JOBS, SAMPLE_PERSON, sampleProfile } from './sample-data';
import { sampleMailbox } from './sample-emails';

const HOUR = 3_600_000;
const LIFETIME = 24 * HOUR;
/** Keeps a small database from filling up if someone runs a script at it. */
const MAX_SANDBOXES = 300;

@Injectable()
export class DemoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DemoService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspaceService,
    private readonly profiles: CareerProfileService,
    private readonly resumes: ResumeProfileService,
    private readonly jobs: JobsService,
    private readonly tracking: EmailTrackingService,
  ) {}

  onModuleInit(): void {
    if (!isDemo()) return;
    const tidy = () =>
      void this.removeExpired().catch((error: unknown) => {
        this.logger.error(`Demo cleanup failed: ${String(error)}`);
      });
    tidy();
    this.timer = setInterval(tidy, HOUR);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** A new account with sample data. Returns the cookies that sign it in. */
  async start(): Promise<string[]> {
    // A sleeping server misses its timer, so tidy up here as well.
    await this.removeExpired();
    const open = await this.prisma.client.user.count({
      where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } },
    });
    if (open >= MAX_SANDBOXES) {
      throw new ServiceUnavailableException(
        'The demo is busy right now. Please try again later.',
      );
    }

    const { headers, response } = await auth.api.signUpEmail({
      body: {
        name: SAMPLE_PERSON.fullName,
        email: `${randomUUID()}@${DEMO_EMAIL_DOMAIN}`,
        // Never shown or stored in the clear: the cookie is the only way in.
        password: randomBytes(32).toString('base64url'),
      },
      returnHeaders: true,
    });
    const userId = response.user.id;
    try {
      await this.fill(userId);
    } catch (error) {
      await this.remove([userId]);
      throw error;
    }
    return headers.getSetCookie();
  }

  private async fill(userId: string): Promise<void> {
    const workspace = await this.workspaces.ensureDefaultWorkspace(userId);
    await this.workspaces.completeOnboarding(userId, workspace.id, {
      name: SAMPLE_PERSON.fullName,
      workspaceName: `${SAMPLE_PERSON.fullName}'s workspace`,
      field: 'Software Engineering',
      targetRole: 'Backend Engineer',
      careerDirection: 'Backend and platform engineering',
      skills: [],
    });
    await this.profiles.save(workspace.id, sampleProfile());

    for (const { save, ...job } of SAMPLE_JOBS) {
      const { job: added } = await this.jobs.addManualJob(workspace.id, job);
      if (save) await this.jobs.saveJob(workspace.id, added.id);
    }

    // The same path real emails take, so the demo shows the real feature.
    const emails = sampleMailbox()
      .map(readMessage)
      .sort((a, b) => a.receivedAt.getTime() - b.receivedAt.getTime());
    for (const email of emails) {
      const found = classifyEmail(email);
      if (found) await this.tracking.ingest(workspace.id, email, found);
    }

    const [resume] = await this.resumes.listByWorkspace(workspace.id);
    const [best] = await this.jobs.listByWorkspace(workspace.id, { limit: 1 });
    await this.jobs.createTargetedResumeVersion(
      best.id,
      workspace.id,
      resume.id,
    );
  }

  async removeExpired(now = Date.now()): Promise<number> {
    const expired = await this.prisma.client.user.findMany({
      where: {
        email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` },
        createdAt: { lt: new Date(now - LIFETIME) },
      },
      select: { id: true },
    });
    await this.remove(expired.map((user) => user.id));
    return expired.length;
  }

  /** Deletes demo accounts and the workspaces only they belong to. */
  private async remove(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    const demoOnly = {
      email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` },
      id: { in: userIds },
    };
    const demoWorkspace = {
      members: { some: {}, every: { user: demoOnly } },
    };
    await this.prisma.client.$transaction([
      // The database refuses to delete a workspace that still has a profile.
      this.prisma.client.masterCareerProfile.deleteMany({
        where: { organization: demoWorkspace },
      }),
      this.prisma.client.organization.deleteMany({ where: demoWorkspace }),
      this.prisma.client.user.deleteMany({ where: demoOnly }),
    ]);
  }
}
