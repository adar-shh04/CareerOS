import { randomUUID } from 'node:crypto';

import type { MasterCareerProfileInput } from '../career-profile/career-profile.types';
import { readPlaces } from '../job-search/places';
import { findDate, findDates, type FoundDates } from './resume-dates';

/** A resume as read, with its opening paragraph, which the profile has no place for. */
export type ReadResume = MasterCareerProfileInput & { summary?: string };

type Section =
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'certifications'
  | 'achievements'
  | 'publications'
  | 'summary'
  | 'other';

/* ── Headings ─────────────────────────────────────────────────────────── */

const HEADINGS: [Section, string][] = [
  ['projects', 'project projects'],
  ['publications', 'publications publication papers'],
  [
    'experience',
    'experience experiences employment internship internships appointments positions placements rotations',
  ],
  ['education', 'education qualification qualifications academics schooling'],
  [
    'certifications',
    'certification certifications certificate certificates licence licences license licenses licensure registration registrations admission admissions credentials accreditations memberships membership courses trainings',
  ],
  [
    'skills',
    'skill skills competencies competences expertise proficiencies technologies tools strengths languages language',
  ],
  [
    'achievements',
    'achievement achievements awards award honours honors accomplishments scholarships recognition',
  ],
  ['summary', 'summary profile objective about overview'],
  [
    'other',
    'references reference interests hobbies declaration contact details activities',
  ],
];
const BESIDE_HEADINGS = new Set(
  'professional work relevant clinical teaching legal industry career research key core technical soft hard area areas of and in the my me academic educational selected notable personal additional other recent current bar statement history background training development volunteer volunteering voluntary field practical continuing licensing special computer it information extra curricular extracurricular major main executive brief medical nursing courtroom board council'.split(
    ' ',
  ),
);

/** Every word must belong in a heading, so "Skills Trainer" is not one. */
function readHeading(line: string): Section | null {
  const text = line.replace(/^#+\s*/, '').replace(/[:\s_*=-]+$/, '');
  if (text.length > 48 || /[\d@.;]/.test(text)) return null;
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0 || words.length > 6) return null;
  if (
    /^(?:work|employment|career|professional) (?:history|background)$/.test(
      words.join(' '),
    )
  ) {
    return 'experience';
  }
  if (/^(?:professional )?training$/.test(words.join(' ')))
    return 'certifications';
  const known = HEADINGS.find(([, names]) => {
    const list = names.split(' ');
    return words.some((word) => list.includes(word));
  });
  if (!known) return null;
  const all = new Set(HEADINGS.flatMap(([, names]) => names.split(' ')));
  if (!words.every((word) => all.has(word) || BESIDE_HEADINGS.has(word))) {
    return null;
  }
  // Mid-sentence words are lower case; headings are not.
  return /^[\p{Lu}#]/u.test(line.trim()) ? known[0] : null;
}

/* ── Words that tell a job from an employer ───────────────────────────── */

const JOB =
  /\b(?:nurse|midwife|matron|doctor|physician|surgeon|dentist|pharmacist|therapist|physiotherapist|paramedic|carer|caregiver|radiographer|registrar|houseman|resident|fellow|teacher|tutor|lecturer|professor|instructor|trainer|headteacher|headmaster|warden|librarian|lawyer|attorney|advocate|solicitor|barrister|counsel|paralegal|clerk|judge|associate|intern|trainee|apprentice|assistant|officer|executive|director|manager|lead|leader|head|chief|ceo|cto|cfo|coo|vp|president|principal|founder|co-founder|owner|partner|consultant|adviser|advisor|specialist|coordinator|co-ordinator|administrator|supervisor|foreman|inspector|analyst|accountant|auditor|bookkeeper|cashier|teller|banker|trader|underwriter|actuary|economist|engineer|developer|programmer|architect|designer|tester|technician|technologist|scientist|researcher|chemist|biologist|surveyor|planner|buyer|electrician|plumber|carpenter|welder|mechanic|fitter|machinist|operator|driver|pilot|courier|chef|cook|baker|waiter|waitress|barista|bartender|housekeeper|receptionist|secretary|typist|agent|representative|salesperson|salesman|saleswoman|merchandiser|recruiter|marketer|strategist|writer|copywriter|editor|journalist|reporter|producer|photographer|translator|interpreter|artist|musician|guard|soldier|constable|firefighter|volunteer|member|ambassador|facilitator|counsellor|counselor|social worker|worker|staff|labourer|farmer|gardener|cleaner|hr|sde|swe)\b/i;
const EMPLOYER =
  /\b(?:hospitals?|clinics?|healthcare|nursing home|pharmacy|schools?|colleges?|university|institute|academy|vidyalaya|llp|llc|ltd|limited|inc|pvt|plc|gmbh|corp|corporation|company|co|bank|group|partners|associates|chambers|law firm|court|ministry|department|council|commission|authority|municipality|police|army|navy|foundation|trust|ngo|charity|society|association|solutions|technologies|systems|services|industries|enterprises|consulting|consultancy|consultants|labs?|laboratories|studios?|agency|media|hotels?|resorts?|restaurant|cafe|stores?|supermarket|mall|airlines?|logistics|motors|constructions?|builders|centre|center|government|govt)\b/i;
const SCHOOL =
  /\b(?:university|college|institute|school|academy|polytechnic|vidyalaya|vishwavidyalaya|faculty|conservatoire|iit|nit|iim|aiims|afmc|iisc|bits)\b/i;
const DEGREE =
  /(?:\b(?:bachelors?|masters?|doctorate|doctor of|diploma|degree|associate of|associate degree|phd|ph\.\s?d|mbbs|mbchb|bds|mds|llb|llm|ll\.\s?b|ll\.\s?m|mba|bba|bca|mca|gnm|anm|pgce|pgdm|pgdca|cbse|icse|hsc|ssc|sslc|a[- ]levels?|gcses?|ged|matriculation|intermediate|high school diploma|higher secondary|secondary|class (?:x|xii|10|12)|10th|12th|foundation programme|postgraduate|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|b\.?\s?tech|m\.?\s?tech|b\.?\s?ed|m\.?\s?ed|b\.?\s?pharm|m\.?\s?pharm|pharm\.?\s?d|b\.?\s?arch|m\.?\s?phil)\b|\b(?:BA|MA|BS|MS|BE|ME|MD|JD|B\.A|M\.A|B\.S|M\.S|B\.E|M\.E|M\.D|J\.D)\b)/i;
/** Two capital letters are a degree; "me" and "be" in a sentence are not. */
const isDegree = (text: string) => {
  const match = DEGREE.exec(text);
  return match !== null && (match[0].length > 3 || /[A-Z]/.test(match[0]));
};

/* ── Reading ──────────────────────────────────────────────────────────── */

const BULLET = /^(?:[•●▪■◦‣⁃∙·*–—-]|o(?=\s{1,3}\p{Lu})|\d{1,2}[.)])\s*/u;
const BREAKS = /\s*(?:\||•|·|\t|\s[–—-]+\s|\s{3,})\s*/;
const EMAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?:\+|\b)\d[\d\s().-]{7,17}\d\b/;
const LINK =
  /\b(?:https?:\/\/|www\.)[^\s|,;]+|\b(?:linkedin\.com|github\.com|behance\.net|medium\.com|orcid\.org)\/[^\s|,;]+/gi;

const id = () => randomUUID();
const tidy = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:|–—-]+|[\s,;:|–—-]+$/g, '')
    .trim();
const partsOf = (line: string) => line.split(BREAKS).map(tidy).filter(Boolean);

/**
 * Reads a resume written for any profession with plain rules. Whatever it
 * isn't sure about is left out or shown for checking, never made up.
 */
export function readResumeText(text: string): ReadResume {
  const lines = text
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .split('\n')
    .map((line) => line.replace(/\*\*|__/g, '').trimEnd())
    .filter((line) => !/^\s*-- \d+ of \d+ --\s*$/.test(line))
    .filter((line) => !/^\s*page \d+(?: of \d+)?\s*$/i.test(line));

  const top: string[] = [];
  const sections = new Map<Section, string[]>();
  let current: string[] = top;
  let name: Section | null = null;
  const open = (section: Section): string[] => {
    const known = sections.get(section);
    if (known) {
      known.push('');
      return known;
    }
    const made: string[] = [];
    sections.set(section, made);
    return made;
  };

  for (const raw of lines) {
    const line = raw.trim();
    const heading = top.some(Boolean) || line !== '' ? readHeading(line) : null;
    if (heading) {
      name = heading;
      current = open(heading);
      continue;
    }
    // "Skills: triage, IV therapy" is a heading and its content in one.
    const inline = /^([\p{L}\s&/]{4,40}):\s*(\S.*)$/u.exec(line);
    const inlineSection = inline ? readHeading(inline[1]) : null;
    if (inline && inlineSection) {
      if (name === 'experience' || name === 'projects') {
        // Belongs to the job it is written under, but the skills still count.
        if (inlineSection === 'skills') open('skills').push(inline[2]);
        continue;
      }
      if (name !== 'skills' || inlineSection !== 'skills') {
        name = inlineSection;
        current = open(inlineSection);
      }
      current.push(inline[2]);
      continue;
    }
    current.push(line);
  }

  const get = (section: Section) => sections.get(section) ?? [];
  const experiences = readJobs(get('experience'));
  const identity = readTop(top, get('other'));
  const summary = tidy(
    get('summary')
      .map((line) => line.replace(BULLET, ''))
      .join(' '),
  );

  return {
    identity: {
      fullName: identity.fullName,
      headline: identity.headline ?? experiences[0]?.title,
      email: identity.email,
      location: identity.location,
    },
    ...(summary ? { summary: summary.slice(0, 1200) } : {}),
    experiences,
    education: readEducation(get('education')),
    projects: readProjects(get('projects')),
    skills: readSkills(get('skills')).map((skill) => ({
      id: id(),
      name: skill,
    })),
    certifications: readCertifications(get('certifications')),
    achievements: readList(get('achievements')).map((title) => ({
      id: id(),
      title,
    })),
    publications: readList(get('publications')).map((title) => ({
      id: id(),
      title,
    })),
    links: identity.links,
  };
}

function readTop(top: string[], contact: string[]) {
  const lines = top.map((line) => line.replace(/^#+\s*/, '').trim());
  const all = [...lines, ...contact].join('\n');
  const email = EMAIL.exec(all)?.[0];
  const links = [...all.replace(EMAIL, ' ').matchAll(LINK)].map(([found]) => {
    const url = found.replace(/[).]+$/, '');
    return {
      id: id(),
      label: /linkedin/i.test(url)
        ? 'LinkedIn'
        : /github/i.test(url)
          ? 'GitHub'
          : url.replace(/^(?:https?:\/\/)?(?:www\.)?/, ''),
      url: /^https?:/i.test(url) ? url : `https://${url}`,
    };
  });
  const phone = PHONE.exec(
    all.replace(LINK, ' ').replace(new RegExp(EMAIL, 'g'), ' '),
  )?.[0].trim();
  if (phone && phone.replace(/\D/g, '').length >= 8 && !findDates(phone)) {
    links.unshift({
      id: id(),
      label: phone,
      url: `tel:${phone.replace(/[^\d+]/g, '')}`,
    });
  }

  const plain = lines
    .flatMap((line) => {
      const cleaned = line
        .replace(new RegExp(EMAIL, 'g'), ' | ')
        .replace(LINK, ' | ')
        .replace(phone ?? '\u0000', ' | ')
        .replace(
          /\b(?:e-?mail|phone|mobile|tel|address|location|linkedin|github|portfolio|website)\b\s*:?/gi,
          ' | ',
        );
      return [partsOf(cleaned)];
    })
    .filter((parts) => parts.length > 0)
    .filter(
      (parts) => !/^(?:resume|résumé|curriculum vitae|cv)$/i.test(parts[0]),
    );

  const isPlace = (part: string) =>
    part.length < 60 &&
    !JOB.test(part) &&
    (readPlaces(part).countries.length > 0 ||
      /^[\p{Lu}][\p{L}\s.]+,\s*[\p{Lu}][\p{L}\s.]+$/u.test(part));
  const nameRow = plain.findIndex(([first]) => looksLikeName(first));
  const fullName = nameRow >= 0 ? niceName(plain[nameRow][0]) : '';
  const others = plain.flatMap((parts, row) =>
    row === nameRow ? [parts.slice(1)] : [parts],
  );
  const place = others.flat().find(isPlace);
  // A town and country are enough; a street address is nobody's business.
  const location = place
    ?.split(/,\s*/)
    .filter((part, index, all) => !/\d/.test(part) && index >= all.length - 3)
    .join(', ');
  const headline = others
    .slice(0, 4)
    .map((parts) => parts.filter((part) => part !== place).join(' | '))
    .find(
      (line) =>
        line.length > 2 &&
        line.length <= 90 &&
        !/\d{4}/.test(line) &&
        !/[.!?]$/.test(line) &&
        (JOB.test(line) || line.split(/\s+/).length <= 6),
    );
  return { fullName, headline, email, location, links };
}

function looksLikeName(text: string): boolean {
  const words = text.replace(/,.*$/, '').split(/\s+/);
  return (
    words.length <= 6 &&
    text.length <= 60 &&
    !/[\d@:/]/.test(text) &&
    /^[\p{Lu}\p{Lo}]/u.test(text) &&
    !(words.length > 1 && JOB.test(text))
  );
}

function niceName(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_all, before: string, letter: string) =>
      before.concat(letter.toUpperCase()),
    );
}

/* ── Jobs ─────────────────────────────────────────────────────────────── */

interface Block {
  head: string[];
  bullets: string[];
  dates?: FoundDates;
}

/** Splits a section into entries: heading lines, then what was done. */
function readBlocks(
  lines: string[],
  startsNew: (line: string, block: Block) => boolean = () => false,
  goesOn: (line: string, block: Block) => boolean = () => false,
): Block[] {
  const blocks: Block[] = [];
  let block: Block | null = null;
  let gap = false;
  const begin = (): Block => {
    const made: Block = { head: [], bullets: [] };
    blocks.push(made);
    return made;
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) {
      gap = true;
      return;
    }
    const isBullet = BULLET.test(line) && !findDates(line.replace(BULLET, ''));
    if (isBullet && block) {
      block.bullets.push(tidy(line.replace(BULLET, '')));
      gap = false;
      return;
    }

    const found = findDates(line);
    const last = block?.bullets.at(-1);
    if (block && last !== undefined && !gap && !found) {
      const next = lines[index + 1] ?? '';
      const newEntrySoon =
        findDates(next) !== null || findDates(lines[index + 2] ?? '') !== null;
      const wraps =
        /^[\p{Ll}(,&\d]/u.test(line) ||
        (!newEntrySoon && !/[.!?]$/.test(last) && last.length > 45);
      if (wraps) {
        block.bullets[block.bullets.length - 1] = `${last} ${line}`;
        return;
      }
    }

    if (
      !block ||
      block.bullets.length > 0 ||
      (found && block.dates) ||
      (gap && block.dates && !goesOn(line, block)) ||
      startsNew(line, block)
    ) {
      block = begin();
    }
    gap = false;
    if (found) {
      block.dates = found;
      if (tidy(found.rest)) block.head.push(found.rest);
    } else if (block.dates && block.head.length > 0 && isSentence(line)) {
      block.bullets.push(line);
    } else {
      block.head.push(line);
    }
  });
  return blocks;
}

const isSentence = (line: string) =>
  line.length > 90 || (/[.!?]$/.test(line) && line.split(/\s+/).length > 6);

type Job = NonNullable<MasterCareerProfileInput['experiences']>[number];

function readJobs(lines: string[]): Job[] {
  return readBlocks(lines).flatMap((block): Job[] => {
    const { title, company, location } = nameJob(block.head);
    if (!title && !company) return [];
    // Without a date or anything done there, it is a stray line, not a job.
    if (!block.dates && block.bullets.length === 0 && !(title && company)) {
      return [];
    }
    return [
      {
        id: id(),
        company,
        title,
        ...(location ? { location } : {}),
        startDate: block.dates?.startDate,
        endDate: block.dates?.endDate,
        current: block.dates?.current ?? false,
        bullets: block.bullets,
      },
    ];
  });
}

function nameJob(head: string[]): {
  title: string;
  company: string;
  location?: string;
} {
  const parts = head.flatMap((line) =>
    partsOf(
      line.replace(LINK, ' | ').replace(/\s+(?:at|@)\s+(?=\p{Lu})/u, ' | '),
    ),
  );
  let location: string | undefined;
  const pieces = parts.flatMap((part) => {
    const at = part.lastIndexOf(', ');
    if (at < 0) return [part];
    // "Pune, India" beside a job is where it was.
    if (
      parts.length > 1 &&
      !JOB.test(part) &&
      !EMPLOYER.test(part) &&
      readPlaces(part).countries.length > 0
    ) {
      location ??= part;
      return [];
    }
    const before = part.slice(0, at);
    const after = part.slice(at + 2);
    // "Staff Nurse, City Hospital": a job and an employer on one line.
    if (JOB.test(before) && !EMPLOYER.test(before) && EMPLOYER.test(after)) {
      return [before, after];
    }
    // "Acme, Staff Nurse": the job can only be the second half.
    if (JOB.test(after) && !JOB.test(before)) return [before, after];
    if (parts.length === 1 && JOB.test(before) && !JOB.test(after)) {
      return [before, after];
    }
    // "City Hospital, Pune": an employer and its town.
    if (!JOB.test(part) && !EMPLOYER.test(after) && after.length < 40) {
      location ??= after;
      return [before];
    }
    return [part];
  });

  const isTitle = (text: string) =>
    JOB.test(text) && !(EMPLOYER.test(text) && !/^\p{L}+\s\p{L}+$/u.test(text));
  let titleAt = pieces.findIndex(isTitle);
  if (titleAt < 0) titleAt = pieces.findIndex((text) => JOB.test(text));
  if (titleAt < 0) titleAt = pieces.findIndex((text) => !EMPLOYER.test(text));
  const title = pieces[titleAt] ?? '';
  const rest = pieces.filter((_piece, index) => index !== titleAt);
  const isTown = (text: string) =>
    /^(?:remote|hybrid)$/i.test(text) ||
    (!EMPLOYER.test(text) && readPlaces(text).countries.length > 0);
  const company =
    rest.find((text) => EMPLOYER.test(text)) ??
    rest.find((text) => !isTown(text)) ??
    '';
  location ??= rest.find((text) => text !== company && isTown(text));
  return { title, company, location };
}

/* ── Education, certificates, projects, skills ────────────────────────── */

type Study = NonNullable<MasterCareerProfileInput['education']>[number];

function readEducation(lines: string[]): Study[] {
  const both = (block: Block, test: (text: string) => boolean) =>
    block.head.some(test);
  const blocks = readBlocks(
    lines.map((line) => line.replace(BULLET, '')),
    (line, block) =>
      (SCHOOL.test(line) && both(block, (text) => SCHOOL.test(text))) ||
      (isDegree(line) && !SCHOOL.test(line) && both(block, isDegree)),
    (line, block) =>
      !findDates(line) &&
      ((isDegree(line) && !both(block, isDegree)) ||
        (SCHOOL.test(line) && !both(block, (text) => SCHOOL.test(text)))),
  );
  return blocks.flatMap((block): Study[] => {
    const single = block.dates ? null : findDate(block.head.join(' | '));
    const text = single ? single.rest : block.head.join(' | ');
    const pieces = partsOf(text).flatMap((part) =>
      SCHOOL.test(part) && isDegree(part) ? part.split(/,\s*/) : [part],
    );
    const degree = pieces.find(isDegree);
    let institution =
      pieces.find((piece) => piece !== degree && SCHOOL.test(piece)) ??
      pieces.find((piece) => piece !== degree && !isGrade(piece));
    if (!institution && degree && SCHOOL.test(degree)) institution = degree;
    if (!institution && !degree) return [];
    return [
      {
        id: id(),
        institution: tidy(institution ?? ''),
        ...(degree && degree !== institution
          ? { degree: tidy(degree.replace(/[,(]?\s*\bC?GPA\b.*$/i, '')) }
          : {}),
        startDate: block.dates?.startDate,
        endDate: block.dates?.endDate ?? single?.date,
      },
    ];
  });
}

const isGrade = (text: string) =>
  /\b(?:c?gpa|percentage|grade|marks|first class|distinction)\b|^\d+(?:\.\d+)?\s*(?:%|\/)/i.test(
    text,
  );

/** One item per line; a wrapped line joins the one above it. */
function readList(lines: string[]): string[] {
  const items: string[] = [];
  let gap = true;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      gap = true;
      continue;
    }
    const text = tidy(line.replace(BULLET, ''));
    const last = items.at(-1);
    if (!gap && last && !BULLET.test(line) && /^[\p{Ll}(]/u.test(line)) {
      items[items.length - 1] = `${last} ${text}`;
    } else if (/[\p{L}\d]/u.test(text)) {
      items.push(text);
    }
    gap = false;
  }
  return items.slice(0, 40);
}

function readCertifications(lines: string[]) {
  return readList(lines).map((line) => {
    const dated = findDate(line);
    const [name, issuer] = partsOf(dated?.rest ?? line).flatMap(
      (part, index) => (index === 0 ? splitOnce(part) : [part]),
    );
    return {
      id: id(),
      name: tidy(name),
      ...(issuer ? { issuer: tidy(issuer) } : {}),
      ...(dated?.date ? { issueDate: dated.date } : {}),
    };
  });
}

function splitOnce(text: string): string[] {
  const at = text.indexOf(', ');
  return at < 0 ? [text] : [text.slice(0, at), text.slice(at + 2)];
}

function readProjects(lines: string[]) {
  return readBlocks(lines).flatMap((block) => {
    const heading = block.head.join(' | ');
    const text = findDate(heading)?.rest ?? heading;
    const url = new RegExp(LINK.source, 'i').exec(text)?.[0];
    const [name, ...about] = partsOf(text.replace(url ?? '\u0000', ' '));
    if (!name) return [];
    return [
      {
        id: id(),
        name: name.replace(/:$/, ''),
        ...(about.length > 0 ? { description: about.join(', ') } : {}),
        ...(url ? { url: /^https?:/i.test(url) ? url : `https://${url}` } : {}),
        bullets: block.bullets,
      },
    ];
  });
}

function readSkills(lines: string[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of lines) {
    const [, label, listed] =
      /^([\p{L}\s&/()-]{2,40}):\s*(.*)$/u.exec(
        raw.trim().replace(BULLET, ''),
      ) ?? [];
    // "Classroom management: ..." is a skill too; "Software: ..." is a label.
    const named =
      label?.trim().includes(' ') && !readHeading(label) ? label : '';
    const line =
      listed === undefined
        ? raw.trim().replace(BULLET, '')
        : `${named} | ${listed}`;
    // Commas inside brackets belong to the skill: "Office (Word, Excel)".
    for (const part of line.split(/[;|•·\t]|\s{3,}|,(?![^(]*\))/)) {
      const skill = tidy(part).replace(/\.$/, '');
      const words = skill.split(/\s+/).length;
      if (skill.length < 2 && !/^[CR]$/.test(skill)) continue;
      if (skill.length > 50 || words > 6) continue;
      if (!seen.has(skill.toLowerCase())) seen.set(skill.toLowerCase(), skill);
    }
  }
  return [...seen.values()].slice(0, 80);
}
