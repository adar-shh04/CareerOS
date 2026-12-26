import { Module } from '@nestjs/common';

import { CareerProfileModule } from '../career-profile/career-profile.module';
import { GmailModule } from '../gmail/gmail.module';
import { JobsModule } from '../jobs/jobs.module';
import { ResumeProfileModule } from '../resume-profile/resume-profile.module';
import { WorkspaceModule } from '../workspace/workspace.module';
import { DemoController } from './demo.controller';
import { DemoService } from './demo.service';

@Module({
  imports: [
    CareerProfileModule,
    GmailModule,
    JobsModule,
    ResumeProfileModule,
    WorkspaceModule,
  ],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}
