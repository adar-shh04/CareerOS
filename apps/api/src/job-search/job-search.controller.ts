import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { JobSourceKey } from '@repo/types';

import { JOB_SOURCE_KEYS } from '../byok/byok.dto';
import { WorkspaceMemberGuard } from '../common/guards/workspace-member.guard';
import { JobSearchSetupDto, JobSourceKeyDto } from './job-search.dto';
import { JobSearchService } from './job-search.service';

/** What a workspace is looking for, and the searches that look for it. */
@Controller('workspaces/:workspaceId/job-search')
@UseGuards(WorkspaceMemberGuard)
export class JobSearchController {
  constructor(private readonly search: JobSearchService) {}

  @Get()
  status(@Param('workspaceId') workspaceId: string) {
    return this.search.status(workspaceId);
  }

  @Put()
  async save(
    @Param('workspaceId') workspaceId: string,
    @Body() body: JobSearchSetupDto,
  ) {
    await this.search.save(workspaceId, body);
    return this.search.status(workspaceId);
  }

  /** Starts a search and returns at once; the status says when it's done. */
  @Post('run')
  @HttpCode(HttpStatus.ACCEPTED)
  async run(@Param('workspaceId') workspaceId: string) {
    await this.search.start(workspaceId);
    return this.search.status(workspaceId);
  }

  @Put('keys')
  async addKey(
    @Param('workspaceId') workspaceId: string,
    @Body() body: JobSourceKeyDto,
  ) {
    await this.search.addKey(workspaceId, body.provider, body.key);
    return this.search.status(workspaceId);
  }

  @Delete('keys/:provider')
  async removeKey(
    @Param('workspaceId') workspaceId: string,
    @Param('provider') provider: JobSourceKey,
  ) {
    if (!JOB_SOURCE_KEYS.includes(provider)) {
      throw new BadRequestException('Unknown key.');
    }
    await this.search.removeKey(workspaceId, provider);
    return this.search.status(workspaceId);
  }
}
