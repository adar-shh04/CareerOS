import {
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';

import { Public } from '../common/decorators/public.decorator';
import { DemoService } from './demo.service';
import { isDemo } from './demo-mode';

@Controller('public/demo')
@Public()
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  /** Opens a new private sandbox and signs the visitor in to it. */
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async start(@Res({ passthrough: true }) response: Response): Promise<void> {
    if (!isDemo()) throw new NotFoundException();
    response.setHeader('Set-Cookie', await this.demo.start());
  }
}
