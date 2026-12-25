import {
  COUNTRY_CODES,
  type JobSearchCountry,
  type JobSearchLevel,
  type JobSearchRemote,
  type JobSearchSetup,
  type LeftOutReason,
} from "@repo/types";

/** The answers while they are being filled in. */
export interface JobSearchDraft {
  homeCountry: string;
  homeCity: string;
  countries: JobSearchCountry[];
  cities: string;
  /** Empty until chosen: nobody is assumed to want remote work, or not to. */
  remote: JobSearchRemote | "";
  roles: string;
  level: JobSearchLevel;
}

export const EMPTY_DRAFT: JobSearchDraft = {
  homeCountry: "",
  homeCity: "",
  countries: [],
  cities: "",
  remote: "",
  roles: "",
  level: "entry",
};

const names = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string): string => names.of(code) ?? code;
export const COUNTRIES = COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort(
  (a, b) => a.name.localeCompare(b.name),
);

export const splitList = (text: string): string[] =>
  text
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);

export const toDraft = (setup: JobSearchSetup): JobSearchDraft => ({
  homeCountry: setup.homeCountry,
  homeCity: setup.homeCity ?? "",
  countries: setup.countries,
  cities: setup.cities.join(", "),
  remote: setup.remote,
  roles: setup.roles.join(", "),
  level: setup.level,
});

export const toSetup = (draft: JobSearchDraft) => ({
  homeCountry: draft.homeCountry,
  homeCity: draft.homeCity.trim() || null,
  countries: draft.countries,
  cities: splitList(draft.cities),
  remote: draft.remote,
  roles: splitList(draft.roles),
  level: draft.level,
});

/**
 * Choosing where you live also looks for work there, unless you had already
 * picked countries yourself.
 */
export function withHomeCountry(draft: JobSearchDraft, code: string): JobSearchDraft {
  const onlyOldHome = draft.countries.every((country) => country.code === draft.homeCountry);
  const countries =
    code && onlyOldHome
      ? [{ code, needsVisa: false }]
      : draft.countries.map((country) =>
          country.code === code ? { ...country, needsVisa: false } : country,
        );
  return { ...draft, homeCountry: code, countries };
}

/** What still has to be answered about where someone can work, or null. */
export function missingPlace(draft: JobSearchDraft): string | null {
  if (!draft.homeCountry) return "Choose the country you live in.";
  if (draft.countries.length === 0) return "Choose at least one country to look for work in.";
  if (!draft.remote) return "Say whether you want remote work.";
  return null;
}

export const missingAnswer = (draft: JobSearchDraft): string | null =>
  splitList(draft.roles).length === 0 ? "Add at least one job title." : missingPlace(draft);

/** Finishes "12 …" */
export const LEFT_OUT: Record<LeftOutReason, string> = {
  other_country: "in a country you didn't choose",
  remote_other_country: "remote, but not open to people where you live",
  location_unclear: "didn't say where they are",
  no_visa: "don't sponsor the visa you'd need",
  other_city: "in a city you didn't choose",
  not_remote: "not remote",
  remote_not_wanted: "remote",
  different_work: "a different kind of work",
  level: "for a different level of experience",
  old: "more than a month old",
  repeat: "listed more than once",
};

const SOURCES: Record<string, string> = {
  himalayas: "Himalayas",
  adzuna: "Adzuna",
  indeed: "Indeed",
  linkedin: "LinkedIn",
  naukri: "Naukri",
};
/** Where a search found the job; null for jobs added another way. */
export const foundOn = (source: string): string | null => SOURCES[source] ?? null;
