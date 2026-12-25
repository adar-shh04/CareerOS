import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

import { isDemo } from './demo-mode';

/** What a demo visitor may not do: spend credits, store keys, fetch or upload. */
const SWITCHED_OFF = [
  /\/byok(?:\/|$)/,
  /\/gmail(?:\/|$)/,
  /\/job-search(?:\/|$)/,
  /\/jobs\/import-url$/,
  /\/resume-profiles\/(?:parse|import-latex)$/,
];

@Injectable()
export class DemoGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!isDemo()) return true;
    const request = context.switchToHttp().getRequest<Request>();
    const path = request.path.replace(/\/+$/, '').toLowerCase();
    if (
      request.method !== 'GET' &&
      SWITCHED_OFF.some((route) => route.test(path))
    ) {
      throw new ForbiddenException('This is switched off in the demo.');
    }
    return true;
  }
}
