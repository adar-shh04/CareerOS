import { Module } from '@nestjs/common';

import { ByokModule } from '../byok/byok.module';
import { DatabaseModule } from '../database/database.module';
import { JobsModule } from '../jobs/jobs.module';
import { OverviewController } from './overview.controller';
import { OverviewService } from './overview.service';

@Module({
  imports: [DatabaseModule, ByokModule, JobsModule],
  controllers: [OverviewController],
  providers: [OverviewService],
})
export class OverviewModule {}
