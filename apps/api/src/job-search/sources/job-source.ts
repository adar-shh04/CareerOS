import type { JobFacts } from '../suitability';

/** One posting as a source gave it, with its place already worked out. */
export interface FoundJob extends JobFacts {
  /** "himalayas", "indeed", … Shown as where the job was found. */
  source: string;
  url: string;
  company: string;
  hybrid: boolean;
  employmentType?: string;
  salaryText?: string;
  postedAt?: Date;
  skills: string[];
}

/** One request to one source. */
export interface SourceQuery {
  role: string;
  /** Where to look; for remote sources, who must be allowed to apply. */
  country: string;
  city?: string;
}

/** A failure with a message that can be shown to the person. */
export class SourceProblem extends Error {
  constructor(
    message: string,
    /** Nothing more can come from this source in this search. */
    readonly fatal = false,
  ) {
    super(message);
  }
}

/** A posting older than this is usually filled. */
export const NEWEST_DAYS = 30;

const TIMEOUT = 30_000;

export async function fetchJson(
  url: string,
  init: RequestInit = {},
  timeout = TIMEOUT,
): Promise<{ status: number; body: unknown }> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    // Never the original message: it can contain the address with a key in it.
    throw new SourceProblem('could not be reached.');
  }
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

/* ── Reading data whose shape we don't control ─────────────────────────── */

export type Loose = Record<string, unknown>;

export const asObject = (value: unknown): Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Loose)
    : {};
export const asList = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];
export const asText = (value: unknown): string =>
  typeof value === 'string'
    ? value.trim()
    : typeof value === 'number'
      ? String(value)
      : '';
export const asNumber = (value: unknown): number | undefined => {
  const number = typeof value === 'string' ? Number(value || NaN) : value;
  return typeof number === 'number' && Number.isFinite(number)
    ? number
    : undefined;
};
export const asDate = (value: unknown): Date | undefined => {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};
export const asLink = (value: unknown): string => {
  const text = asText(value);
  return /^https?:\/\//i.test(text) ? text : '';
};

/** "₹3,00,000 – ₹5,00,000 a year" */
export function salaryRange(
  min: number | undefined,
  max: number | undefined,
  currency: string,
  per: string,
): string | undefined {
  if (!min && !max) return undefined;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const money = (amount: number) => {
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(amount);
    } catch {
      return amount.toLocaleString(locale);
    }
  };
  const range =
    min && max && min !== max
      ? `${money(min)} – ${money(max)}`
      : money(max ?? min ?? 0);
  return per ? `${range} ${per}` : range;
}
