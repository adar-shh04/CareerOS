/**
 * RawIngestedJob represents un-normalized job data as a source or a person gave it,
 * before it is cleaned, skill-extracted, deduplicated, and stored in the database.
 */
export interface RawIngestedJob {
  externalId: string;
  source: string;
  sourceUrl?: string;
  company: string;
  title: string;
  location: string;
  description: string;
  salaryText?: string;
  postedAtText?: string;
  isRemote?: boolean;
  rawSkills?: string[];
  rawData?: Record<string, unknown>;
}
