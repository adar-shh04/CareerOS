import type { Prisma } from '../generated/prisma/client';
import { EMAIL_JOB_SOURCE } from '../jobs/job-source';
import type { SearchWishes } from './suitability';

/** Open jobs the workspace hasn't saved, dismissed or started an application for. */
export function undecidedJobs(
  workspaceId: string,
  now = new Date(),
): Prisma.JobWhereInput {
  return {
    AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
    workspaceStates: {
      none: {
        organizationId: workspaceId,
        OR: [{ isSaved: true }, { isDismissed: true }],
      },
    },
    applications: { none: { organizationId: workspaceId } },
  };
}

type Where = Pick<SearchWishes, 'homeCountry' | 'countries' | 'remote'>;

/**
 * The jobs Job Radar, Insights and Home may count for a workspace.
 *
 * Once someone has said where they can work, everything else is hidden, in the
 * database and whatever its source. Jobs they added, saved or applied to
 * themselves stay: that was their decision.
 */
export function takeableJobs(
  workspaceId: string,
  wishes: Where | null,
): Prisma.JobWhereInput {
  const base: Prisma.JobWhereInput = {
    OR: [{ ownerOrganizationId: null }, { ownerOrganizationId: workspaceId }],
    source: { not: EMAIL_JOB_SOURCE },
  };
  if (!wishes) return base;

  const allowed: Prisma.JobWhereInput[] = [
    { ownerOrganizationId: workspaceId, source: 'manual' },
    {
      workspaceStates: { some: { organizationId: workspaceId, isSaved: true } },
    },
    { applications: { some: { organizationId: workspaceId } } },
  ];
  if (wishes.remote !== 'no') {
    const mayApply = [
      wishes.homeCountry,
      ...wishes.countries.filter((c) => !c.needsVisa).map((c) => c.code),
    ];
    allowed.push({
      isRemote: true,
      OR: [{ worldwide: true }, { countries: { hasSome: mayApply } }],
    });
  }
  if (wishes.remote !== 'only') {
    allowed.push({
      isRemote: false,
      countries: { hasSome: wishes.countries.map((c) => c.code) },
    });
  }
  return { AND: [base, { OR: allowed }] };
}
