import { Injectable } from '@nestjs/common';
import type {
  ApplicationStatus,
  JobLead,
  JobOpportunity,
  WorkspaceOverview,
} from '@repo/types';
import { APPLICATION_STATUSES } from '@repo/types';

import { AiCapabilityService } from '../byok/ai-capability.service';
import { PrismaService } from '../database/prisma.service';
import { isDemo } from '../demo/demo-mode';
import { isSearchRunning } from '../job-search/job-search.service';
import { toWishes } from '../job-search/search-wishes';
import { takeableJobs, undecidedJobs } from '../job-search/takeable-jobs';
import { EMAIL_JOB_SOURCE } from '../jobs/job-source';
import { JobsService } from '../jobs/jobs.service';

const DAY = 24 * 3_600_000;
const LEADS = 5;
const TO_APPLY = 5;

const toLead = (job: JobOpportunity): JobLead => ({
  id: job.id,
  title: job.title,
  company: job.company,
  location: job.location,
  isRemote: job.isRemote,
  needsVisa: job.needsVisa,
  salaryRange: job.salaryRange,
  postedAt: job.postedAt,
  source: job.source,
  sourceUrl: job.sourceUrl,
  matchScore: job.matchScore,
  requiredSkills: job.requiredSkills,
  missingSkills: job.missingSkills,
});

/** Newest of several dated entries, ignoring missing ones. */
function newest<T extends { at: string }>(...entries: (T | null)[]): T | null {
  return entries.reduce<T | null>(
    (best, entry) =>
      entry && (!best || Date.parse(entry.at) > Date.parse(best.at))
        ? entry
        : best,
    null,
  );
}

/** The missing skill most jobs require, spelled the way the jobs spell it. */
export function findTopGap(
  matches: { missingSkills: string[]; requiredSkills: string[] }[],
): { skill: string; jobs: number } | null {
  const gaps = new Map<string, { skill: string; jobs: number }>();
  for (const { missingSkills, requiredSkills } of matches) {
    for (const key of new Set(missingSkills.map((s) => s.toLowerCase()))) {
      const gap = gaps.get(key) ?? {
        skill: requiredSkills.find((s) => s.toLowerCase() === key) ?? key,
        jobs: 0,
      };
      gaps.set(key, { ...gap, jobs: gap.jobs + 1 });
    }
  }
  return (
    [...gaps.values()].sort(
      (a, b) => b.jobs - a.jobs || a.skill.localeCompare(b.skill),
    )[0] ?? null
  );
}

/** Feeds the cards on the console home page. */
@Injectable()
export class OverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobsService: JobsService,
    private readonly aiCapability: AiCapabilityService,
  ) {}

  async getOverview(workspaceId: string): Promise<WorkspaceOverview> {
    const db = this.prisma.client;
    // Listing first also brings stored match scores up to date for the gap.
    await this.jobsService.listByWorkspace(workspaceId, {
      limit: 1,
      hideDismissed: true,
    });

    const search = await db.jobSearch.findUnique({
      where: { organizationId: workspaceId },
    });
    const takeable = takeableJobs(workspaceId, search && toWishes(search));
    const undecided = {
      AND: [takeable, undecidedJobs(workspaceId)],
    };
    const visibleJob = {
      ...takeable,
      workspaceStates: {
        none: { organizationId: workspaceId, isDismissed: true },
      },
    };

    const [
      profile,
      totalJobs,
      savedJobs,
      lastAdded,
      lastSaved,
      statusCounts,
      lastStageChange,
      resumeProfiles,
      versionCount,
      lastVersion,
      matches,
      capability,
      toReview,
      leads,
      undecidedCount,
      newToday,
      toApply,
    ] = await Promise.all([
      db.masterCareerProfile.findUnique({
        where: { organizationId: workspaceId },
        select: {
          updatedAt: true,
          fullName: true,
          headline: true,
          _count: {
            select: {
              experiences: true,
              skills: true,
              projects: true,
              education: true,
              certifications: true,
            },
          },
        },
      }),
      db.job.count({ where: visibleJob }),
      db.workspaceJobState.count({
        where: {
          organizationId: workspaceId,
          isSaved: true,
          isDismissed: false,
        },
      }),
      db.job.findFirst({
        where: {
          ownerOrganizationId: workspaceId,
          source: { not: EMAIL_JOB_SOURCE },
        },
        orderBy: { createdAt: 'desc' },
        select: { title: true, company: true, createdAt: true },
      }),
      db.workspaceJobState.findFirst({
        where: {
          organizationId: workspaceId,
          isSaved: true,
          isDismissed: false,
          // Tracked jobs change with their application, which has its own card.
          job: { applications: { none: { organizationId: workspaceId } } },
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          updatedAt: true,
          job: { select: { title: true, company: true } },
        },
      }),
      db.application.groupBy({
        by: ['status'],
        where: { organizationId: workspaceId },
        _count: true,
      }),
      db.applicationStatusHistory.findFirst({
        where: { application: { organizationId: workspaceId } },
        orderBy: { createdAt: 'desc' },
        select: {
          status: true,
          createdAt: true,
          application: {
            select: { job: { select: { title: true, company: true } } },
          },
        },
      }),
      db.resumeProfile.findMany({
        where: { organizationId: workspaceId },
        orderBy: { updatedAt: 'desc' },
        select: { name: true, updatedAt: true },
      }),
      db.resumeVersion.count({ where: { organizationId: workspaceId } }),
      db.resumeVersion.findFirst({
        where: { organizationId: workspaceId },
        orderBy: { createdAt: 'desc' },
        select: {
          targetRole: true,
          targetCompany: true,
          createdAt: true,
          resumeProfile: { select: { name: true } },
        },
      }),
      db.jobMatch.findMany({
        where: {
          organizationId: workspaceId,
          resumeProfileId: null,
          job: visibleJob,
        },
        select: {
          missingSkills: true,
          job: { select: { requiredSkills: true } },
        },
      }),
      this.aiCapability.resolveCapability(workspaceId),
      db.emailEvent.count({
        where: { organizationId: workspaceId, state: 'review' },
      }),
      this.jobsService.listByWorkspace(workspaceId, {
        limit: LEADS,
        undecidedOnly: true,
      }),
      db.job.count({ where: undecided }),
      db.job.count({
        where: { ...undecided, createdAt: { gt: new Date(Date.now() - DAY) } },
      }),
      db.workspaceJobState.findMany({
        where: {
          organizationId: workspaceId,
          isSaved: true,
          isDismissed: false,
          job: { applications: { none: { organizationId: workspaceId } } },
        },
        orderBy: { updatedAt: 'desc' },
        take: TO_APPLY,
        select: {
          job: { select: { id: true, title: true, company: true } },
        },
      }),
    ]);

    const byStatus = Object.fromEntries(
      APPLICATION_STATUSES.map((status) => [
        status,
        statusCounts.find((c) => c.status === status)?._count ?? 0,
      ]),
    ) as Record<ApplicationStatus, number>;
    const latestResume = resumeProfiles.at(0);

    return {
      profile: profile
        ? {
            fullName: profile.fullName,
            updatedAt: profile.updatedAt.toISOString(),
            hasIdentity:
              profile.fullName.trim() !== '' &&
              (profile.headline ?? '').trim() !== '',
            roles: profile._count.experiences,
            skills: profile._count.skills,
            projects: profile._count.projects,
            education: profile._count.education,
            certifications: profile._count.certifications,
          }
        : null,
      jobs: {
        total: totalJobs,
        saved: savedJobs,
        leads: leads.map(toLead),
        undecided: undecidedCount,
        newToday,
        toApply: toApply.map(({ job }) => job),
        search: isDemo()
          ? 'off'
          : !search
            ? 'none'
            : isSearchRunning(search)
              ? 'running'
              : 'idle',
        last: newest(
          lastAdded && {
            action: 'added' as const,
            title: lastAdded.title,
            company: lastAdded.company,
            at: lastAdded.createdAt.toISOString(),
          },
          lastSaved && {
            action: 'saved' as const,
            title: lastSaved.job.title,
            company: lastSaved.job.company,
            at: lastSaved.updatedAt.toISOString(),
          },
        ),
      },
      applications: {
        byStatus,
        last: lastStageChange && {
          title: lastStageChange.application.job.title,
          company: lastStageChange.application.job.company,
          status: lastStageChange.status as ApplicationStatus,
          at: lastStageChange.createdAt.toISOString(),
        },
        toReview,
      },
      resumes: {
        profiles: resumeProfiles.length,
        versions: versionCount,
        last: newest(
          lastVersion && {
            action: 'created' as const,
            name: lastVersion.targetCompany
              ? `${lastVersion.targetRole ?? 'Resume'} at ${lastVersion.targetCompany}`
              : (lastVersion.targetRole ?? lastVersion.resumeProfile.name),
            at: lastVersion.createdAt.toISOString(),
          },
          latestResume
            ? {
                action: 'edited' as const,
                name: latestResume.name,
                at: latestResume.updatedAt.toISOString(),
              }
            : null,
        ),
      },
      coach: {
        aiAvailable: capability.available,
        resumeName: latestResume?.name ?? null,
      },
      insights: {
        jobsCompared: matches.length,
        topGap: findTopGap(
          matches.map((m) => ({
            missingSkills: m.missingSkills,
            requiredSkills: m.job.requiredSkills,
          })),
        ),
      },
    };
  }
}
