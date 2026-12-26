import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { WorkspaceMemberGuard } from '../common/guards/workspace-member.guard';
import { EmailTrackingService } from './email-tracking.service';
import {
  ConfirmEmailDto,
  ConnectGmailDto,
  GmailSettingsDto,
} from './gmail.dto';
import { GmailSyncService } from './gmail-sync.service';

/** The connected mailbox. */
@Controller('workspaces/:workspaceId/gmail')
@UseGuards(WorkspaceMemberGuard)
export class GmailController {
  constructor(private readonly sync: GmailSyncService) {}

  @Get()
  status(@Param('workspaceId') workspaceId: string) {
    return this.sync.status(workspaceId);
  }

  /** Where to send the browser to grant read-only access. */
  @Post('connect')
  @HttpCode(HttpStatus.OK)
  connect(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { url: this.sync.connectUrl(workspaceId, user.id) };
  }

  /** Finish connecting with what Google sent back. */
  @Post('callback')
  @HttpCode(HttpStatus.OK)
  async callback(
    @Param('workspaceId') workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ConnectGmailDto,
  ) {
    await this.sync.connect(workspaceId, user.id, body);
    return this.sync.status(workspaceId);
  }

  @Post('sync')
  @HttpCode(HttpStatus.ACCEPTED)
  start(@Param('workspaceId') workspaceId: string) {
    this.sync.syncInBackground(workspaceId);
    return { started: true };
  }

  @Patch()
  async settings(
    @Param('workspaceId') workspaceId: string,
    @Body() body: GmailSettingsDto,
  ) {
    await this.sync.setUseAi(workspaceId, body.useAi);
    return this.sync.status(workspaceId);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async disconnect(@Param('workspaceId') workspaceId: string) {
    await this.sync.disconnect(workspaceId);
  }
}

/** Job emails and what they changed. */
@Controller('workspaces/:workspaceId/emails')
@UseGuards(WorkspaceMemberGuard)
export class EmailsController {
  constructor(private readonly tracking: EmailTrackingService) {}

  @Get()
  list(
    @Param('workspaceId') workspaceId: string,
    @Query('state') state?: string,
    @Query('applicationId') applicationId?: string,
  ) {
    return this.tracking.list(workspaceId, {
      state: typeof state === 'string' ? state : undefined,
      applicationId:
        typeof applicationId === 'string' ? applicationId : undefined,
    });
  }

  /** Link a waiting email to an application, or track it as a new one. */
  @Post(':emailId/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  confirm(
    @Param('workspaceId') workspaceId: string,
    @Param('emailId') emailId: string,
    @Body() body: ConfirmEmailDto,
  ) {
    return this.tracking.confirm(workspaceId, emailId, body);
  }

  @Post(':emailId/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismiss(
    @Param('workspaceId') workspaceId: string,
    @Param('emailId') emailId: string,
  ) {
    return this.tracking.dismiss(workspaceId, emailId);
  }

  @Post(':emailId/undo')
  @HttpCode(HttpStatus.NO_CONTENT)
  undo(
    @Param('workspaceId') workspaceId: string,
    @Param('emailId') emailId: string,
  ) {
    return this.tracking.undo(workspaceId, emailId);
  }
}
