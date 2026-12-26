/** Works out which company and role an email is about. */
import type { EmailContent } from './email-content';

/** Hiring systems that send on behalf of many companies. */
const HIRING_SYSTEMS =
  /(?:^|\.)(?:ashbyhq|greenhouse-mail|greenhouse-jobs|greenhouse|lever|myworkday|myworkdayjobs|smartrecruiters|icims|workablemail|workable|recruitee|recruitee-inbox|teamtailor-mail|teamtailor|pinpoint|pinpointhq|successfactors|kekamail|keka|ceipalmail|ceipal|rippling|jobvite|bamboohr|breezy|breezyhr|zohorecruit|freshteam|darwinbox|taleo|oraclecloud|sparkhire|hackerrank|hackerrankforwork|hackerearth|codility|codesignal|testgorilla|mettl|talview|hirevue|jazzhr|applytojob|personio|comeet|gem|calendly|goodtime)\.[a-z.]{2,12}$/;

/** Sites people apply through; the employer is named inside the email. */
const JOB_BOARDS =
  /(?:^|\.)(?:indeed|indeedemail|naukri|linkedin|glassdoor|ycombinator|hirist|instahyre|wellfound|angel|cutshort|foundit|monster|internshala|unstop|himalayas|ziprecruiter|dice)\.[a-z.]{2,12}$/;

const PERSONAL_MAIL =
  /(?:^|\.)(?:gmail|googlemail|outlook|hotmail|live|yahoo|icloud|proton|protonmail|google|zoom|microsoft|fireflies)\.[a-z.]{2,8}$/;

export const domainOf = (address: string) => address.split('@')[1] ?? '';
export const isJobBoard = (address: string) =>
  JOB_BOARDS.test(domainOf(address));

/** The company's own mail domain, or null for shared senders. */
export function companyDomain(address: string): string | null {
  const domain = domainOf(address);
  if (
    !domain ||
    HIRING_SYSTEMS.test(domain) ||
    JOB_BOARDS.test(domain) ||
    PERSONAL_MAIL.test(domain)
  ) {
    return null;
  }
  const parts = domain.split('.');
  // example.co.in and example.com.au keep three labels, the rest two.
  const keep =
    parts.length > 2 && /^(?:com?|org|net|ac)$/.test(parts.at(-2) ?? '')
      ? 3
      : 2;
  return parts.slice(-keep).join('.');
}

const PUNCTUATION = /^[\s\-–—:,.!|"'•*]+|[\s\-–—:,.!|"'•*]+$/g;
const EMOJI = /\p{Extended_Pictographic}|\ufe0f/gu;

/* ── Role ─────────────────────────────────────────────────────────────── */

// A title may contain brackets, and commas or dots without a space after them,
// but it never runs across another "the", "your" or "we".
const COMMA_PART =
  ', (?=[A-Z][\\w ()-]{1,40}(?: (?:role|position|opportunity)\\b|, and ))';
const TITLE = `((?:(?!\\b(?:the|your|you|our|we|interest|application)\\b)(?:\\([^()\\n]{0,80}\\)|[^().,!?;:\\n]|[,.](?=[^\\s])|${COMMA_PART})){2,100}?)`;
const NOUN = '(?:role|position|opportunity|opening|vacancy|job)';
const END = `(?!${COMMA_PART})(?= (?:at|with|through|via|here|has|have|is|was|and|in our|role|position)\\b|[.,!?;:] |[.,!?;:]?(?:\\n|$)| \\.)`;

const BODY_ROLE = [
  new RegExp(`\\b(?:role|position|post) of (?:an? |the )?${TITLE}${END}`, 'gi'),
  new RegExp(`\\b(?:the|our|an?) ${TITLE} ${NOUN}\\b`, 'gi'),
  new RegExp(`\\bapplication for (?:the )?${TITLE}${END}`, 'gi'),
  new RegExp(
    `\\bapplying (?:to|for) (?:the )?${TITLE}(?= (?:at|with) [A-Z])`,
    'gi',
  ),
  /^(?:position|role|job title)\s*:\s*(.{2,120})$/gim,
];

const SUBJECT_ROLE = [
  /^(?:indeed application|application successful|application received|application submitted)\s*[:–-]\s*(.+)$/i,
  /(?:application|recruiting)[^|]*\|\s*(?:application received\s*[-–:]\s*)?([^|]+)$/i,
  /^(.+?)\s*[-–]\s*confirmation of your application/i,
  /\bstep closer:\s*(.+?) at /i,
  /\bapplication for (.+?) (?:received|submitted|at )/i,
  /\b(?:assessment|interview|test|invitation)\s*[-–:]\s*(.+?) at /i,
  /\bapplying to (.+?) at /i,
  /\bapplication\s*[-–—:]\s*(.+?) at /i,
  /\byour (.+?)\.? application (?:to|at|with) /i,
  /\b(?:application|acknowledge?ment) for (.+?)\.?(?: position| role)?$/i,
];

/** Words that are never a job title on their own. */
const NOT_A_ROLE =
  /^(?:right|open|next|same|new|current|above|following|first|final|best|perfect|suitable|relevant|advertised|desired|successful|this|job|update|follow up|reminder|technical|live|role|position|career|remote)$/i;

export function cleanRole(value: string): string | null {
  const role = value
    .replace(EMOJI, ' ')
    .replace(/^you've been referred:\s*/i, '')
    .replace(/^(?:urgent(?:ly)? )?hiring for /i, '')
    .replace(/ hiring$/i, '')
    // Requisition numbers, wherever each company puts them.
    .replace(/\b(?:REQ|JR|RH|R|ID|Job ID)[-_ #]?\d{4,}\b/gi, ' ')
    .replace(/^\s*\d{4,}\s*[-–:]\s*/, '')
    .replace(/\(\s*(?:\d{4}-\d{3,}|\d{4,}|open)\s*\)/gi, ' ')
    .replace(/[-\s]+\d{5,}\s*$/, '')
    .replace(/\s+/g, ' ')
    .replace(PUNCTUATION, '')
    .trim();
  if (role.length < 2 || role.length > 120) return null;
  if (NOT_A_ROLE.test(role) || !/[A-Z]/.test(role)) return null;
  return role;
}

/** Application receipts from job boards list the title, then the company. */
function boardReceipt(email: EmailContent): [string, string] | null {
  if (!isJobBoard(email.fromAddress)) return null;
  const lines = email.text.split('\n').filter((line) => /[a-z0-9]/i.test(line));
  const at = lines.findIndex((line) =>
    /^(?:applied on\b.*\d{4}|application submitted|applied position)$/i.test(
      line.trim(),
    ),
  );
  if (at === -1 || !lines[at + 1] || !lines[at + 2]) return null;
  // Indeed adds the place after the company: "Acme - Indore, Madhya Pradesh".
  const company = lines[at + 2].split(/\s+[-–]\s+/)[0];
  return lines[at + 1].length <= 120 && company.length <= 100
    ? [lines[at + 1], company]
    : null;
}

export function findRole(
  email: EmailContent,
  company: string | null,
): string | null {
  const receipt = boardReceipt(email);
  const found: string[] = receipt ? [receipt[0]] : [];
  const body = email.text.replace(/\n(?=[a-z])/g, ' ');
  for (const pattern of BODY_ROLE) {
    for (const match of body.matchAll(pattern)) found.push(match[1]);
  }
  for (const pattern of SUBJECT_ROLE) {
    const match = pattern.exec(email.subject);
    if (match) found.push(match[1]);
  }

  // "Backend Engineer - Remote - Acme": the title followed by the company.
  const tail = /^(.{4,}?)\s+[-–|]\s+([^-–|]+)$/.exec(email.subject);
  if (tail && company && sameCompany(tail[2], company)) found.push(tail[1]);

  for (const candidate of found) {
    let role = cleanRole(candidate);
    if (role && company) {
      // "Acme - Software Engineer" names the company first.
      const parts = role.split(/\s+[-–|]\s+/);
      if (parts.length > 1 && sameCompany(parts[0], company)) {
        role = cleanRole(parts.slice(1).join(' - '));
      } else if (sameCompany(role, company)) {
        role = null;
      }
    }
    if (role) return role;
  }
  return null;
}

/* ── Company ──────────────────────────────────────────────────────────── */

const NAME =
  "((?:The )?[A-Z0-9][\\w&'+-]*(?:\\.(?=\\w)[\\w-]+)*(?:,? (?:[A-Z0-9&][\\w&'+-]*(?:\\.(?=\\w)[\\w-]+)*|of|and(?= [A-Z])|Pvt\\.?|Ltd\\.?|Inc\\.?)){0,6})";

const SUBJECT_COMPANY = [
  new RegExp(`^[Yy]our application for ${NAME} - `),
  new RegExp(` at ${NAME}\\W*$`),
  new RegExp(
    `(?:[Aa]pplying (?:to|at|with)|[Aa]pplication (?:to|with|at)|[Ii]nterest in(?: joining)?|[Cc]onsidered|[Ww]elcome to(?: our)?) ${NAME}`,
  ),
  new RegExp(`^${NAME} (?:[Aa]pplication|[Rr]ecruiting|[Cc]areers)\\b`),
];
const BODY_COMPANY = [
  new RegExp(
    `(?:role|position|opportunity|opening|job)s?(?: here)? (?:at|with) ${NAME}`,
  ),
  new RegExp(
    `(?:applying (?:to|at|with)|application (?:to|at|with)|joining|career at|considering) (?:the )?${NAME}`,
  ),
  new RegExp(`interest in (?:joining )?${NAME}`),
];

/** Department words around a company name in a sender's display name. */
const DEPARTMENT =
  /\b(?:careers?|hiring|talent|acquisition|people|human resources|hr|hcm|recruit(?:ing|ment|er|ers)?|jobs?|team|notifications?|no-?reply|do not reply|freshers?|candidates?|staffing)\b/gi;
const NOT_A_COMPANY =
  /^(?:hr system|system|admin|support|info|noreply|no reply|workable|job|new|application|thank you.*|thanks.*|online|your|you|we|indeed|indeed apply|naukri|linkedin|mygreenhouse|greenhouse|ashby|lever|spark hire|y combinator|hirist\.?tech|our|us|the|this|a|an)$/i;

export function cleanCompany(value: string): string | null {
  const company = value
    .replace(EMOJI, ' ')
    .replace(/\s+/g, ' ')
    .replace(PUNCTUATION, '')
    .replace(/ (?:and|of|the)$/i, '')
    .trim();
  return company.length < 2 ||
    company.length > 100 ||
    NOT_A_COMPANY.test(company) ||
    company.includes('@')
    ? null
    : company;
}

function fromDisplayName(email: EmailContent): string | null {
  const name = email.fromName;
  if (!name || (name.includes('@') && !name.includes(' @ '))) return null;
  // A person writing in: "Priya Shah - Acme" from priya.shah@...
  const local = email.fromAddress.split('@')[0].replace(/[._-]/g, '');
  const [first, last] = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  if (last && local.startsWith(first + last[0])) return null;
  const own = companyDomain(email.fromAddress);
  if (last && local === first && own && !own.startsWith(first)) {
    if (first.replace(DEPARTMENT, '') === first) return null;
  }
  return cleanCompany(
    name
      .replace(/ @ icims$/i, '')
      .replace(/^.*? @ /, '')
      .replace(/ via .*$/i, '')
      .replace(/\/.*$/, '')
      .replace(/HCM\b/, '')
      .replace(DEPARTMENT, ' ')
      .replace(/\s-(?=\s|$)/g, ' '),
  );
}

function fromAddress(address: string): string | null {
  const [local, domain] = address.split('@');
  const own = companyDomain(address);
  // Workday sends as acme@myworkday.com.
  const name = own
    ? own.split('.')[0]
    : /(?:^|\.)myworkday\.com$/.test(domain)
      ? local.split('+')[0]
      : '';
  return name.length > 1
    ? cleanCompany(name[0].toUpperCase() + name.slice(1))
    : null;
}

/** The company, best guess first. Later entries are other names it uses. */
export function findCompanies(email: EmailContent): string[] {
  const receipt = boardReceipt(email);
  const names: (string | null)[] = [receipt ? cleanCompany(receipt[1]) : null];
  if (!isJobBoard(email.fromAddress)) {
    const display = fromDisplayName(email);
    const own = fromAddress(email.fromAddress);
    // A name with nothing in common with the company's own address is usually
    // a person or the software that sent it.
    const related =
      !display || !own || !companyDomain(email.fromAddress)
        ? true
        : companyWords(display).some(
            (word) =>
              own.toLowerCase().includes(word) ||
              word.includes(own.toLowerCase()),
          );
    names.push(related ? display : own);
  }
  for (const pattern of SUBJECT_COMPANY) {
    const match = pattern.exec(email.subject);
    if (match) names.push(cleanCompany(match[1]));
  }
  const body = email.text.replace(/\n(?=[a-z])/g, ' ');
  for (const pattern of BODY_COMPANY) {
    const match = pattern.exec(body);
    if (match) names.push(cleanCompany(match[1]));
  }
  names.push(fromAddress(email.fromAddress));
  return [...new Set(names.filter((name): name is string => name !== null))];
}

/* ── Comparing ────────────────────────────────────────────────────────── */

const COMPANY_FILLER =
  /\b(?:the|inc|llc|ltd|pvt|private|limited|corp|corporation|company|co|gmbh|plc|group|india|ai|com|io|tech|in)\b/g;

function companyWords(name: string): string[] {
  const plain = name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ');
  const words = plain.replace(COMPANY_FILLER, ' ').split(' ').filter(Boolean);
  return words.length > 0 ? words : plain.split(' ').filter(Boolean);
}

/** "Barclays" and "Barclays Bank Ltd" match; "Delta" and "Dell" do not. */
export function sameCompany(a: string, b: string): boolean {
  const [short, long] = [companyWords(a), companyWords(b)].sort(
    (x, y) => x.length - y.length,
  );
  if (short.length === 0) return false;
  if (short.join('') === long.join('')) return true;
  return (
    short.join('').length >= 3 && short.every((word, i) => word === long[i])
  );
}

export function roleWords(role: string): string[] {
  const words = role
    .toLowerCase()
    .replace(/\b([a-z])\.(?=[a-z]\b)/g, '$1') // U.S. = US
    .replace(/\bsde\b/g, 'software engineer')
    .replace(/\bsw\b/g, 'software')
    .replace(/\bfull[ -]?stack\b/g, 'fullstack')
    .replace(/\bfront[ -]?end\b/g, 'frontend')
    .replace(/\bback[ -]?end\b/g, 'backend')
    .replace(/\b(?:engineering|developer|development|dev)\b/g, 'engineer')
    .replace(/\binterns?(?:hips?)?\b/g, 'intern')
    .replace(/\bsr\b/g, 'senior')
    .replace(/\bjr\b/g, 'junior')
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word && !/^(?:and|of|for|the|in|a|hiring)$/.test(word));
  return [...new Set(words)];
}

/** 0 = nothing in common, 1 = the same title. */
export function roleSimilarity(a: string, b: string): number {
  const left = roleWords(a);
  const right = new Set(roleWords(b));
  const shared = left.filter((word) => right.has(word)).length;
  const total = left.length + right.size - shared;
  return total === 0 ? 0 : shared / total;
}
