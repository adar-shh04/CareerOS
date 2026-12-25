import { Module } from '@nestjs/common';

import { ByokModule } from '../byok/byok.module';
import { JobsModule } from '../jobs/jobs.module';
import { JobSearchController } from './job-search.controller';
import { JobSearchService } from './job-search.service';

@Module({
  imports: [ByokModule, JobsModule],
  controllers: [JobSearchController],
  providers: [JobSearchService],
  exports: [JobSearchService],
})
export class JobSearchModule {}
