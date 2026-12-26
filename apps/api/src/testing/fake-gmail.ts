/**
 * A local stand-in for Google's sign-in and Gmail API, for tests and for
 * trying Gmail tracking without a Google account.
 *
 *   pnpm dlx tsx src/testing/fake-gmail.ts [port] [messages.json]
 *
 * Start the API with GMAIL_TEST_SERVER_URL=http://localhost:<port> and any
 * GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET. Ignored when NODE_ENV=production.
 */
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';

import { gmailMessage, sampleMailbox } from '../demo/sample-emails';
import type { GmailMessage } from '../gmail/email-content';

export { gmailMessage, sampleMailbox };

export interface FakeGmail {
  url: string;
  messages: GmailMessage[];
  /** Set to make Google refuse the stored permission. */
  accessRevoked: boolean;
  scope: string;
  requests: string[];
  close: () => Promise<void>;
}

export async function startFakeGmail(
  messages: GmailMessage[],
  port = 0,
): Promise<FakeGmail> {
  const fake: FakeGmail = {
    url: '',
    messages,
    accessRevoked: false,
    scope: 'https://www.googleapis.com/auth/gmail.readonly',
    requests: [],
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    fake.requests.push(`${req.method ?? ''} ${url.pathname}`);
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };

    if (url.pathname === '/auth') {
      const back = new URL(url.searchParams.get('redirect_uri') ?? '');
      back.searchParams.set('code', 'fake-code');
      back.searchParams.set('state', url.searchParams.get('state') ?? '');
      res.writeHead(302, { Location: back.toString() });
      res.end();
      return;
    }
    if (url.pathname === '/token') {
      if (fake.accessRevoked) {
        json(400, { error: 'invalid_grant' });
        return;
      }
      json(200, {
        access_token: 'fake-access',
        refresh_token: 'fake-refresh',
        scope: fake.scope,
      });
      return;
    }
    if (url.pathname === '/revoke') {
      json(200, {});
      return;
    }
    if (req.headers.authorization !== 'Bearer fake-access') {
      json(401, {});
      return;
    }
    const path = url.pathname.replace('/gmail/v1/users/me', '');
    if (path === '/profile') {
      json(200, { emailAddress: 'asha@example.com' });
      return;
    }
    if (path === '/messages') {
      const after =
        Number(/after:(\d+)/.exec(url.searchParams.get('q') ?? '')?.[1]) * 1000;
      json(200, {
        messages: fake.messages
          .filter((m) => Number(m.internalDate) >= after)
          .map((m) => ({ id: m.id })),
      });
      return;
    }
    const message = fake.messages.find((m) => `/messages/${m.id}` === path);
    json(message ? 200 : 404, message ?? {});
  });
  await new Promise<void>((resolve) => {
    server.listen(port, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address && typeof address === 'object') {
    fake.url = `http://127.0.0.1:${String(address.port)}`;
  }
  return fake;
}

if (require.main === module) {
  const [, , port, file] = process.argv;
  const messages = file
    ? (JSON.parse(readFileSync(file, 'utf8')) as GmailMessage[])
    : sampleMailbox();
  void startFakeGmail(messages, Number(port)).then((fake) => {
    console.log(
      `Fake Gmail with ${String(messages.length)} emails: ${fake.url}`,
    );
  });
}
