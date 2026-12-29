import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

import { AiCapabilityService } from '../byok/ai-capability.service';
import { ByokService } from '../byok/byok.service';
import { layOutWord } from './docx-layout';
import { latexToText } from './latex-to-text';
import { layOutPages, type PdfPiece } from './pdf-layout';
import { toYearMonth } from './resume-dates';
import { type ReadResume, readResumeText } from './resume-text';

const MOST_LETTERS = 60_000;
const MOST_LINES = 2_000;
const LONGEST_LINE = 3_000;
const MOST_PIECES = 4_000;

@Injectable()
export class ResumeParserService {
  private readonly logger = new Logger(ResumeParserService.name);

  constructor(
    private readonly byokService: ByokService,
    @Optional()
    private readonly aiCapabilityService?: AiCapabilityService,
  ) {}

  /**
   * Parse raw resume text into a normalized MasterCareerProfileInput.
   * If an AI capability is available (BYOK or platform), it uses AI;
   * otherwise it falls back to the deterministic heuristic parser.
   */
  async parse(
    workspaceId: string,
    resumeText: string,
    laidOut = false,
  ): Promise<ReadResume> {
    this.logger.log(`Parsing resume for workspace: ${workspaceId}`);

    if (this.aiCapabilityService) {
      const cap = await this.aiCapabilityService.resolveCapability(workspaceId);
      if (cap.available) {
        try {
          this.logger.log(
            `Using AI capability '${String(cap.provider)}' for resume parsing.`,
          );
          const completion = await this.aiCapabilityService.generateCompletion(
            workspaceId,
            {
              systemPrompt: this.getSystemPrompt(),
              userPrompt: `Parse this resume text:\n\n${resumeText}`,
              temperature: 0.1,
              jsonMode: true,
            },
          );

          if (completion.available && completion.text) {
            const parsed = this.parseAndValidateAiOutput(completion.text);
            if (parsed) {
              return parsed;
            }
            this.logger.warn(
              'AI resume parsing response failed schema validation. Falling back to heuristics.',
            );
          } else {
            this.logger.warn(
              `AI resume parser unavailable (${completion.failureReason ?? 'unknown'}). Falling back to heuristics.`,
            );
          }
        } catch (err) {
          this.logger.error(
            `AI resume parsing failed: ${err instanceof Error ? err.message : String(err)}. Falling back to heuristics.`,
          );
        }
      }
    }

    this.logger.log('Using fallback heuristic resume parser.');
    return this.parseWithHeuristics(resumeText, laidOut);
  }

  parseAndValidateAiOutput(text: string): ReadResume | null {
    try {
      const cleanJson = text
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(cleanJson) as unknown;
      if (typeof parsed !== 'object' || parsed === null) {
        return null;
      }

      const obj = parsed as Record<string, unknown>;
      if (!obj.identity || typeof obj.identity !== 'object') {
        return null;
      }

      return this.normalizeParsedJson(obj as Partial<ReadResume>);
    } catch {
      return null;
    }
  }

  /**
   * Extract text from a file buffer (.pdf, .docx, .txt, .md, .json) and parse into MasterCareerProfileInput.
   */
  async parseFile(
    workspaceId: string,
    buffer: Buffer,
    mimeType?: string,
    fileName?: string,
  ): Promise<ReadResume> {
    const text = await this.extractTextFromFile(buffer, mimeType, fileName);

    // If JSON file, check if it's already a structured MasterCareerProfileInput
    if (
      fileName?.toLowerCase().endsWith('.json') ||
      mimeType?.includes('json')
    ) {
      try {
        const parsed = JSON.parse(text) as unknown;
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          ('identity' in parsed ||
            'skills' in parsed ||
            'experiences' in parsed)
        ) {
          return this.normalizeParsedJson(parsed as Partial<ReadResume>);
        }
      } catch {
        // Fallback to regular text parsing
      }
    }

    const keepsLayout =
      /\.(?:pdf|docx)$/i.test(fileName ?? '') ||
      /pdf|wordprocessingml/i.test(mimeType ?? '');
    return this.parse(workspaceId, text, keepsLayout);
  }

  /**
   * Safe text extractor for PDF, DOCX, Markdown, Text, and JSON.
   */
  async extractTextFromFile(
    buffer: Buffer,
    mimeType?: string,
    fileName?: string,
  ): Promise<string> {
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (buffer.length > MAX_SIZE) {
      throw new BadRequestException('File size exceeds the 10MB limit.');
    }

    const lowerName = fileName?.toLowerCase() ?? '';
    const lowerMime = mimeType?.toLowerCase() ?? '';

    // PDF
    if (lowerName.endsWith('.pdf') || lowerMime === 'application/pdf') {
      try {
        const parser = new PDFParse({
          data: new Uint8Array(buffer),
          verbosity: 0,
        });
        const text = layOutPages(await readPdfPieces(parser));
        if (text.trim().length === 0) {
          throw new BadRequestException(
            'Could not extract text from the PDF file.',
          );
        }
        return text;
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException(
          `Failed to parse PDF document: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    // DOCX
    if (
      lowerName.endsWith('.docx') ||
      lowerMime ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      try {
        const text = layOutWord(
          (await mammoth.convertToHtml({ buffer })).value,
        );
        if (text.trim().length === 0) {
          throw new BadRequestException(
            'Could not extract text from the DOCX file.',
          );
        }
        return text;
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException(
          `Failed to parse DOCX document: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    // Plain text / Markdown / JSON
    if (
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.json') ||
      lowerMime.includes('text') ||
      lowerMime.includes('json')
    ) {
      const text = buffer.toString('utf-8');
      if (!text.trim()) {
        throw new BadRequestException('File is empty.');
      }
      return text;
    }

    // Fallback: try UTF-8 decoding if not binary
    try {
      const text = buffer.toString('utf-8');
      if (
        text &&
        text.trim().length > 0 &&
        // eslint-disable-next-line no-control-regex
        !/[\x00-\x08\x0E-\x1F]/.test(text.slice(0, 100))
      ) {
        return text;
      }
    } catch {
      // ignore
    }

    throw new BadRequestException(
      'Unsupported file format. Please upload a PDF (.pdf), Word document (.docx), Text (.txt), Markdown (.md), or JSON (.json) file.',
    );
  }

  private normalizeParsedJson(input: Partial<ReadResume>): ReadResume {
    const withIds = <T extends { id?: string }>(items: T[] | undefined) =>
      (Array.isArray(items) ? items : []).map((item) => ({
        ...item,
        id: item.id?.trim() ?? randomUUID(),
      }));
    const dated = <T extends { startDate?: string; endDate?: string }>(
      item: T,
    ) => ({
      ...item,
      startDate: toYearMonth(item.startDate) ?? item.startDate,
      endDate: toYearMonth(item.endDate) ?? item.endDate,
    });
    return {
      identity: {
        fullName: input.identity?.fullName ?? '',
        headline: input.identity?.headline,
        email: input.identity?.email,
        location: input.identity?.location,
      },
      ...(typeof input.summary === 'string' && input.summary.trim()
        ? { summary: input.summary.trim().slice(0, 1200) }
        : {}),
      skills: withIds(input.skills),
      experiences: withIds(input.experiences).map((job) => ({
        ...dated(job),
        current: job.current ?? false,
        bullets: job.bullets ?? [],
      })),
      education: withIds(input.education).map(dated),
      projects: withIds(input.projects).map((project) => ({
        ...project,
        bullets: project.bullets ?? [],
      })),
      certifications: withIds(input.certifications),
      achievements: withIds(input.achievements),
      publications: withIds(input.publications),
      links: withIds(input.links),
    };
  }

  private getSystemPrompt(): string {
    return `You are an expert resume parser. Parse raw resume text and return a JSON object that strictly adheres to the following MasterCareerProfileInput TypeScript interface:

interface MasterCareerProfileInput {
  identity: {
    fullName: string;
    headline?: string;
    location?: string;
    email?: string;
  };
  summary?: string; // the resume's own opening paragraph, word for word
  education?: Array<{
    id: string; // generate a random UUID
    institution: string;
    degree?: string;
    fieldOfStudy?: string;
    startDate?: string;
    endDate?: string;
    highlights?: string[];
  }>;
  experiences?: Array<{
    id: string; // generate a random UUID
    company: string;
    title: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    current?: boolean;
    bullets?: string[];
    technologies?: string[];
  }>;
  projects?: Array<{
    id: string; // generate a random UUID
    name: string;
    description?: string;
    url?: string;
    repositoryUrl?: string;
    bullets?: string[];
    technologies?: string[];
  }>;
  skills?: Array<{
    id: string; // generate a random UUID
    name: string;
    category?: string;
    proficiency?: "foundational" | "working" | "advanced" | "expert";
  }>;
  certifications?: Array<{
    id: string; // generate a random UUID
    name: string;
    issuer?: string;
    issueDate?: string;
    expirationDate?: string;
    credentialUrl?: string;
  }>;
  links?: Array<{
    id: string; // generate a random UUID
    label: string;
    url: string;
  }>;
}

IMPORTANT:
1. For every element in education, experiences, projects, skills, certifications, links, you MUST generate and provide a valid random UUID for the "id" field.
2. Write dates as YYYY-MM, or YYYY when only the year is given.
3. Never invent anything: leave out whatever the resume does not say.
4. Return ONLY valid JSON, no explanations.`;
  }

  private parseWithHeuristics(text: string, laidOut: boolean): ReadResume {
    // A resume is a few thousand letters; anything vast is not one.
    text = text
      .slice(0, MOST_LETTERS)
      .split('\n')
      .slice(0, MOST_LINES)
      .map((line) => line.slice(0, LONGEST_LINE))
      .join('\n');
    const isLatex =
      text.includes('\\documentclass') ||
      text.includes('\\begin{document}') ||
      text.includes('\\header{');
    return isLatex
      ? readResumeText(latexToText(text), true)
      : readResumeText(text, laidOut);
  }
}

/** Every word of the PDF with its place on the page. */
export async function readPdfPieces(parser: PDFParse): Promise<PdfPiece[][]> {
  // `load` gives the pdf.js document; the library's own text drops positions.
  const pdf = await (
    parser as unknown as { load(): Promise<PdfDocument> }
  ).load();
  const pages: PdfPiece[][] = [];
  for (let number = 1; number <= Math.min(pdf.numPages, 12); number += 1) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    pages.push(
      items.slice(0, MOST_PIECES).flatMap((item, index): PdfPiece[] =>
        item.str === undefined || !item.transform
          ? []
          : [
              {
                text: item.str,
                x: item.transform[4],
                y: item.transform[5],
                width: item.width ?? 0,
                size: item.height ?? 0,
                font: item.fontName,
                flows:
                  items[index - 1]?.hasEOL === true &&
                  Boolean(items[index - 1]?.str),
              },
            ],
      ),
    );
  }
  return pages;
}

interface PdfDocument {
  numPages: number;
  getPage(number: number): Promise<{
    getTextContent(): Promise<{
      items: {
        str?: string;
        transform?: number[];
        width?: number;
        height?: number;
        fontName?: string;
        hasEOL?: boolean;
      }[];
    }>;
  }>;
}
