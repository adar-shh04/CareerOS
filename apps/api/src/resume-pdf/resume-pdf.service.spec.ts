import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  generateLatexFromProfile,
  type MasterCareerProfile,
} from '@repo/types';

import { ResumePdfService } from './resume-pdf.service';

/** These make real PDFs, so they need LaTeX; the API's Docker image has it. */
const hasLatex =
  spawnSync(process.env.PDFLATEX_PATH ?? 'pdflatex', ['--version']).status ===
  0;
const withLatex = hasLatex ? describe : describe.skip;

const page = (body: string, preamble = '') =>
  `\\documentclass{article}\n${preamble}\n\\begin{document}\n${body}\n\\end{document}\n`;

const nurse = {
  version: 1,
  identity: {
    fullName: 'Zoë Müller-O’Neill',
    headline: 'Nurse — 8 years “on the ward”, 50% nights & R&D',
    email: 'zoe_m@example.com',
    location: 'Pune, India',
  },
  links: [{ id: 'l', label: 'Portfolio', url: 'https://example.com/a_b#c' }],
  experiences: [
    {
      id: 'e',
      company: 'St. Mary’s',
      title: 'Nurse',
      startDate: '2020',
      current: true,
      bullets: ['Saved ₹2 lakh / €300 a month → no complaints ✓'],
    },
  ],
  projects: [{ id: 'p', name: 'Triage', description: 'Form redesign' }],
  skills: [{ id: 's', name: 'C#' }],
  education: [{ id: 'd', institution: 'AFMC', degree: 'BSc' }],
  certifications: [{ id: 'c', name: 'BLS', issuer: 'AHA' }],
  achievements: [],
} as unknown as MasterCareerProfile;

describe('ResumePdfService without LaTeX', () => {
  const before = process.env.PDFLATEX_PATH;
  afterEach(() => {
    if (before === undefined) delete process.env.PDFLATEX_PATH;
    else process.env.PDFLATEX_PATH = before;
  });

  it('says that PDF export is not set up', async () => {
    process.env.PDFLATEX_PATH = 'no-such-latex-program';
    await expect(new ResumePdfService().create(page('Hi'))).rejects.toThrow(
      "PDF export isn't set up on this server",
    );
  });
});

withLatex('ResumePdfService', () => {
  jest.setTimeout(120_000);
  const service = new ResumePdfService();

  it('makes a PDF of a generated resume, special characters included', async () => {
    const pdf = await service.create(generateLatexFromProfile(nurse));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(10_000);
  });

  it('handles several at once and leaves nothing behind', async () => {
    const pdfs = await Promise.all(
      ['one', 'two', 'three'].map((text) => service.create(page(text))),
    );
    expect(pdfs.every((pdf) => pdf.length > 0)).toBe(true);
    expect(
      readdirSync(tmpdir()).filter((name) => name.startsWith('resume-')),
    ).toEqual([]);
  });

  it('refuses rather than dropping letters it cannot print', async () => {
    await expect(service.create(page('नमन'))).rejects.toThrow(
      "can't show these characters",
    );
  });

  it('keeps working after a failed resume', async () => {
    await expect(service.create(page('\\oops'))).rejects.toThrow('on line 4');
    await expect(service.create(page('fine'))).resolves.toBeDefined();
  });

  // Only where the server can hand LaTeX to a user without access: in Docker.
  const asRoot = process.getuid?.() === 0 ? it : it.skip;
  asRoot.each([
    ["the server's code and settings", join(process.cwd(), 'package.json')],
    ["the server process's settings", `/proc/${String(process.pid)}/environ`],
    ['the first process’s settings', '/proc/1/environ'],
  ])('cannot read %s', async (_what, file) => {
    // An unknown command makes it fail if the file can be opened.
    const probe = (path: string) =>
      page(`\\newread\\f\\openin\\f=${path} \\ifeof\\f shut\\else\\oops\\fi`);
    await expect(service.create(probe('resume.tex'))).rejects.toThrow(
      'mistake',
    );
    await expect(service.create(probe(file))).resolves.toBeDefined();
  });

  it('cannot run commands', async () => {
    const attack =
      '\\immediate\\write18{echo hacked > ran.txt}\\IfFileExists{ran.txt}{\\oops}{safe}';
    await expect(service.create(page(attack))).resolves.toBeDefined();
    await expect(
      service.create(page('\\input{|"echo hacked"}')),
    ).rejects.toThrow();
  });

  it('stops LaTeX that never ends', async () => {
    await expect(service.create(page('\\def\\x{\\x}\\x'))).rejects.toThrow(
      'took too long',
    );
  });

  it('stops LaTeX that eats memory or disk', async () => {
    await expect(
      service.create(
        page(
          '\\newwrite\\f\\immediate\\openout\\f=big.txt \\def\\x{\\immediate\\write\\f{aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa}\\x}\\x',
        ),
      ),
    ).rejects.toThrow();
  });
});
