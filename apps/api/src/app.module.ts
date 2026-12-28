import * as fs from 'node:fs';
import * as path from 'node:path';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';

import { AiCoachModule } from './ai-coach/ai-coach.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ApplicationsModule } from './applications/applications.module';
import { AuthModule } from './auth/auth.module';
import { ByokModule } from './byok/byok.module';
import { CareerProfileModule } from './career-profile/career-profile.module';
import { BetterAuthGuard } from './common/guards/better-auth.guard';
import { CareerOsThrottlerGuard } from './common/throttler/careeros-throttler.guard';
import { CareerOsThrottlerModule } from './common/throttler/careeros-throttler.module';
import { DatabaseModule } from './database/database.module';
import { DemoGuard } from './demo/demo.guard';
import { DemoModule } from './demo/demo.module';
import { FeedbackModule } from './feedback/feedback.module';
import { GmailModule } from './gmail/gmail.module';
import { InsightsModule } from './insights/insights.module';
import { JobSearchModule } from './job-search/job-search.module';
import { JobsModule } from './jobs/jobs.module';
import { OverviewModule } from './overview/overview.module';
import { ResumePdfModule } from './resume-pdf/resume-pdf.module';
import { ResumeProfileModule } from './resume-profile/resume-profile.module';
import { WorkspaceModule } from './workspace/workspace.module';

const envCandidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../../../.env'),
];
const envFilePaths = envCandidates.filter(
  (candidate, idx, list) =>
    fs.existsSync(candidate) && list.indexOf(candidate) === idx,
);

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: envFilePaths.length > 0 ? envFilePaths : '.env',
    }),
    DatabaseModule,
    CareerOsThrottlerModule,
    AuthModule,
    WorkspaceModule,
    ByokModule,
    FeedbackModule,
    CareerProfileModule,
    ResumeProfileModule,
    ResumePdfModule,
    JobsModule,
    JobSearchModule,
    ApplicationsModule,
    GmailModule,
    AiCoachModule,
    InsightsModule,
    OverviewModule,
    DemoModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: BetterAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CareerOsThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: DemoGuard,
    },
  ],
})
export class AppModule {}
