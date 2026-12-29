import type { ExperienceEntry, ImportedResume, JobSearchLevel } from "@repo/types";

import { COUNTRIES } from "./job-search";

/** "Staff Nurse | ICU, 5 years": only the job title can be searched for. */
export const roleFrom = (headline: string | undefined): string =>
  (headline?.split(/[|·•–—,/]/)[0] ?? "").trim().slice(0, 80);

/** "Pune, India" as a town and a country to choose; unknown parts are left out. */
export function placeFrom(location: string | undefined): { country: string; city: string } {
  const parts = (location ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  const last = parts.at(-1)?.toLowerCase();
  const country = COUNTRIES.find(({ name }) => name.toLowerCase() === last);
  return {
    country: country?.code ?? "",
    city: (country ? parts.slice(0, -1) : parts)[0] ?? "",
  };
}

/** A first guess at someone's level from the years on their resume. */
export function levelFrom(jobs: ExperienceEntry[] | undefined, now = new Date()): JobSearchLevel {
  const month = (date: string | undefined): number | null => {
    const [, year, month] = /^(\d{4})(?:-(\d{2}))?/.exec(date ?? "") ?? [];
    return year ? Number(year) * 12 + Number(month ?? 1) : null;
  };
  const today = now.getFullYear() * 12 + now.getMonth() + 1;
  const months = (jobs ?? []).reduce((total, job) => {
    const start = month(job.startDate);
    const end = job.current ? today : month(job.endDate);
    return start !== null && end !== null && end > start ? total + end - start : total;
  }, 0);
  const years = months / 12;
  if (years < 3) return "entry";
  if (years < 6) return "mid";
  return years < 10 ? "senior" : "lead";
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** "2021-06" as "Jun 2021", for reading and editing. The server reads both. */
export function showDate(date: string | undefined): string {
  const [, year, month] = /^(\d{4})-(\d{2})$/.exec(date ?? "") ?? [];
  const name = MONTHS[Number(month) - 1];
  return year && name ? `${name} ${year}` : (date ?? "");
}

const count = (items: unknown[] | undefined, one: string, many: string): string | null =>
  items?.length ? `${String(items.length)} ${items.length === 1 ? one : many}` : null;

/** "2 certificates, 1 award", for what is kept but not shown in full. */
export const alsoKept = (resume: ImportedResume): string =>
  [
    count(resume.certifications, "certificate", "certificates"),
    count(resume.achievements, "award", "awards"),
    count(resume.publications, "publication", "publications"),
    count(resume.links, "contact detail or link", "contact details and links"),
    resume.summary ? "your summary" : null,
  ]
    .filter(Boolean)
    .join(", ");
