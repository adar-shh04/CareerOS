import { randomUUID } from 'node:crypto';

import type { ImportedResume, MasterCareerProfileInput } from '@repo/types';

import { toYearMonth } from '../resume-profile/resume-dates';

const MOST_ITEMS = 60;
const MOST_BULLETS = 40;

const text = (value: unknown, most = 200): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const tidy = value.replace(/\s+/g, ' ').trim().slice(0, most);
  return tidy === '' ? undefined : tidy;
};
const date = (value: unknown) => toYearMonth(text(value, 40));
const link = (value: unknown) => {
  const url = text(value, 500);
  return url && /^(?:https?:\/\/|mailto:|tel:)/i.test(url) ? url : undefined;
};
const bullets = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.slice(0, MOST_BULLETS).flatMap((bullet) => text(bullet, 1000) ?? [])
    : [];

type Item = Record<string, unknown>;

/** Every item keeps only the fields named, and only if `needs` has something. */
function items<T>(value: unknown, read: (item: Item) => T | null): T[] {
  return Array.isArray(value)
    ? value.slice(0, MOST_ITEMS).flatMap((item: unknown) => {
        if (typeof item !== 'object' || item === null) return [];
        const made = read(item as Item);
        return made === null ? [] : [made];
      })
    : [];
}

const mark = { source: 'resume-import' as const };

/**
 * An imported resume as sent back by the browser after someone checked it.
 * Nothing in it is trusted: unknown fields go, and long ones are cut.
 */
export function cleanImport(sent: ImportedResume | undefined): Omit<
  MasterCareerProfileInput,
  'identity' | 'skills'
> & {
  email?: string;
  headline?: string;
  summary?: string;
} {
  const from = (sent ?? {}) as Partial<ImportedResume>;
  const identity = (from.identity ?? {}) as Partial<ImportedResume['identity']>;
  return {
    email: text(identity.email, 254),
    headline: text(identity.headline),
    summary: text(from.summary, 1200),
    experiences: items(from.experiences, (item) => {
      const title = text(item.title);
      const company = text(item.company);
      if (!title && !company) return null;
      const current = item.current === true;
      return {
        ...mark,
        id: randomUUID(),
        title: title ?? '',
        company: company ?? '',
        location: text(item.location),
        startDate: date(item.startDate),
        endDate: current ? undefined : date(item.endDate),
        current,
        bullets: bullets(item.bullets),
      };
    }),
    education: items(from.education, (item) => {
      const institution = text(item.institution);
      const degree = text(item.degree);
      if (!institution && !degree) return null;
      return {
        ...mark,
        id: randomUUID(),
        institution: institution ?? '',
        degree,
        fieldOfStudy: text(item.fieldOfStudy),
        startDate: date(item.startDate),
        endDate: date(item.endDate),
      };
    }),
    projects: items(from.projects, (item) => {
      const name = text(item.name);
      if (!name) return null;
      return {
        ...mark,
        id: randomUUID(),
        name,
        description: text(item.description, 1000),
        url: link(item.url),
        bullets: bullets(item.bullets),
      };
    }),
    certifications: items(from.certifications, (item) => {
      const name = text(item.name);
      if (!name) return null;
      return {
        ...mark,
        id: randomUUID(),
        name,
        issuer: text(item.issuer),
        issueDate: date(item.issueDate),
      };
    }),
    achievements: items(from.achievements, (item) => {
      const title = text(item.title, 500);
      return title ? { ...mark, id: randomUUID(), title } : null;
    }),
    publications: items(from.publications, (item) => {
      const title = text(item.title, 500);
      return title ? { ...mark, id: randomUUID(), title } : null;
    }),
    links: items(from.links, (item) => {
      const url = link(item.url);
      return url
        ? { ...mark, id: randomUUID(), url, label: text(item.label) ?? url }
        : null;
    }),
  };
}
