import { Injectable } from '@nestjs/common';

import {
  findProfessionSkills,
  professionsOf,
} from '../../job-search/professions';
import type { CreateJobInput } from '../jobs.types';
import { classifySeniorityFromTitle } from '../seniority';
import { canonicalSkillKey, KNOWN_TECH_DICTIONARY } from '../skill-identity';
import type { RawIngestedJob } from './raw-ingested-job';

/** Everyday words that are also technologies ("the rest", "react quickly"). */
const EVERYDAY_WORDS = new Set([
  'go',
  'rest',
  'react',
  'express',
  'node',
  'angular',
  'flask',
  'rust',
  'ruby',
  'rails',
  'swift',
  'triton',
  'electron',
  'git',
  'ts',
  'js',
  'ci',
  'cd',
  'ci/cd',
  'llm',
  'pwa',
  'spring',
]);
const TECH_WORK = ['software', 'data', 'it support'];

const TECH_PATTERNS = Object.entries(KNOWN_TECH_DICTIONARY).map(
  ([key, name]) => ({
    key,
    name,
    pattern: new RegExp(
      `(?:^|\\W)${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\W)`,
      'i',
    ),
  }),
);

/** "Remote areas" and "remote patient monitoring" don't make a job remote. */
const SAYS_REMOTE =
  /\b(?:(?:fully|100%|completely|entirely) remote|remote[- ](?:position|role|job|work|working|first|only|opportunity|friendly|based|team)|work(?:ing)? remotely|work(?:ing)? from (?:home|anywhere)|(?:role|position|job) is (?:fully )?remote)\b/i;
const SAYS_HYBRID =
  /\bhybrid[- ](?:work|working|role|position|model|schedule|setup|arrangement|policy|remote)\b|\b(?:role|position|job) is hybrid\b/i;

@Injectable()
export class JobNormalizationService {
  normalize(raw: RawIngestedJob): CreateJobInput {
    const title = this.normalizeTitle(raw.title);
    const company = this.normalizeCompany(raw.company);
    const location = this.normalizeLocation(raw.location);
    const description = raw.description.trim();

    const { isRemote, remotePolicy } = this.determineRemotePolicy(
      raw.isRemote,
      raw.location,
      description,
    );

    const { requiredSkills, preferredSkills } = this.extractSkills(
      title,
      description,
      raw.rawSkills,
    );

    const { salaryMin, salaryMax, salaryCurrency, salaryRange } =
      this.parseSalary(raw.salaryText, description);

    // Title-only, whole-word classification; undefined when the title has no
    // seniority signal (never defaulted).
    const seniority = classifySeniorityFromTitle(title);
    const experienceRequirements =
      this.extractExperienceRequirements(description);

    const postedAt = this.parsePostedDate(raw.postedAtText);

    return {
      externalId: raw.externalId,
      source: raw.source,
      sourceUrl: raw.sourceUrl,
      company,
      title,
      location,
      isRemote,
      remotePolicy,
      normalized: true,
      seniority,
      experienceRequirements,
      salaryMin,
      salaryMax,
      salaryCurrency,
      salaryRange,
      description,
      requiredSkills,
      preferredSkills,
      postedAt,
    };
  }

  private extractExperienceRequirements(
    description: string,
  ): { minYears?: number; maxYears?: number; text?: string } | undefined {
    if (!description) return undefined;

    const matchRange =
      /(\d+)\s*(?:-|to)\s*(\d+)\s*(?:\+)?\s*(?:years?|yrs?)/i.exec(description);
    if (matchRange?.[1] && matchRange[2]) {
      const minYears = parseInt(matchRange[1], 10);
      const maxYears = parseInt(matchRange[2], 10);
      return {
        minYears,
        maxYears,
        text: `${String(minYears)}-${String(maxYears)} years`,
      };
    }

    const matchPlus =
      /(\d+)\s*\+\s*(?:years?|yrs?)/i.exec(description) ??
      /(?:at least|minimum of|minimum)\s*(\d+)\s*(?:years?|yrs?)/i.exec(
        description,
      ) ??
      /(\d+)\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i.exec(description);

    if (matchPlus?.[1]) {
      const minYears = parseInt(matchPlus[1], 10);
      return {
        minYears,
        text: `${String(minYears)}+ years`,
      };
    }

    return undefined;
  }

  private normalizeTitle(title: string): string {
    return title.trim().replace(/\s+/g, ' ');
  }

  private normalizeCompany(company: string): string {
    return company.trim().replace(/\s+/g, ' ');
  }

  private normalizeLocation(loc: string): string {
    return loc.trim().replace(/\s+/g, ' ');
  }

  private determineRemotePolicy(
    explicitRemote?: boolean,
    locationStr?: string,
    descriptionStr?: string,
  ): { isRemote: boolean; remotePolicy: 'REMOTE' | 'HYBRID' | 'ONSITE' } {
    const place = locationStr ?? '';
    const description = descriptionStr ?? '';

    if (/\bhybrid\b/i.test(place) || SAYS_HYBRID.test(description)) {
      return { isRemote: false, remotePolicy: 'HYBRID' };
    }
    if (
      explicitRemote ||
      /\bremote\b|work from home/i.test(place) ||
      SAYS_REMOTE.test(description)
    ) {
      return { isRemote: true, remotePolicy: 'REMOTE' };
    }

    return { isRemote: false, remotePolicy: 'ONSITE' };
  }

  private extractSkills(
    title: string,
    description: string,
    rawSkills?: string[],
  ): { requiredSkills: string[]; preferredSkills: string[] } {
    const foundSkills = new Set<string>();

    // 1. Add any raw skills provided by source adapter if in dictionary
    if (rawSkills && Array.isArray(rawSkills)) {
      for (const skill of rawSkills) {
        const normKey = skill.toLowerCase().trim();
        if (KNOWN_TECH_DICTIONARY[normKey]) {
          foundSkills.add(KNOWN_TECH_DICTIONARY[normKey]);
        } else if (skill.length >= 2 && skill.length <= 30) {
          foundSkills.add(skill.trim());
        }
      }
    }

    // 2. Scan the description: technologies, then the skills of other kinds of
    // work. Technologies that are everyday words only count in tech jobs.
    const descLower = description.toLowerCase();
    const mentioned = TECH_PATTERNS.filter(({ pattern }) =>
      pattern.test(description),
    );
    const isTechWork =
      professionsOf(title).some((kind) => TECH_WORK.includes(kind)) ||
      new Set(
        mentioned.filter((t) => !EVERYDAY_WORDS.has(t.key)).map((t) => t.name),
      ).size >= 2;
    for (const { key, name } of mentioned) {
      if (isTechWork || !EVERYDAY_WORDS.has(key)) foundSkills.add(name);
    }
    for (const skill of findProfessionSkills(description)) {
      foundSkills.add(skill);
    }

    const seen = new Set<string>();
    const allSkills = Array.from(foundSkills).filter((skill) => {
      const key = canonicalSkillKey(skill);
      return seen.has(key) ? false : (seen.add(key), true);
    });

    // Split required vs preferred if description contains a "preferred/bonus" section
    const preferredIndex = Math.max(
      descLower.indexOf('preferred'),
      descLower.indexOf('nice to have'),
      descLower.indexOf('bonus'),
    );

    if (preferredIndex > -1) {
      const requiredSkills: string[] = [];
      const preferredSkills: string[] = [];
      const descBefore = descLower.substring(0, preferredIndex);

      for (const skill of allSkills) {
        const normKey = skill.toLowerCase();
        if (descBefore.includes(normKey)) {
          requiredSkills.push(skill);
        } else {
          preferredSkills.push(skill);
        }
      }
      return {
        requiredSkills: requiredSkills.length > 0 ? requiredSkills : allSkills,
        preferredSkills,
      };
    }

    return {
      requiredSkills: allSkills,
      preferredSkills: [],
    };
  }

  private parseSalary(
    salaryText?: string,
    description?: string,
  ): {
    salaryMin?: number;
    salaryMax?: number;
    salaryCurrency?: string;
    salaryRange?: string;
  } {
    const targetText = salaryText ?? description ?? '';
    if (!targetText) return {};

    const match = /\$([0-9,]{2,7})\s*(?:-|to)\s*\$([0-9,]{2,7})/i.exec(
      targetText,
    );
    if (match?.[1] && match[2]) {
      const min = parseInt(match[1].replace(/,/g, ''), 10);
      const max = parseInt(match[2].replace(/,/g, ''), 10);
      if (!isNaN(min) && !isNaN(max)) {
        return {
          salaryMin: min,
          salaryMax: max,
          salaryCurrency: 'USD',
          salaryRange: `$${min.toLocaleString('en-US')} - $${max.toLocaleString('en-US')}`,
        };
      }
    }

    if (salaryText?.trim()) {
      return { salaryRange: salaryText.trim() };
    }

    return {};
  }

  private parsePostedDate(postedText?: string): Date | undefined {
    if (!postedText) return new Date();

    const lower = postedText.toLowerCase().trim();
    if (lower.includes('just') || lower.includes('today')) {
      return new Date();
    }

    const daysMatch = /([0-9]+)\s*day/.exec(lower);
    if (daysMatch?.[1]) {
      const days = parseInt(daysMatch[1], 10);
      const d = new Date();
      d.setDate(d.getDate() - days);
      return d;
    }

    const hoursMatch = /([0-9]+)\s*hour/.exec(lower);
    if (hoursMatch?.[1]) {
      const hours = parseInt(hoursMatch[1], 10);
      const d = new Date();
      d.setHours(d.getHours() - hours);
      return d;
    }

    const parsed = Date.parse(postedText);
    if (!isNaN(parsed)) {
      return new Date(parsed);
    }

    return new Date();
  }
}
