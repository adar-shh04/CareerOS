import type {
  JobSearchCountry,
  JobSearchLevel,
  JobSearchRemote,
} from '@repo/types';

import type { PrismaService } from '../database/prisma.service';
import type { JobSearch } from '../generated/prisma/client';
import { isCountryCode } from './places';
import type { SearchWishes } from './suitability';

export function toWishes(row: JobSearch): SearchWishes {
  const countries = (Array.isArray(row.countries) ? row.countries : []).flatMap(
    (value): JobSearchCountry[] => {
      const country = value as { code?: unknown; needsVisa?: unknown } | null;
      return isCountryCode(country?.code)
        ? [{ code: country.code, needsVisa: country.needsVisa === true }]
        : [];
    },
  );
  return {
    homeCountry: row.homeCountry,
    countries,
    cities: row.cities,
    remote: row.remote as JobSearchRemote,
    roles: row.roles,
    level: row.level as JobSearchLevel,
  };
}

/** What this workspace is looking for, or null if it hasn't said yet. */
export async function findWishes(
  prisma: PrismaService,
  workspaceId: string,
): Promise<SearchWishes | null> {
  const row = await prisma.client.jobSearch.findUnique({
    where: { organizationId: workspaceId },
  });
  return row ? toWishes(row) : null;
}
