import {
  Body,
  Controller,
  HttpCode,
  Post,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { WorkspaceMemberGuard } from '../common/guards/workspace-member.guard';
import { ResumePdfDto } from './resume-pdf.dto';
import { ResumePdfService } from './resume-pdf.service';

@Controller('workspaces/:workspaceId/resume-pdf')
@UseGuards(WorkspaceMemberGuard)
export class ResumePdfController {
  constructor(private readonly pdfs: ResumePdfService) {}

  /** The PDF of exactly the LaTeX that was sent. Nothing is stored. */
  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  async create(@Body() input: ResumePdfDto): Promise<StreamableFile> {
    const pdf = await this.pdfs.create(input.latexSource);
    return new StreamableFile(pdf, { type: 'application/pdf' });
  }
}
