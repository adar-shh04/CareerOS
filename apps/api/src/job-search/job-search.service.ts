import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type {
  JobSearchReport,
  JobSearchStatus,
  JobSourceKey,
  LeftOutReason,
} from '@repo/types';

import { ByokService } from '../byok/byok.service';
import { PrismaService } from '../database/prisma.service';
import { isDemo } from '../demo/demo-mode';
import type { JobSearch, Prisma } from '../generated/prisma/client';
import { JobDeduplicationService } from '../jobs/ingestion/job-deduplication.service';
import { JobNormalizationService } from '../jobs/ingestion/job-normalization.service';
import { EMAIL_JOB_SOURCE } from '../jobs/job-source';
import type { CreateJobInput } from '../jobs/jobs.types';
import { PrismaJobsRepository } from '../jobs/prisma-jobs.repository';
import type { JobSearchSetupDto } from './job-search.dto';
import {
  type PlannedSearch,
  planSearches,
  searchAllowance,
  uncoveredCountries,
} from './search-plan';
import { toWishes } from './search-wishes';
import { isAdzunaKeyValid, searchAdzuna } from './sources/adzuna';
import { apifyUsage, isApifyKeyValid, searchApify } from './sources/apify';
import { searchHimalayas } from './sources/himalayas';
import {
  type FoundJob,
  NEWEST_DAYS,
  SourceProblem,
} from './sources/job-source';
import { judge, type SearchWishes, yearsAsked } from './suitability';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Longest a search can take; one older than this was interrupted. */
const STALE_RUN = 30 * MINUTE;
const CHECK_EVERY = 15 * MINUTE;
const PARALLEL_SEARCHES = 3;
/** Found jobs nobody touched are cleared after this; they are filled by then. */
const KEEP_DAYS = 45;
const EXAMPLES = 5;
const MAX_DESCRIPTION = 20_000;
const MAX_SKILLS = 15;

/** Jobs a search added. Everything else a person or an email put there. */
const NOT_FOUND_BY_SEARCH = ['manual', EMAIL_JOB_SOURCE];

type Keys = Record<JobSourceKey, string | null>;
type ToAdd = CreateJobInput & {
  ownerOrganizationId: string;
  fingerprint: string;
};

export function isSearchRunning(
  row: Pick<JobSearch, 'runningSince'> | null,
): boolean {
  const since = row?.runningSince?.getTime();
  return since !== undefined && since > Date.now() - STALE_RUN;
}

@Injectable()
export class JobSearchService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobSearchService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly keys: ByokService,
    private readonly normalization: JobNormalizationService,
    private readonly deduplication: JobDeduplicationService,
    private readonly jobs: PrismaJobsRepository,
  ) {}

  onModuleInit(): void {
    if (isDemo() || process.env.JOB_SEARCH_DAILY === 'false') return;
    this.timer = setInterval(() => void this.searchEveryoneDue(), CHECK_EVERY);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /* ── Setting up ─────────────────────────────────────────────────────── */

  async status(workspaceId: string): Promise<JobSearchStatus> {
    const [row, keys] = await Promise.all([
      this.find(workspaceId),
      this.findKeys(workspaceId),
    ]);
    return {
      available: !isDemo(),
      setup: row && {
        ...toWishes(row),
        homeCity: row.homeCity,
        automatic: row.automatic,
        monthlyLimitUsd: row.monthlyLimitUsd,
      },
      keys: { apify: keys.apify !== null, adzuna: keys.adzuna !== null },
      running: isSearchRunning(row),
      lastRunAt: row?.lastRunAt?.toISOString() ?? null,
      lastReport: (row?.lastReport as JobSearchReport | null) ?? null,
    };
  }

  async save(workspaceId: string, input: JobSearchSetupDto): Promise<void> {
    const countries = [
      ...new Map(
        input.countries.map(({ code, needsVisa }) => [
          code,
          // Nobody needs a visa for the country they live in to look there.
          { code, needsVisa: needsVisa && code !== input.homeCountry },
        ]),
      ).values(),
    ];
    const data = {
      homeCountry: input.homeCountry,
      homeCity: tidy(input.homeCity),
      countries: countries as unknown as Prisma.InputJsonValue,
      cities: input.cities,
      remote: input.remote,
      roles: input.roles,
      level: input.level,
      ...(input.automatic === undefined ? {} : { automatic: input.automatic }),
      ...(input.monthlyLimitUsd === undefined
        ? {}
        : { monthlyLimitUsd: input.monthlyLimitUsd }),
    };
    const row = await this.prisma.client.jobSearch.upsert({
      where: { organizationId: workspaceId },
      create: { organizationId: workspaceId, ...data },
      update: data,
    });
    await this.clearUnsuitable(workspaceId, toWishes(row));
    // Fit depends on these answers, so stored scores are worked out again.
    await this.prisma.client.jobMatch.deleteMany({
      where: { organizationId: workspaceId, resumeProfileId: null },
    });
  }

  async addKey(
    workspaceId: string,
    provider: JobSourceKey,
    key: string,
  ): Promise<void> {
    const name = provider === 'apify' ? 'Apify' : 'Adzuna';
    const value = key.trim();
    let valid: boolean;
    try {
      valid = await (provider === 'apify'
        ? isApifyKeyValid(value)
        : isAdzunaKeyValid(value));
    } catch (error) {
      throw new BadRequestException(
        `${name} ${error instanceof SourceProblem ? error.message : 'could not be reached.'}`,
      );
    }
    if (!valid) {
      throw new BadRequestException(
        `${name} didn't accept that key. Check that you copied all of it.`,
      );
    }
    await this.keys.storeCredential(workspaceId, provider, value);
  }

  async removeKey(workspaceId: string, provider: JobSourceKey): Promise<void> {
    await this.keys.deleteCredential(workspaceId, provider);
  }

  /* ── Searching ──────────────────────────────────────────────────────── */

  /** Starts a search in the background. */
  async start(workspaceId: string): Promise<void> {
    const row = await this.claim(workspaceId);
    void this.search(row);
  }

  /** Marks the search as running, so two never run at once. */
  private async claim(workspaceId: string): Promise<JobSearch> {
    const row = await this.find(workspaceId);
    if (!row) {
      throw new BadRequestException(
        'Say where you live and where you can work first.',
      );
    }
    const now = new Date();
    const { count } = await this.prisma.client.jobSearch.updateMany({
      where: {
        id: row.id,
        OR: [
          { runningSince: null },
          { runningSince: { lt: new Date(now.getTime() - STALE_RUN) } },
        ],
      },
      data: { runningSince: now },
    });
    if (count === 0) {
      throw new ConflictException('A search is already running.');
    }
    return row;
  }

  private async searchEveryoneDue(): Promise<void> {
    try {
      const due = await this.prisma.client.jobSearch.findMany({
        where: {
          automatic: true,
          lastRunAt: { lt: new Date(Date.now() - DAY) },
        },
        orderBy: { lastRunAt: 'asc' },
        select: { organizationId: true },
        take: 50,
      });
      // One at a time: they share this server's address with the free sources.
      for (const { organizationId } of due) {
        try {
          await this.search(await this.claim(organizationId));
        } catch (error) {
          if (!(error instanceof ConflictException)) throw error;
        }
      }
    } catch (error) {
      this.logger.error(`Daily job search failed: ${messageOf(error)}`);
    }
  }

  /** Never throws: whatever happens ends up in the report. */
  async search(row: JobSearch): Promise<JobSearchReport | null> {
    const workspaceId = row.organizationId;
    try {
      const report = await this.run(row);
      await this.prisma.client.jobSearch.update({
        where: { id: row.id },
        data: {
          runningSince: null,
          lastRunAt: new Date(),
          lastReport: report as unknown as Prisma.InputJsonValue,
        },
      });
      this.logger.log(
        `Job search for workspace ${workspaceId}: found ${String(report.found)}, added ${String(report.added)}.`,
      );
      return report;
    } catch (error) {
      this.logger.error(
        `Job search for workspace ${workspaceId} failed: ${messageOf(error)}`,
      );
      const failed: JobSearchReport = {
        finishedAt: new Date().toISOString(),
        found: 0,
        added: 0,
        leftOut: [],
        sources: [
          { name: 'Search', found: 0, problem: 'stopped. Please try again.' },
        ],
        apifyCostUsd: 0,
      };
      await this.prisma.client.jobSearch
        .update({
          where: { id: row.id },
          data: {
            runningSince: null,
            lastRunAt: new Date(),
            lastReport: failed as unknown as Prisma.InputJsonValue,
          },
        })
        .catch(() => undefined);
      return null;
    }
  }

  private async run(row: JobSearch): Promise<JobSearchReport> {
    const workspaceId = row.organizationId;
    const wishes = toWishes(row);
    const keys = await this.findKeys(workspaceId);
    const has = { adzuna: keys.adzuna !== null, apify: keys.apify !== null };
    const sources = new SourceLog();

    const uncovered = uncoveredCountries(wishes, has);
    if (uncovered.length > 0) {
      sources.problem(
        'On-site jobs',
        has.adzuna
          ? `in ${uncovered.join(', ')} need an Apify key.`
          : `in ${uncovered.join(', ')} need an Adzuna or Apify key.`,
      );
    }

    const { found, costUsd } = await this.fetchAll(
      planSearches(wishes, has),
      keys,
      row,
      sources,
    );
    const leftOut = new LeftOut();
    const chosen = this.choose(found, wishes, workspaceId, leftOut);
    const added = await this.jobs.addFoundJobs(chosen);
    await this.clearOld(workspaceId);

    return {
      finishedAt: new Date().toISOString(),
      found: found.length,
      added,
      leftOut: leftOut.summary(),
      sources: sources.summary(),
      apifyCostUsd: costUsd,
    };
  }

  private async fetchAll(
    plan: PlannedSearch[],
    keys: Keys,
    row: JobSearch,
    sources: SourceLog,
  ): Promise<{ found: FoundJob[]; costUsd: number }> {
    let allowance = 0;
    let before: number | null = null;
    if (keys.apify && plan.some((search) => search.source === 'apify')) {
      try {
        const usage = await apifyUsage(keys.apify);
        before = usage.spentUsd;
        allowance = searchAllowance(
          usage,
          row.monthlyLimitUsd,
          row.lastRunAt === null,
        );
      } catch (error) {
        sources.problem('Apify', problemOf(error));
      }
    }

    const affordable = plan.filter((search) => {
      if (search.source !== 'apify') return true;
      if (before === null) return false;
      if (search.board.maxCostUsd > allowance) {
        sources.problem(
          'Apify',
          'made fewer searches to stay within your monthly limit.',
        );
        return false;
      }
      allowance -= search.board.maxCostUsd;
      return true;
    });

    const found: FoundJob[] = [];
    const stopped = new Set<string>();
    const queue = [...affordable];
    const work = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const name = nameOf(next);
        if (stopped.has(name)) continue;
        try {
          const jobs = await this.fetchOne(next, keys);
          sources.found(name, jobs.length);
          found.push(...jobs);
        } catch (error) {
          if (!(error instanceof SourceProblem)) {
            this.logger.error(`${name} search failed: ${messageOf(error)}`);
          }
          if (error instanceof SourceProblem && error.fatal) stopped.add(name);
          sources.problem(name, problemOf(error));
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_SEARCHES }, work));

    let costUsd = 0;
    if (before !== null && keys.apify) {
      const after = await apifyUsage(keys.apify).catch(() => null);
      if (after) costUsd = Math.max(0, after.spentUsd - before);
    }
    return { found, costUsd: Math.round(costUsd * 10_000) / 10_000 };
  }

  private fetchOne(search: PlannedSearch, keys: Keys): Promise<FoundJob[]> {
    switch (search.source) {
      case 'himalayas':
        return searchHimalayas(search.query);
      case 'adzuna':
        return searchAdzuna(search.query, keys.adzuna ?? '');
      case 'apify':
        return searchApify(search.board, search.query, keys.apify ?? '');
    }
  }

  /** Every job found is either added or counted with the reason it wasn't. */
  private choose(
    found: FoundJob[],
    wishes: SearchWishes,
    workspaceId: string,
    leftOut: LeftOut,
  ): ToAdd[] {
    const oldest = Date.now() - NEWEST_DAYS * DAY;
    const chosen = new Map<string, ToAdd>();
    for (const job of found) {
      const verdict = judge(job, wishes);
      if (!verdict.suitable) {
        leftOut.add(verdict.reason, job);
        continue;
      }
      if (job.postedAt && job.postedAt.getTime() < oldest) {
        leftOut.add('old', job);
        continue;
      }
      const input = this.toInput(job, workspaceId);
      const twin = chosen.get(input.fingerprint);
      if (twin) {
        leftOut.add('repeat', job);
        // Keep whichever posting says more about the job.
        if (
          (twin.description ?? '').length >= (input.description ?? '').length
        ) {
          continue;
        }
      }
      chosen.set(input.fingerprint, input);
    }
    return [...chosen.values()];
  }

  private toInput(job: FoundJob, workspaceId: string): ToAdd {
    const description = job.description.slice(0, MAX_DESCRIPTION);
    const normalized = this.normalization.normalize({
      externalId: '',
      source: job.source,
      sourceUrl: job.url,
      company: job.company,
      title: job.title,
      location: job.location || 'Not specified',
      description,
      salaryText: job.salaryText,
      isRemote: job.isRemote,
      rawSkills: job.skills.slice(0, MAX_SKILLS),
    });
    const minYears =
      job.minYears ?? yearsAsked(`${job.title}\n${job.description}`);
    const place = job.isRemote
      ? 'remote'
      : `${job.countries.join(' ')} ${(job.location.split(',')[0] ?? '').trim()}`;
    return {
      ...normalized,
      externalId: undefined,
      ownerOrganizationId: workspaceId,
      // The source knows better than words in the description.
      isRemote: job.isRemote,
      remotePolicy: job.isRemote ? 'REMOTE' : job.hybrid ? 'HYBRID' : 'ONSITE',
      countries: job.countries,
      worldwide: job.worldwide,
      employmentType: job.employmentType,
      experienceRequirements:
        minYears === undefined
          ? undefined
          : { minYears, text: `${String(minYears)}+ years` },
      requiredSkills: normalized.requiredSkills?.slice(0, MAX_SKILLS),
      preferredSkills: normalized.preferredSkills?.slice(0, MAX_SKILLS),
      postedAt: job.postedAt,
      // The same job on two boards differs in small ways: "Acme Pvt Ltd".
      fingerprint: this.deduplication.computeOwnedFingerprint(
        {
          company: job.company.replace(COMPANY_ENDINGS, ' '),
          title: job.title.replace(/[([][^)\]]*[)\]]/g, ' '),
          location: place,
        },
        workspaceId,
        'found',
      ),
    };
  }

  /* ── Clearing up ────────────────────────────────────────────────────── */

  /** Jobs a search added that the person never saved, dismissed or tracked. */
  private untouched(workspaceId: string): Prisma.JobWhereInput {
    return {
      ownerOrganizationId: workspaceId,
      source: { notIn: NOT_FOUND_BY_SEARCH },
      workspaceStates: { none: {} },
      applications: { none: {} },
    };
  }

  private async clearOld(workspaceId: string): Promise<void> {
    await this.prisma.client.job.deleteMany({
      where: {
        ...this.untouched(workspaceId),
        createdAt: { lt: new Date(Date.now() - KEEP_DAYS * DAY) },
      },
    });
  }

  /** After the answers change, found jobs that no longer fit them go. */
  private async clearUnsuitable(
    workspaceId: string,
    wishes: SearchWishes,
  ): Promise<void> {
    const rows = await this.jobs.findFoundJobs(this.untouched(workspaceId));
    const unsuitable = rows.filter(
      (job) =>
        !judge(
          {
            title: job.title,
            location: job.location,
            description: job.description ?? '',
            isRemote: job.isRemote,
            countries: job.countries ?? [],
            worldwide: job.worldwide ?? false,
            minYears: job.experienceRequirements?.minYears,
          },
          wishes,
        ).suitable,
    );
    if (unsuitable.length === 0) return;
    await this.prisma.client.job.deleteMany({
      where: {
        ...this.untouched(workspaceId),
        id: { in: unsuitable.map((job) => job.id) },
      },
    });
  }

  /* ── Small things ───────────────────────────────────────────────────── */

  private find(workspaceId: string): Promise<JobSearch | null> {
    return this.prisma.client.jobSearch.findUnique({
      where: { organizationId: workspaceId },
    });
  }

  /** The workspace's own keys, else the ones whoever runs the server set. */
  private async findKeys(workspaceId: string): Promise<Keys> {
    const read = async (provider: JobSourceKey, server?: string) => {
      try {
        return await this.keys.getDecryptedKey(workspaceId, provider);
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
        return tidy(server);
      }
    };
    const { ADZUNA_APP_ID: id, ADZUNA_APP_KEY: secret } = process.env;
    const [apify, adzuna] = await Promise.all([
      read('apify', process.env.APIFY_API_TOKEN),
      read('adzuna', id && secret ? `${id}:${secret}` : undefined),
    ]);
    return { apify, adzuna };
  }
}

const COMPANY_ENDINGS =
  /\b(?:inc|llc|ltd|limited|pvt|private|corp|corporation|llp|gmbh|plc|co|company)\b\.?/gi;

const nameOf = (search: PlannedSearch): string =>
  search.source === 'apify'
    ? search.board.name
    : search.source === 'adzuna'
      ? 'Adzuna'
      : 'Himalayas';

/** Trimmed, or null when there is nothing left. */
const tidy = (text: string | null | undefined): string | null => {
  const trimmed = text?.trim();
  return trimmed === undefined || trimmed === '' ? null : trimmed;
};

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const problemOf = (error: unknown) =>
  error instanceof SourceProblem ? error.message : 'did not answer.';

/** What each source gave, with the first problem it had. */
class SourceLog {
  private readonly lines = new Map<
    string,
    { found: number; problem?: string }
  >();

  found(name: string, count: number): void {
    this.line(name).found += count;
  }

  problem(name: string, text: string): void {
    this.line(name).problem ??= text;
  }

  summary(): JobSearchReport['sources'] {
    return [...this.lines].map(([name, line]) => ({ name, ...line }));
  }

  private line(name: string) {
    const line = this.lines.get(name) ?? { found: 0 };
    this.lines.set(name, line);
    return line;
  }
}

class LeftOut {
  private readonly reasons = new Map<
    LeftOutReason,
    { count: number; examples: string[] }
  >();

  add(reason: LeftOutReason, job: FoundJob): void {
    const entry = this.reasons.get(reason) ?? { count: 0, examples: [] };
    entry.count += 1;
    if (entry.examples.length < EXAMPLES) {
      entry.examples.push(`${job.title}, ${job.company} (${job.location})`);
    }
    this.reasons.set(reason, entry);
  }

  summary(): JobSearchReport['leftOut'] {
    return [...this.reasons]
      .map(([reason, entry]) => ({ reason, ...entry }))
      .sort((a, b) => b.count - a.count);
  }
}
