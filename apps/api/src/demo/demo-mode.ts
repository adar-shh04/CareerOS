import type { NextFunction, Request, Response } from 'express';

/** The public demo: throwaway accounts with made-up data, nothing external. */
export const isDemo = () => process.env.DEMO_MODE === 'true';

/** Demo accounts are recognised by this address; it can never receive mail. */
export const DEMO_EMAIL_DOMAIN = 'demo.careeros.invalid';

/**
 * Better Auth serves its own routes outside Nest. In the demo only reading the
 * session, switching workspace and signing out are allowed: nobody creates or
 * changes a real account there.
 */
export function blockDemoAccounts(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (
    req.method === 'GET' ||
    ['/sign-out', '/organization/set-active'].includes(req.path)
  ) {
    next();
    return;
  }
  res.status(403).json({ message: 'Accounts are switched off in the demo.' });
}
