import { randomUUID } from 'node:crypto';

import type { MasterCareerProfileInput } from '../career-profile/career-profile.types';
import { readPlaces } from '../job-search/places';
import { NEW_COLUMN, NOT_HEADING } from './pdf-layout';
import { findDate, findDates, type FoundDates } from './resume-dates';
import { readHeading, type Section } from './resume-headings';

/** A resume as read, with its opening paragraph, which the profile has no place for. */
export type ReadResume = MasterCareerProfileInput & { summary?: string };

/* ── Words that tell a job from an employer ───────────────────────────── */

const JOB =
  /(?<!\p{L})(?:nurse|tailor|jeweller|attendant|steward|stewardess|stockman|postman|midwife|matron|doctor|physician|surgeon|dentist|pharmacist|therapist|physiotherapist|paramedic|carer|caregiver|radiographer|registrar|houseman|resident|fellow|teacher|tutor|lecturer|professor|instructor|trainer|headteacher|headmaster|warden|librarian|lawyer|attorney|advocate|solicitor|barrister|counsel|paralegal|clerk|judge|associate|intern|trainee|apprentice|assistant|officer|executive|director|manager|lead|leader|head|chief|ceo|cto|cfo|coo|vp|president|principal|founder|co-founder|owner|partner|consultant|adviser|advisor|specialist|coordinator|co-ordinator|administrator|supervisor|foreman|inspector|analyst|accountant|auditor|bookkeeper|cashier|teller|banker|trader|underwriter|actuary|economist|engineer|developer|programmer|architect|designer|tester|technician|technologist|scientist|researcher|chemist|biologist|surveyor|planner|buyer|electrician|plumber|carpenter|welder|mechanic|fitter|machinist|operator|driver|pilot|courier|chef|cook|baker|waiter|waitress|barista|bartender|housekeeper|receptionist|secretary|typist|agent|representative|salesperson|salesman|saleswoman|merchandiser|recruiter|marketer|strategist|writer|copywriter|editor|journalist|reporter|producer|photographer|translator|interpreter|artist|musician|guard|soldier|constable|firefighter|volunteer|member|ambassador|facilitator|counsellor|counselor|social worker|worker|staff|labourer|farmer|gardener|cleaner|hr|sde|swe)(?!\p{L})/iu;
const EMPLOYER =
  /(?<!\p{L})(?:hospitals?|clinics?|healthcare|nursing home|pharmacy|schools?|colleges?|university|institute|academy|vidyalaya|llp|llc|ltd|limited|inc|pvt|plc|gmbh|corp|corporation|company|co|bank|group|partners|associates|chambers|law firm|court|ministry|department|council|commission|authority|municipality|police|army|navy|foundation|trust|ngo|charity|society|association|solutions|technologies|systems|services|industries|enterprises|consulting|consultancy|consultants|labs?|laboratories|studios?|agency|media|hotels?|resorts?|restaurant|cafe|stores?|supermarket|mall|airlines?|logistics|motors|constructions?|builders|centre|center|government|govt)(?!\p{L})/iu;
const SCHOOL =
  /(?<!\p{L})(?:university|college|institute|school|academy|polytechnic|vidyalaya|vishwavidyalaya|faculty|conservatoire|conservatory|seminary|[ée]cole|lyc[ée]e|universit[éàä]t?|universidade?|\p{L}*schule|\p{L}*skolan?|escuela|escola|facultad|instituto|iit|nit|iim|aiims|afmc|iisc|bits)(?!\p{L})/iu;
const DEGREE =
  /(?:\b(?:bachelors?|masters?|doctorate|doctor of|diploma|apprenticeship|laurea|licenciatura|licenciado|licenciada|grado|bacharelado|magister|maîtrise|diplom|baccalaur[eé]ate?|staatsexamen|(?:advanced |higher |national |postgraduate |graduate )?certificate (?:in|of)|nvq|btec|hnd|hnc|degree|associate of|associate degree|phd|ph\.\s?d|mbbs|mbchb|bds|mds|llb|llm|ll\.\s?b|ll\.\s?m|mba|bba|bca|mca|gnm|anm|pgce|pgdm|pgdca|cbse|icse|hsc|ssc|sslc|a[- ]levels?|gcses?|ged|matriculation|intermediate|high school diploma|higher secondary|secondary|class (?:x|xii|10|12)|10th|12th|foundation programme|postgraduate|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|b\.?\s?tech|m\.?\s?tech|b\.?\s?ed|m\.?\s?ed|b\.?\s?pharm|m\.?\s?pharm|pharm\.?\s?d|b\.?\s?arch|m\.?\s?phil)\b|\b(?:BA|MA|BS|MS|BE|ME|MD|JD|B\.A|M\.A|B\.S|M\.S|B\.E|M\.E|M\.D|J\.D)\b)/i;
/** Two capital letters are a degree; "me" and "be" in a sentence are not. */
const isDegree = (text: string) => {
  const match = DEGREE.exec(text);
  return match !== null && (match[0].length > 3 || /[A-Z]/.test(match[0]));
};

/* ── Reading ──────────────────────────────────────────────────────────── */

const BULLET = /^(?:[•●▪■◆◇♦❖➤►◦‣⁃∙·*–—-]|o(?=\s{1,3}\p{Lu})|\d{1,2}[.)])\s*/u;
const BREAKS = /\s*(?:\||[•·◆◇♦❖]|\t|\s[–—-]+\s|\s{3,})\s*/;
const EMAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?:\+|\b)\d[\d\s().-]{7,17}\d\b/;
const LINK =
  /\b(?:https?:\/\/|www\.)[^\s|,;]+|\b(?:linkedin\.com|github\.com|behance\.net|medium\.com|orcid\.org)\/[^\s|,;]+/gi;

const id = () => randomUUID();
const tidy = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:|/•▪◆–—-]+|[\s,;:|/•▪◆–—-]+$/g, '')
    .trim();
const partsOf = (line: string) => line.split(BREAKS).map(tidy).filter(Boolean);

/**
 * Reads a resume written for any profession with plain rules. Whatever it
 * isn't sure about is left out or shown for checking, never made up.
 */
export function readResumeText(
  text: string,
  /** Each paragraph is already one line and every bullet is marked. */
  laidOut = false,
): ReadResume {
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
    if (raw === NEW_COLUMN) {
      name = null;
      current = top;
      current.push('');
      continue;
    }
    const line = raw.trim();
    if (line.startsWith(NOT_HEADING)) {
      current.push(line.slice(NOT_HEADING.length));
      continue;
    }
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
  const experiences = readJobs(get('experience'), laidOut);
  const identity = readTop(top, get('other'));
  const summary = tidy(
    get('summary')
      .map((line) => line.replace(BULLET, ''))
      .join(' ') ||
      (identity.opening ?? ''),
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
    projects: readProjects(get('projects'), laidOut),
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
    // "Daniel Kim, Physician": a name with a job after it.
    .map((parts) => {
      const [first, ...others] = parts;
      const at = first.indexOf(', ');
      return at > 0 &&
        !JOB.test(first.slice(0, at)) &&
        JOB.test(first.slice(at))
        ? [first.slice(0, at), first.slice(at + 2), ...others]
        : parts;
    })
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
  const place = [...others.flat(), ...contact.flatMap(partsOf)].find(isPlace);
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
        (JOB.test(line) ||
          (/^\p{Lu}/u.test(line) && line.split(/\s+/).length <= 6)),
    );
  // An opening paragraph often has no heading.
  const opening = lines.find(
    (line) =>
      line.length > 40 &&
      line.split(/\s+/).length > 6 &&
      /[.!]$/.test(line) &&
      !EMAIL.test(line),
  );
  return { fullName, headline, email, location, links, opening };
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
  {
    laidOut = false,
    startsNew = () => false,
    goesOn = () => false,
  }: {
    laidOut?: boolean;
    startsNew?: (line: string, block: Block) => boolean;
    goesOn?: (line: string, block: Block) => boolean;
  } = {},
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
    const isBullet = BULLET.test(line) && (laidOut || !isDateLine(line));
    if (isBullet && block) {
      block.bullets.push(tidy(line.replace(BULLET, '')));
      gap = false;
      return;
    }

    const found = findDates(line);
    const last = block?.bullets.at(-1);
    if (!laidOut && block && last !== undefined && !gap && !found) {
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

/** "- June 2020 – Present" is a date with a dash before it, not a bullet. */
const isDateLine = (line: string) => {
  const rest = findDates(line.replace(BULLET, ''))?.rest;
  return rest !== undefined && tidy(rest).split(/\s+/).length < 3;
};

const isSentence = (line: string) =>
  line.length > 90 || (/[.!?]$/.test(line) && line.split(/\s+/).length > 6);

type Job = NonNullable<MasterCareerProfileInput['experiences']>[number];

function readJobs(lines: string[], laidOut: boolean): Job[] {
  return readBlocks(lines, { laidOut }).flatMap((block): Job[] => {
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

const PLACE_WORDS =
  /^(?:new|north|south|east|west|northern|southern|eastern|western|city|greater|upper|lower|san|santa|saint|st|los|las|el|al|the|of|and|united|republic|kingdom|states|state|county|province|region|district|metro|area|central|old|port|cape|great|mount|de|la|le)$/i;

/** All of it is a place: "New Delhi, India", but not "Radio Lagos" or "Oman Gas". */
function isPlaceOnly(text: string): boolean {
  if (/^(?:remote|hybrid)$/i.test(text)) return true;
  if (EMPLOYER.test(text) || JOB.test(text)) return false;
  return text.split(/,\s*/).every((part) => {
    if (readPlaces(part).countries.length === 0) return false;
    const words = part.split(/\s+/);
    const known = words.filter((word) => readPlaces(word).countries.length > 0);
    return (
      known.length === 0 ||
      words.every((word) => known.includes(word) || PLACE_WORDS.test(word))
    );
  });
}

/** "Staff Nurse, ICU": where in the place they worked, not who for. */
const DEPARTMENT =
  /(?<!\p{L})(?:icu|opd|er|a&e|ward|unit|team|division|department|dept|shift|sales|marketing|finance|operations|engineering|r&d|research|maths|mathematics|science|english|surgery|emergency|part[- ]time|full[- ]time|contract|freelance|remote|litigation|\p{L}+(?:ology|iatrics|etrics|ics)|[iv]+)(?!\p{L})/iu;

/** How much a piece of text reads like a job rather than who it was for. */
function titleScore(text: string): number {
  // "The Daily Courier" has a job in its name; people don't put "The" in theirs.
  if (/^the\s/i.test(text)) return -1;
  if (!JOB.test(text)) {
    if (EMPLOYER.test(text)) return -2;
    // Words for people end like this, whatever the profession.
    return /(?:^(?:senior|junior|assistant|deputy|chief|trainee|lead|head)\s|\p{Ll}(?:er|or|ist|ian|ant|eer|man|woman)$)/iu.test(
      text,
    )
      ? 1
      : 0;
  }
  const words = text.split(/\s+/);
  let score = 2;
  if (JOB.test(words.at(-1) ?? '')) score += 1;
  if (EMPLOYER.test(text)) score -= words.length > 2 ? 2 : 1;
  return score;
}

function nameJob(head: string[]): {
  title: string;
  company: string;
  location?: string;
} {
  if (head.length === 0) return { title: '', company: '' };
  const parts = head.flatMap((line) =>
    partsOf(
      line.replace(LINK, ' | ').replace(/\s+(?:at|@)\s+(?=\p{Lu})/u, ' | '),
    ),
  );
  let location: string | undefined;
  const pieces = parts.flatMap((part) => {
    const at = part.lastIndexOf(', ');
    if (at < 0) return [part];
    const before = part.slice(0, at);
    const after = part.slice(at + 2);
    // "Pune, India" beside a job is where it was; "Lex Aid, Delhi" is not.
    if (
      parts.length > 1 &&
      !JOB.test(part) &&
      !EMPLOYER.test(part) &&
      (isPlaceOnly(before) ||
        (isPlaceOnly(after) &&
          parts.some((other) => other !== part && EMPLOYER.test(other))))
    ) {
      location ??= part;
      return [];
    }
    // "Staff Nurse, City Hospital": a job and an employer on one line.
    if (JOB.test(before) && !EMPLOYER.test(before) && EMPLOYER.test(after)) {
      return [before, after];
    }
    // "Acme, Staff Nurse": the job can only be the second half.
    if (titleScore(after) > 0 && titleScore(before) <= 0)
      return [before, after];
    if (
      titleScore(before) > titleScore(after) &&
      !DEPARTMENT.test(after) &&
      parts.every(
        (other) =>
          other === part ||
          isPlaceOnly(other) ||
          // An unknown one-word town, beside a job that names its employer.
          (!EMPLOYER.test(other) && !/[\s,]/.test(other)),
      )
    ) {
      return [before, after];
    }
    if (parts.length === 1 && JOB.test(before) && !JOB.test(after)) {
      return [before, after];
    }
    // "City Hospital, Pune": an employer and its town.
    if (
      titleScore(part) <= 0 &&
      !JOB.test(after) &&
      !EMPLOYER.test(after) &&
      after.length < 40
    ) {
      location ??= after;
      return [before];
    }
    return [part];
  });

  const scores = pieces.map(titleScore);
  const titleAt = scores.indexOf(Math.max(...scores));
  const title = pieces.at(titleAt) ?? '';
  const rest = pieces.filter((_piece, index) => index !== titleAt);
  const company =
    rest.find((text) => EMPLOYER.test(text)) ??
    rest.find((text) => !isPlaceOnly(text)) ??
    '';
  location ??= rest.find((text) => text !== company && isPlaceOnly(text));
  return { title, company, location };
}

/* ── Education, certificates, projects, skills ────────────────────────── */

type Study = NonNullable<MasterCareerProfileInput['education']>[number];

function readEducation(lines: string[]): Study[] {
  const both = (block: Block, test: (text: string) => boolean) =>
    block.head.some(test);
  const blocks = readBlocks(
    lines.map((line) => line.replace(BULLET, '')),
    {
      startsNew: (line, block) =>
        (SCHOOL.test(line) && both(block, (text) => SCHOOL.test(text))) ||
        (isDegree(line) && !SCHOOL.test(line) && both(block, isDegree)),
      goesOn: (line, block) =>
        !findDates(line) &&
        ((isDegree(line) && !both(block, isDegree)) ||
          (SCHOOL.test(line) && !both(block, (text) => SCHOOL.test(text)))),
    },
  );
  return blocks.flatMap((block): Study[] => {
    const single = block.dates ? null : findDate(block.head.join(' | '));
    const text = single ? single.rest : block.head.join(' | ');
    const pieces = partsOf(text).flatMap((part) =>
      part.includes(', ') &&
      (isDegree(part) || SCHOOL.test(part)) &&
      (block.head.length === 1 || (isDegree(part) && SCHOOL.test(part)))
        ? part.split(/,\s*/)
        : [part],
    );
    const degree =
      pieces.find(isDegree) ??
      // Whatever stands beside a school, unless it is a town or a grade.
      (pieces.some((piece) => SCHOOL.test(piece))
        ? pieces.find(
            (piece) =>
              !SCHOOL.test(piece) && !isGrade(piece) && !isPlaceOnly(piece),
          )
        : undefined);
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
  let items = readList(lines);
  // A name on one line, and who gave it and when on the next.
  if (
    items.length > 1 &&
    items.length % 2 === 0 &&
    items.every((item, index) =>
      index % 2 === 1
        ? findDate(item) !== null
        : findDate(item) === null && !item.includes(', '),
    )
  ) {
    items = items.flatMap((item, index) =>
      index % 2 === 0 ? [`${item} | ${items[index + 1]}`] : [],
    );
  }
  return items.map((line) => {
    const dated = findDate(line);
    const [name, issuer] = partsOf(dated?.rest ?? line).flatMap(
      (part, index, all) =>
        index === 0 && all.length === 1 ? splitOnce(part) : [part],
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

function readProjects(lines: string[], laidOut: boolean) {
  return readBlocks(lines, { laidOut }).flatMap((block) => {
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
    const text = raw.trim().replace(BULLET, '');
    const labelled = /^([\p{L}\s&/()-]{2,40}):\s*(.*)$/u.exec(text);
    // "Classroom management: ..." is a skill too; "Software: ..." is a label.
    const label = labelled?.[1].trim() ?? '';
    const named = label.includes(' ') && !readHeading(label) ? label : '';
    const line = labelled ? `${named} | ${labelled[2]}` : text;
    // Commas inside brackets belong to the skill: "Office (Word, Excel)".
    for (const part of line.split(/[;|•·◆◇♦❖\t]|\s{3,}|,(?![^(]*\))/)) {
      const skill = tidy(part).replace(/\.$/, '');
      const words = skill.split(/\s+/).length;
      if (skill.length < 2 && !/^[CR]$/.test(skill)) continue;
      if (skill.length > 50 || words > 6) continue;
      if (!seen.has(skill.toLowerCase())) seen.set(skill.toLowerCase(), skill);
    }
  }
  return [...seen.values()].slice(0, 80);
}
