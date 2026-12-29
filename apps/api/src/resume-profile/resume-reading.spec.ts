import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { layOutWord } from './docx-layout';
import { latexToText } from './latex-to-text';
import { layOutPages, type PdfPiece } from './pdf-layout';
import { findDates, toYearMonth } from './resume-dates';
import { type ReadResume, readResumeText } from './resume-text';

/**
 * 18 made-up people in 18 layouts: 14 PDFs (as the words and positions the PDF
 * library reports), two Word files and two LaTeX sources. Every field has a
 * known right answer, and every one must be right.
 */
interface Sample {
  layout: string;
  pages?: PdfPiece[][];
  html?: string;
  tex?: string;
  person: {
    name: string;
    email: string;
    phone: string;
    location: string;
    jobs: {
      title: string;
      company: string;
      startDate: string;
      endDate: string | null;
      bullets: string[];
    }[];
    education: {
      institution: string;
      degree: string;
      startDate: string;
      endDate: string;
    }[];
    projects: { name: string; bullets: string[] }[];
    skills: string[];
    certifications: string[];
  };
}

const samples = JSON.parse(
  readFileSync(join(__dirname, '../../test/resumes/resumes.json'), 'utf8'),
) as Sample[];

function read(sample: Sample): ReadResume {
  if (sample.pages) return readResumeText(layOutPages(sample.pages), true);
  if (sample.html) return readResumeText(layOutWord(sample.html), true);
  return readResumeText(latexToText(sample.tex ?? ''), true);
}

const plain = (text: string | undefined) =>
  (text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

describe('reading a resume', () => {
  it.each(samples.map((sample) => [sample.layout, sample] as const))(
    'gets every field right in layout %s',
    (_layout, sample) => {
      const { person } = sample;
      const resume = read(sample);

      expect(resume.identity.fullName.toLowerCase()).toBe(
        person.name.toLowerCase(),
      );
      expect(resume.identity.email).toBe(person.email);
      expect(resume.identity.location).toBe(person.location);
      expect(
        resume.links?.map((link) => link.url.replace(/\D/g, '')),
      ).toContain(person.phone.replace(/\D/g, ''));

      expect(
        resume.experiences?.map((job) => ({
          title: plain(job.title),
          company: plain(job.company),
          startDate: job.startDate,
          endDate: job.current ? null : job.endDate,
          bullets: job.bullets?.map(plain),
        })),
      ).toEqual(person.jobs);
      expect(
        resume.education?.map((study) => ({
          institution: plain(study.institution),
          degree: plain(study.degree),
          startDate: study.startDate,
          endDate: study.endDate,
        })),
      ).toEqual(person.education);
      expect(
        resume.projects?.map((project) => ({
          name: plain(project.name),
          bullets: project.bullets?.map(plain),
        })),
      ).toEqual(person.projects);
      expect(resume.skills?.map((skill) => skill.name).sort()).toEqual(
        [...person.skills].sort(),
      );
      expect(resume.certifications?.map((one) => plain(one.name))).toEqual(
        person.certifications,
      );
    },
  );

  it.each(['nurse', 'lawyer', 'teacher', 'engineer'])(
    'reads the plain-text resume of a %s',
    (who) => {
      const resume = readResumeText(
        readFileSync(join(__dirname, `../../test/resumes/${who}.txt`), 'utf8'),
      );
      expect({ ...resume, ...withoutIds(resume) }).toMatchSnapshot();
    },
  );

  it('makes nothing up from an empty or unrelated text', () => {
    const resume = readResumeText('hello');
    expect(resume.identity.headline).toBeUndefined();
    expect(resume.experiences).toEqual([]);
    expect(resume.skills).toEqual([]);
  });
});

function withoutIds(resume: ReadResume) {
  return JSON.parse(
    JSON.stringify(resume, (key, value: unknown) =>
      key === 'id' ? undefined : value,
    ),
  ) as ReadResume;
}

describe('dates on resumes', () => {
  it.each([
    ['June 2021', '2021-06'],
    ['Sept. 2019', '2019-09'],
    ['06/2021', '2021-06'],
    ['2021-06', '2021-06'],
    ['2021', '2021'],
    ['soon', undefined],
  ])('reads %s', (text, expected) => {
    expect(toYearMonth(text)).toBe(expected);
  });

  it('finds a stretch of time and what is left of the line', () => {
    expect(findDates('Nurse (Mar 2020 – Present)')).toEqual(
      expect.objectContaining({ startDate: '2020-03', current: true }),
    );
    expect(findDates('Led 12 people')).toBeNull();
  });
});
