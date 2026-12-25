import type { LeftOutReason } from '@repo/types';

import { COUNTRY_CODES, countryName, isInCity, readPlaces } from './places';
import {
  findProfessionSkills,
  isWantedWork,
  professionsOf,
} from './professions';
import {
  isRightLevel,
  type JobFacts,
  judge,
  type SearchWishes,
  statedCountries,
  yearsAsked,
} from './suitability';

const pharmacist: SearchWishes = {
  homeCountry: 'IN',
  countries: [{ code: 'IN', needsVisa: false }],
  cities: [],
  remote: 'yes',
  roles: ['Pharmacist'],
  level: 'mid',
};

const job = (facts: Partial<JobFacts>): JobFacts => ({
  title: 'Pharmacist',
  location: '',
  description: '',
  isRemote: false,
  countries: [],
  worldwide: false,
  ...facts,
});

const verdict = (facts: Partial<JobFacts>, wishes = pharmacist) => {
  const result = judge(job(facts), wishes);
  return result.suitable ? 'suitable' : result.reason;
};

describe('where someone can work', () => {
  const cases: [string, Partial<JobFacts>, 'suitable' | LeftOutReason][] = [
    [
      'a pharmacy job in Austria',
      { location: 'Vienna, Austria', countries: ['AT'] },
      'other_country',
    ],
    [
      'a pharmacy job in India',
      { location: 'Pune, India', countries: ['IN'] },
      'suitable',
    ],
    [
      'a remote job only Austrians may apply to',
      { isRemote: true, countries: ['AT'] },
      'remote_other_country',
    ],
    [
      'a remote job open to India among others',
      { isRemote: true, countries: ['DE', 'IN'] },
      'suitable',
    ],
    [
      'a remote job open to everyone',
      { isRemote: true, worldwide: true },
      'suitable',
    ],
    [
      'a "worldwide" job whose description says US only',
      {
        isRemote: true,
        worldwide: true,
        description: 'Fully remote. You must be based in the United States.',
      },
      'remote_other_country',
    ],
    [
      'a "worldwide" job that wants US work authorisation',
      {
        isRemote: true,
        worldwide: true,
        description: 'Applicants must be legally authorized to work in the US.',
      },
      'remote_other_country',
    ],
    [
      'a "worldwide" job whose title says Europe',
      { title: 'Pharmacist (remote, Europe)', isRemote: true, worldwide: true },
      'remote_other_country',
    ],
    [
      'a remote job that doesn’t say who may apply',
      { isRemote: true },
      'location_unclear',
    ],
    ['a job that doesn’t say where it is', {}, 'location_unclear'],
  ];
  it.each(cases)('%s', (_name, facts, expected) => {
    expect(verdict(facts)).toBe(expected);
  });

  it('follows the remote choice', () => {
    const remote = { isRemote: true, worldwide: true };
    const onSite = { location: 'Pune', countries: ['IN'] };
    expect(verdict(remote, { ...pharmacist, remote: 'no' })).toBe(
      'remote_not_wanted',
    );
    expect(verdict(onSite, { ...pharmacist, remote: 'only' })).toBe(
      'not_remote',
    );
  });

  it('keeps jobs abroad that may sponsor a visa and flags them', () => {
    const wishes: SearchWishes = {
      ...pharmacist,
      countries: [
        { code: 'IN', needsVisa: false },
        { code: 'DE', needsVisa: true },
      ],
    };
    const inGermany = { location: 'Berlin', countries: ['DE'] };
    expect(judge(job(inGermany), wishes)).toEqual({
      suitable: true,
      needsVisa: true,
    });
    expect(
      verdict(
        {
          ...inGermany,
          description: 'We are unable to offer visa sponsorship for this role.',
        },
        wishes,
      ),
    ).toBe('no_visa');
    // Living in India, a remote job for people in Germany is still closed.
    expect(verdict({ isRemote: true, countries: ['DE'] }, wishes)).toBe(
      'remote_other_country',
    );
  });

  it('holds on-site jobs at home to the chosen cities, by any name', () => {
    const wishes = { ...pharmacist, cities: ['Bangalore'] };
    const inIndia = (location: string) =>
      verdict({ location, countries: ['IN'] }, wishes);
    expect(inIndia('Bengaluru, Karnataka, India')).toBe('suitable');
    expect(inIndia('Pune, Maharashtra, India')).toBe('other_city');
  });
});

describe('reading places', () => {
  it.each([
    ['Pune, Maharashtra, India', ['IN']],
    ['Bengaluru', ['IN']],
    ['New York, NY', ['US']],
    ['Springfield, IL 62701', ['US']],
    ['Santa Fe, New Mexico', ['US']],
    ['Atlanta, Georgia', ['US']],
    ['Tbilisi, Georgia', ['GE']],
    ['Remote - UK or Ireland', ['GB', 'IE']],
    ['US Only', ['US']],
    ['Vienna, Austria', ['AT']],
    ['London, United Kingdom', ['GB']],
    ['Join us in the office', []],
    ['', []],
  ])('%s', (text, countries) => {
    expect(readPlaces(text)).toEqual({ countries, worldwide: false });
  });

  it('knows regions, and worldwide only when no country is named', () => {
    expect(readPlaces('Remote, Europe').countries).not.toContain('IN');
    expect(readPlaces('APAC').countries).toContain('IN');
    expect(readPlaces('Anywhere in the world')).toEqual({
      countries: [],
      worldwide: true,
    });
    expect(readPlaces('Anywhere in the US')).toEqual({
      countries: ['US'],
      worldwide: false,
    });
  });

  it('reads the name of every country it offers', () => {
    const unreadable = COUNTRY_CODES.filter(
      (code) =>
        !readPlaces(`Capital, ${countryName(code)}`).countries.includes(code),
    );
    expect(unreadable).toEqual([]);
  });

  it('matches whole city names', () => {
    expect(isInCity('Punee', 'Pune')).toBe(false);
    expect(isInCity('Gurugram, Haryana', 'Delhi')).toBe(true);
  });

  it('only reads who may apply from sentences about that', () => {
    expect(
      statedCountries('We have customers in the United States and Germany.'),
    ).toEqual([]);
    expect(statedCountries('This role is US only.')).toEqual(['US']);
  });
});

describe('the work asked for', () => {
  it.each([
    ['Staff Nurse - ICU', 'Registered Nurse', true],
    ['Nurse Recruiter', 'Registered Nurse', false],
    ['Senior Resident - Paediatrics', 'Doctor', true],
    ['Legal Associate', 'Lawyer', true],
    ['PGT Mathematics Teacher', 'High School Teacher', true],
    ['Teacher Training Sales Manager', 'Teacher', false],
    ['Full Stack Developer', 'Software Engineer', true],
    ['Civil Site Engineer', 'Software Engineer', false],
    ['Software Architect', 'Architect', false],
    ['Pharma Sales Executive', 'Pharmacist', false],
    ['Project Engineer, Civil', 'Civil Engineer', true],
    ['Employment Counsel', 'Lawyer', true],
    ['Beekeeper', 'Beekeeper', true],
    ['Zoo Keeper', 'Beekeeper', false],
  ])('%s for someone looking for %s: %s', (title, role, expected) => {
    expect(isWantedWork(title, [role])).toBe(expected);
  });

  it('finds skills outside tech, and abbreviations only in capitals', () => {
    expect(
      findProfessionSkills('B.Ed required. Lesson planning; cbt optional'),
    ).toEqual(expect.arrayContaining(['B.Ed', 'Lesson Planning']));
    expect(findProfessionSkills('cbt')).toEqual([]);
    expect(findProfessionSkills('CBT')).toEqual(['CBT']);
  });

  it('knows one kind of work from another', () => {
    expect(professionsOf('Physiotherapist')).toEqual(['allied health']);
  });
});

describe('experience', () => {
  it.each([
    ['Minimum 3 years of experience', 3],
    ['Experience: 2-4 yrs', 2],
    ['25 years of history. 1+ years experience needed', 1],
    ['Candidates aged 18 to 40 years with experience', undefined],
    ['Up to 5 years of experience', undefined],
    ['No figure here', undefined],
  ])('%s', (text, years) => {
    expect(yearsAsked(text)).toBe(years);
  });

  it('leaves out jobs for people with much more or less', () => {
    const right = (
      title: string,
      level: SearchWishes['level'],
      roles = ['Teacher'],
    ) => isRightLevel({ title, description: '' }, { level, roles });
    expect(right('Senior Teacher', 'entry')).toBe(false);
    expect(right('Senior Resident', 'entry', ['Doctor'])).toBe(true);
    expect(right('Store Manager', 'entry', ['Store Manager'])).toBe(true);
    expect(right('Teaching Intern', 'senior')).toBe(false);
  });
});
