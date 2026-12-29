import { BadRequestException } from '@nestjs/common';
import mammoth from 'mammoth';

import type { AiCapabilityService } from '../byok/ai-capability.service';
import type { ByokService } from '../byok/byok.service';
import { ResumeParserService } from './resume-parser.service';

// pdf-parse v2 is dynamically imported. Mock the module so the dynamic
// import resolves to our controllable PDFParse class mock.
const mockLoad = jest.fn();
jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    load: mockLoad,
  })),
}));

jest.mock('mammoth', () => ({
  convertToHtml: jest.fn(),
}));

describe('ResumeParserService', () => {
  let service: ResumeParserService;
  let mockByokService: {
    getDecryptedKey: jest.Mock;
  };
  let mockAiCapabilityService: {
    resolveCapability: jest.Mock;
    generateCompletion: jest.Mock;
  };

  const workspaceId = 'ws-test-123';

  beforeEach(() => {
    jest.clearAllMocks();
    mockByokService = {
      getDecryptedKey: jest.fn().mockRejectedValue(new Error('No key')),
    };
    mockAiCapabilityService = {
      resolveCapability: jest.fn().mockResolvedValue({ available: false }),
      generateCompletion: jest.fn().mockResolvedValue({ available: false }),
    };
    service = new ResumeParserService(
      mockByokService as unknown as ByokService,
      mockAiCapabilityService as unknown as AiCapabilityService,
    );
  });

  describe('extractTextFromFile', () => {
    it('extracts text from plain text buffer (.txt)', async () => {
      const buffer = Buffer.from(
        'John Doe\njohn@example.com\nSkills: TypeScript, React',
      );
      const text = await service.extractTextFromFile(
        buffer,
        'text/plain',
        'resume.txt',
      );
      expect(text).toContain('John Doe');
      expect(text).toContain('TypeScript');
    });

    it('extracts text from Markdown buffer (.md)', async () => {
      const buffer = Buffer.from(
        '# Jane Smith\n\n## Experience\n- Software Engineer at Acme',
      );
      const text = await service.extractTextFromFile(
        buffer,
        'text/markdown',
        'resume.md',
      );
      expect(text).toContain('Jane Smith');
      expect(text).toContain('Software Engineer');
    });

    it('extracts text from JSON buffer (.json)', async () => {
      const jsonContent = JSON.stringify({
        identity: { fullName: 'Alex Rivera' },
        skills: [{ name: 'NestJS' }],
      });
      const buffer = Buffer.from(jsonContent);
      const text = await service.extractTextFromFile(
        buffer,
        'application/json',
        'resume.json',
      );
      expect(text).toContain('Alex Rivera');
    });

    it('extracts text from PDF buffer (.pdf) via pdf-parse v2', async () => {
      const mockPdfText = 'Alice Wong\nSenior Developer\nSkills: Python, Go';
      const items = mockPdfText.split('\n').map((str, line) => ({
        str,
        transform: [1, 0, 0, 1, 40, 700 - line * 14],
        width: str.length * 5,
        height: 10,
      }));
      mockLoad.mockResolvedValue({
        numPages: 1,
        getPage: () =>
          Promise.resolve({ getTextContent: () => Promise.resolve({ items }) }),
      });

      const buffer = Buffer.from('%PDF-1.4 mock pdf content');
      const text = await service.extractTextFromFile(
        buffer,
        'application/pdf',
        'resume.pdf',
      );
      expect(mockLoad).toHaveBeenCalled();
      expect(text).toBe(mockPdfText);
    });

    it('extracts text from DOCX buffer (.docx) via mammoth', async () => {
      const mockDocxText =
        'Bob Taylor\nTech Lead\nExperience: Lead Architect at Globex';
      (mammoth.convertToHtml as unknown as jest.Mock).mockResolvedValue({
        value: mockDocxText
          .split('\n')
          .map((line) => `<p>${line}</p>`)
          .join(''),
      });

      const buffer = Buffer.from('PK mock docx zip binary');
      const text = await service.extractTextFromFile(
        buffer,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'resume.docx',
      );
      expect(mammoth.convertToHtml).toHaveBeenCalledWith({ buffer });
      expect(text).toBe(mockDocxText);
    });

    it('rejects files larger than 10MB', async () => {
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024);
      await expect(
        service.extractTextFromFile(largeBuffer, 'text/plain', 'large.txt'),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects unsupported binary files', async () => {
      const binaryBuffer = Buffer.from([0x00, 0x01, 0x02, 0x03, 0xff, 0xfe]);
      await expect(
        service.extractTextFromFile(
          binaryBuffer,
          'application/octet-stream',
          'unknown.bin',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('extracts text from LaTeX buffer (.tex)', async () => {
      const latexContent = String.raw`\documentclass{article}
\begin{document}
\section{Experience}
Software Engineer at Example Corp
\end{document}`;
      const buffer = Buffer.from(latexContent);
      const text = await service.extractTextFromFile(
        buffer,
        'text/plain',
        'resume.tex',
      );
      expect(text).toContain('Software Engineer');
    });
  });

  describe('parseFile', () => {
    it('parses structured JSON resume directly', async () => {
      const profileJson = JSON.stringify({
        identity: {
          fullName: 'David Miller',
          headline: 'Full Stack Engineer',
          email: 'david@example.com',
        },
        skills: [{ name: 'TypeScript' }, { name: 'Node.js' }],
        experiences: [
          {
            company: 'TechCorp',
            title: 'Staff Engineer',
            bullets: ['Built scalable microservices'],
          },
        ],
      });

      const buffer = Buffer.from(profileJson);
      const result = await service.parseFile(
        workspaceId,
        buffer,
        'application/json',
        'resume.json',
      );

      expect(result.identity.fullName).toBe('David Miller');
      expect(result.identity.email).toBe('david@example.com');
      expect(result.skills).toBeDefined();
      expect(result.skills?.[0]?.name).toBe('TypeScript');
      expect(result.experiences).toHaveLength(1);
    });

    it('parses plain text resume through heuristic pipeline when BYOK is absent', async () => {
      const rawResume = `John Doe
johndoe@example.com

SKILLS
TypeScript, React, PostgreSQL

EXPERIENCE
Senior Engineer at Acme Corp
- Led frontend redesign
`;
      const buffer = Buffer.from(rawResume);
      const result = await service.parseFile(
        workspaceId,
        buffer,
        'text/plain',
        'resume.txt',
      );

      expect(result.identity.fullName).toBe('John Doe');
      expect(result.identity.email).toBe('johndoe@example.com');
      expect(result.skills).toBeDefined();
      expect(result.skills?.length).toBeGreaterThan(0);
    });

    it('parses resume using AI capability when available', async () => {
      mockAiCapabilityService.resolveCapability.mockResolvedValue({
        available: true,
        provider: 'openai',
        source: 'byok',
        apiKey: 'sk-test',
      });
      mockAiCapabilityService.generateCompletion.mockResolvedValue({
        available: true,
        text: JSON.stringify({
          identity: {
            fullName: 'Sarah Connor',
            email: 'sarah@resistance.org',
            headline: 'Systems Defender',
          },
          skills: [{ name: 'Cybersecurity' }, { name: 'Tactical Planning' }],
          experiences: [],
        }),
      });

      const rawResume =
        'Sarah Connor\nsarah@resistance.org\nCybersecurity Specialist';
      const result = await service.parse(workspaceId, rawResume);

      expect(mockAiCapabilityService.generateCompletion).toHaveBeenCalledTimes(
        1,
      );
      expect(result.identity.fullName).toBe('Sarah Connor');
      expect(result.identity.email).toBe('sarah@resistance.org');
      expect(result.skills?.[0]?.name).toBe('Cybersecurity');
    });

    it('handles AI response wrapped in markdown json code fences', async () => {
      mockAiCapabilityService.resolveCapability.mockResolvedValue({
        available: true,
        provider: 'anthropic',
        source: 'byok',
        apiKey: 'sk-ant-test',
      });
      mockAiCapabilityService.generateCompletion.mockResolvedValue({
        available: true,
        text: '```json\n{\n  "identity": {\n    "fullName": "Markdown User",\n    "email": "md@example.com"\n  },\n  "skills": [{"name": "React"}]\n}\n```',
      });

      const result = await service.parse(
        workspaceId,
        'Markdown User\nmd@example.com',
      );
      expect(result.identity.fullName).toBe('Markdown User');
      expect(result.identity.email).toBe('md@example.com');
      expect(result.skills?.[0]?.name).toBe('React');
    });

    it('gracefully falls back to heuristic parser when AI returns malformed JSON', async () => {
      mockAiCapabilityService.resolveCapability.mockResolvedValue({
        available: true,
        provider: 'openai',
        source: 'byok',
        apiKey: 'sk-test',
      });
      mockAiCapabilityService.generateCompletion.mockResolvedValue({
        available: true,
        text: 'This is not valid JSON at all: {broken',
      });

      const rawResume = 'Alice Walker\nalice@example.com\nSkills: Python, Go';
      const result = await service.parse(workspaceId, rawResume);

      // Should not throw, should fall back to heuristic parse
      expect(result).toBeDefined();
      expect(result.identity.fullName).toBe('Alice Walker');
      expect(result.identity.email).toBe('alice@example.com');
    });

    it('gracefully falls back to heuristic parser when AI returns invalid schema (missing identity)', async () => {
      mockAiCapabilityService.resolveCapability.mockResolvedValue({
        available: true,
        provider: 'openai',
        source: 'byok',
        apiKey: 'sk-test',
      });
      mockAiCapabilityService.generateCompletion.mockResolvedValue({
        available: true,
        text: JSON.stringify({ randomField: 123 }),
      });

      const rawResume = 'Bob Vance\nbob@vance.com\nSkills: Sales';
      const result = await service.parse(workspaceId, rawResume);

      expect(result).toBeDefined();
      expect(result.identity.fullName).toBe('Bob Vance');
      expect(result.identity.email).toBe('bob@vance.com');
    });

    it('gracefully falls back to heuristic parser when AI completion fails or errors', async () => {
      mockAiCapabilityService.resolveCapability.mockResolvedValue({
        available: true,
        provider: 'openai',
        source: 'byok',
        apiKey: 'sk-test',
      });
      mockAiCapabilityService.generateCompletion.mockRejectedValue(
        new Error('Network timeout calling OpenAI'),
      );

      const rawResume =
        'Charlie Brown\ncharlie@peanuts.com\nSkills: Management';
      const result = await service.parse(workspaceId, rawResume);

      expect(result).toBeDefined();
      expect(result.identity.fullName).toBe('Charlie Brown');
      expect(result.identity.email).toBe('charlie@peanuts.com');
    });
  });
});
