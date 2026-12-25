import { Module } from '@nestjs/common';

import { ApplicationsModule } from '../applications/applications.module';
import { ByokModule } from '../byok/byok.module';
import { EmailTrackingService } from './email-tracking.service';
import { EmailsController, GmailController } from './gmail.controller';
import { GmailClient } from './gmail-client';
import { GmailSyncService } from './gmail-sync.service';

@Module({
  imports: [ApplicationsModule, ByokModule],
  controllers: [GmailController, EmailsController],
  providers: [GmailClient, GmailSyncService, EmailTrackingService],
  exports: [EmailTrackingService],
})
export class GmailModule {}
