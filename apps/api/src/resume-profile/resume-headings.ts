export type Section =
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
  [
    'summary',
    'summary profile objective about overview statement introduction',
  ],
  [
    'other',
    'references reference interests hobbies declaration contact details activities',
  ],
];
const BESIDE_HEADINGS = new Set(
  'professional work relevant clinical teaching legal industry career research key core technical soft hard area areas of and in the my me academic educational selected notable personal additional other recent current bar history background training development volunteer volunteering voluntary field practical continuing licensing special computer it information extra curricular extracurricular major main executive brief medical nursing courtroom board council side freelance hobby open source'.split(
    ' ',
  ),
);

/** Every word must belong in a heading, so "Skills Trainer" is not one. */
export function readHeading(line: string): Section | null {
  const text = line.replace(/^#+\s*/, '').replace(/[:\s_*=-]+$/, '');
  if (text.length > 48 || /[\d@.;]/.test(text)) return null;
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0 || words.length > 6) return null;
  // Mid-sentence words are lower case; headings are not.
  if (!/^[\p{Lu}#]/u.test(line.trim())) return null;
  const phrase = words.join(' ');
  if (
    /^(?:work|employment|career|professional) (?:history|background)$/.test(
      phrase,
    )
  ) {
    return 'experience';
  }
  if (/^(?:professional )?training$/.test(phrase)) return 'certifications';
  if (
    /^(?:academic|educational) (?:background|history|record|profile|details)$/.test(
      phrase,
    )
  ) {
    return 'education';
  }
  const known = HEADINGS.find(([, names]) => {
    const list = names.split(' ');
    return words.some((word) => list.includes(word));
  });
  if (!known) return null;
  const all = new Set(HEADINGS.flatMap(([, names]) => names.split(' ')));
  return words.every((word) => all.has(word) || BESIDE_HEADINGS.has(word))
    ? known[0]
    : null;
}

export const isHeading = (line: string): boolean => readHeading(line) !== null;
