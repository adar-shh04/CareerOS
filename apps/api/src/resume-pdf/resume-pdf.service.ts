import { spawn } from 'node:child_process';
import {
  chmod,
  chown,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';

import { explainLatexLog, prepareLatex } from './latex-source';

const TIME_LIMIT_MS = 45_000;
const MAX_WAITING = 8;
/** Linux "nobody": owns nothing, so it can read none of the server's secrets. */
const NOBODY = 65534;
/** Memory in KB, and file size in 512-byte blocks. A resume needs about 30 MB. */
const LIMITS = 'ulimit -v 400000 -f 20480; exec "$@"';

/**
 * Turns LaTeX into a PDF with pdfLaTeX.
 *
 * The LaTeX is whatever someone typed or imported, and LaTeX is a programming
 * language, so it is treated as untrusted: it cannot run commands, sees none of
 * the server's settings, is limited in memory, file size and time, and runs as
 * a user that owns nothing. LaTeX itself no longer stops documents from reading
 * files (since TeX Live 2026), so that last part is what protects the server's
 * files; the Dockerfile closes /app to that user.
 */
@Injectable()
export class ResumePdfService {
  private readonly logger = new Logger(ResumePdfService.name);
  private last: Promise<unknown> = Promise.resolve();
  private waiting = 0;

  /** One at a time: the free server has little memory, and each takes a second. */
  async create(latexSource: string): Promise<Buffer> {
    if (this.waiting >= MAX_WAITING) {
      throw new ServiceUnavailableException(
        'Several PDFs are being made right now. Try again in a moment.',
      );
    }
    this.waiting += 1;
    const turn = this.last.then(() => this.compile(latexSource));
    this.last = turn.catch(() => undefined);
    try {
      return await turn;
    } finally {
      this.waiting -= 1;
    }
  }

  private async compile(latexSource: string): Promise<Buffer> {
    if (process.env.NODE_ENV === 'production' && !isRoot()) {
      this.logger.error(
        'PDF export is off: only a server started as root (as in Docker) can run LaTeX as a user without access to its files.',
      );
      throw notInstalled();
    }
    const folder = await mkdtemp(join(tmpdir(), 'resume-'));
    try {
      const file = join(folder, 'resume.tex');
      await writeFile(file, prepareLatex(latexSource), 'utf8');
      if (isRoot()) {
        await chown(folder, NOBODY, NOBODY);
        await chmod(file, 0o444);
      }

      let log = await this.run(folder);
      if (/Rerun to get|Rerun LaTeX/.test(log)) log = await this.run(folder);

      const problem = explainLatexLog(log);
      if (problem) throw new UnprocessableEntityException(problem);
      const pdf = await readFile(join(folder, 'resume.pdf')).catch(() => null);
      if (!pdf?.length) {
        throw new UnprocessableEntityException(
          'This LaTeX does not produce a page.',
        );
      }
      return pdf;
    } finally {
      await rm(folder, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  /** Runs pdfLaTeX once and returns its log. */
  private async run(folder: string): Promise<string> {
    const command = latexCommand();
    const args = ['-interaction=nonstopmode', '-no-shell-escape', 'resume.tex'];
    const limited = process.platform === 'linux';

    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        limited ? '/bin/sh' : command,
        limited ? ['-c', LIMITS, 'sh', command, ...args] : args,
        {
          cwd: folder,
          stdio: 'ignore',
          // Nothing from the server's own environment except where programs are.
          env: {
            ...pick('PATH', 'SystemRoot'),
            HOME: folder,
            TMPDIR: folder,
            TEMP: folder,
            max_print_line: '1000',
            openout_any: 'p',
          },
          ...(isRoot() ? { uid: NOBODY, gid: NOBODY } : {}),
        },
      );
      let tooSlow = false;
      const timer = setTimeout(() => {
        tooSlow = true;
        child.kill('SIGKILL');
      }, TIME_LIMIT_MS);
      child.on('error', (error: NodeJS.ErrnoException) => {
        clearTimeout(timer);
        reject(error.code === 'ENOENT' ? notInstalled() : error);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (tooSlow) {
          reject(
            new UnprocessableEntityException(
              'This LaTeX took too long to turn into a PDF. Look for something that repeats forever.',
            ),
          );
        } else if (code === 127) {
          reject(notInstalled());
        } else {
          resolve();
        }
      });
    });

    const log = await readFile(join(folder, 'resume.log'), 'utf8').catch(
      () => null,
    );
    if (log === null) {
      this.logger.warn('pdfLaTeX stopped without writing a log.');
      throw new UnprocessableEntityException(
        "This LaTeX couldn't be turned into a PDF.",
      );
    }
    return log;
  }
}

function pick(...names: string[]): Record<string, string | undefined> {
  return Object.fromEntries(names.map((name) => [name, process.env[name]]));
}

function latexCommand(): string {
  const chosen = process.env.PDFLATEX_PATH?.trim() ?? '';
  return chosen === '' ? 'pdflatex' : chosen;
}

function isRoot(): boolean {
  return process.getuid?.() === 0;
}

function notInstalled(): ServiceUnavailableException {
  return new ServiceUnavailableException(
    "PDF export isn't set up on this server. Install LaTeX (TinyTeX) or run CareerOS with Docker.",
  );
}
