import { Controller, Get, Param, UseGuards } from '@nestjs/common';

import { WorkspaceMemberGuard } from '../common/guards/workspace-member.guard';
import { OverviewService } from './overview.service';

@Controller('workspaces/:workspaceId/overview')
@UseGuards(WorkspaceMemberGuard)
export class OverviewController {
  constructor(private readonly overviewService: OverviewService) {}

  /**
   * GET /workspaces/:workspaceId/overview
   * What each console area holds and what last happened there. Never calls AI.
   */
  @Get()
  async get(@Param('workspaceId') workspaceId: string) {
    return this.overviewService.getOverview(workspaceId);
  }
}
