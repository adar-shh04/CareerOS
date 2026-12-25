import { countryName } from './places';
import { ADZUNA_COUNTRIES } from './sources/adzuna';
import {
  APIFY_BOARDS,
  type ApifyBoard,
  type ApifyUsage,
} from './sources/apify';
import type { SourceQuery } from './sources/job-source';
import type { SearchWishes } from './suitability';

export type PlannedSearch = { query: SourceQuery } & (
  | { source: 'himalayas' | 'adzuna' }
  | { source: 'apify'; board: ApifyBoard }
);

/** Enough for one search a day without hammering a free service. */
const MOST_FREE_SEARCHES = 12;
const MOST_APIFY_SEARCHES = 15;

/**
 * Turns what someone wants into the list of searches to make. This is the
 * whole of what differs between people: the sources themselves are the same
 * tested code for everyone.
 *
 * Only countries the person can work in are ever searched.
 */
export function planSearches(
  wishes: SearchWishes,
  keys: { adzuna: boolean; apify: boolean },
): PlannedSearch[] {
  const plan: PlannedSearch[] = [];
  // Several roles or cities take turns, so a cut-off never drops one entirely.
  const onSite = wishes.countries.flatMap(({ code }) =>
    (code === wishes.homeCountry && wishes.cities.length > 0
      ? wishes.cities
      : [undefined]
    ).map((city) => ({ country: code, city })),
  );

  if (wishes.remote !== 'no') {
    for (const role of wishes.roles) {
      plan.push({
        source: 'himalayas',
        query: { role, country: wishes.homeCountry },
      });
    }
  }
  if (wishes.remote === 'only') return plan;

  const searches = onSite.flatMap((place) =>
    wishes.roles.map((role): SourceQuery => ({ role, ...place })),
  );
  if (keys.adzuna) {
    plan.push(
      ...searches
        .filter(({ country }) => ADZUNA_COUNTRIES.includes(country))
        .slice(0, MOST_FREE_SEARCHES)
        .map((query): PlannedSearch => ({ source: 'adzuna', query })),
    );
  }
  if (keys.apify) {
    // Every board for the first search, then every board for the next.
    plan.push(
      ...searches
        .flatMap((query) =>
          APIFY_BOARDS.filter((board) => board.covers(query.country)).map(
            (board): PlannedSearch => ({ source: 'apify', board, query }),
          ),
        )
        .slice(0, MOST_APIFY_SEARCHES),
    );
  }
  return plan;
}

/**
 * What one search may cost: an even share of what is left this month, so the
 * limit lasts. The first search may use more, to give the radar a start.
 */
export function searchAllowance(
  usage: ApifyUsage,
  monthlyLimitUsd: number,
  first: boolean,
): number {
  const left = Math.max(0, monthlyLimitUsd - usage.spentUsd);
  return Math.min(left, first ? monthlyLimitUsd / 4 : left / usage.daysLeft);
}

/** Countries that will get no on-site jobs with the keys there are. */
export function uncoveredCountries(
  wishes: SearchWishes,
  keys: { adzuna: boolean; apify: boolean },
): string[] {
  if (wishes.remote === 'only' || keys.apify) return [];
  return wishes.countries
    .filter(({ code }) => !(keys.adzuna && ADZUNA_COUNTRIES.includes(code)))
    .map(({ code }) => countryName(code));
}
