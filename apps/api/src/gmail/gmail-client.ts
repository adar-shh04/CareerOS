import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { isDemo } from '../demo/demo-mode';
import type { GmailMessage } from './email-content';

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 4;

/** Google refused the stored permission; only the user can grant it again. */
export class GmailAccessLostError extends Error {}

/** A problem worth showing: its message is written for the user. */
export class GmailProblem extends Error {}

interface Endpoints {
  consent: string;
  token: string;
  revoke: string;
  api: string;
}

/**
 * Google's addresses. Development can point them at a local stand-in; a
 * production server always talks to Google.
 */
function endpoints(): Endpoints {
  const standIn =
    process.env.NODE_ENV !== 'production'
      ? process.env.GMAIL_TEST_SERVER_URL
      : undefined;
  return standIn
    ? {
        consent: `${standIn}/auth`,
        token: `${standIn}/token`,
        revoke: `${standIn}/revoke`,
        api: `${standIn}/gmail/v1/users/me`,
      }
    : {
        consent: 'https://accounts.google.com/o/oauth2/v2/auth',
        token: 'https://oauth2.googleapis.com/token',
        revoke: 'https://oauth2.googleapis.com/revoke',
        api: 'https://gmail.googleapis.com/gmail/v1/users/me',
      };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Read-only Gmail access over plain HTTPS. Never logs tokens or mail. */
@Injectable()
export class GmailClient {
  get configured(): boolean {
    return Boolean(
      !isDemo() &&
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET,
    );
  }

  get redirectUri(): string {
    const origin = (
      process.env.APP_URL ??
      process.env.NEXT_PUBLIC_APP_URL ??
      'http://localhost:3000'
    ).replace(/\/+$/, '');
    return `${origin}/api/gmail/callback`;
  }

  private get credentials() {
    const id = process.env.GOOGLE_CLIENT_ID;
    const secret = process.env.GOOGLE_CLIENT_SECRET;
    if (!id || !secret) {
      throw new ServiceUnavailableException(
        'Gmail tracking is not set up on this server.',
      );
    }
    return { client_id: id, client_secret: secret };
  }

  consentUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.credentials.client_id,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: GMAIL_SCOPE,
      // Offline + consent is what makes Google return a refresh token.
      access_type: 'offline',
      prompt: 'consent',
      state,
    });
    return `${endpoints().consent}?${params.toString()}`;
  }

  private async token(fields: Record<string, string>) {
    const response = await fetch(endpoints().token, {
      method: 'POST',
      body: new URLSearchParams({ ...this.credentials, ...fields }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      scope?: string;
      error?: string;
    };
    if (!response.ok || !body.access_token) {
      if (body.error === 'invalid_grant') throw new GmailAccessLostError();
      throw new GmailProblem(
        `Google sign-in failed (${body.error ?? String(response.status)}).`,
      );
    }
    return { ...body, access_token: body.access_token };
  }

  /** Trade the code from Google's consent page for lasting access. */
  async exchangeCode(
    code: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const body = await this.token({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri,
    }).catch((error: unknown) => {
      if (error instanceof GmailAccessLostError) {
        throw new BadRequestException(
          'That Google sign-in has expired. Please connect again.',
        );
      }
      throw error;
    });
    // People can untick a permission on Google's page.
    if (!body.scope?.split(' ').includes(GMAIL_SCOPE)) {
      throw new BadRequestException(
        'CareerOS needs permission to read Gmail. Connect again and leave the box ticked.',
      );
    }
    if (!body.refresh_token) {
      throw new BadRequestException(
        'Google did not grant lasting access. Please connect again.',
      );
    }
    return { accessToken: body.access_token, refreshToken: body.refresh_token };
  }

  async accessToken(refreshToken: string): Promise<string> {
    const body = await this.token({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    return body.access_token;
  }

  /** Best effort: disconnecting must work even when Google is unreachable. */
  async revoke(refreshToken: string): Promise<void> {
    await fetch(endpoints().revoke, {
      method: 'POST',
      body: new URLSearchParams({ token: refreshToken }),
      signal: AbortSignal.timeout(5_000),
    }).catch(() => undefined);
  }

  private async get<T>(accessToken: string, path: string): Promise<T | null> {
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetch(`${endpoints().api}${path}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return (await response.json()) as T;
      if (response.status === 404) return null;
      if (response.status === 401) throw new GmailAccessLostError();

      const reason = await response.text().catch(() => '');
      const busy =
        response.status === 429 ||
        response.status >= 500 ||
        (response.status === 403 && /rate ?limit/i.test(reason));
      if (!busy || attempt === MAX_ATTEMPTS) {
        throw new GmailProblem(
          response.status === 403 && /has not been used|disabled/i.test(reason)
            ? 'The Gmail API is not turned on in your Google project.'
            : `Gmail returned an error (${String(response.status)}).`,
        );
      }
      await wait(500 * 2 ** attempt);
    }
  }

  async emailAddress(accessToken: string): Promise<string> {
    const profile = await this.get<{ emailAddress: string }>(
      accessToken,
      '/profile',
    );
    if (!profile) throw new GmailProblem('Gmail returned no profile.');
    return profile.emailAddress;
  }

  /** Ids of every message matching a Gmail search, newest first. */
  async search(
    accessToken: string,
    query: string,
    limit: number,
  ): Promise<string[]> {
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({ q: query, maxResults: '500' });
      if (pageToken) params.set('pageToken', pageToken);
      const page: {
        messages?: { id: string }[];
        nextPageToken?: string;
      } | null = await this.get(accessToken, `/messages?${params.toString()}`);
      ids.push(...(page?.messages ?? []).map((m) => m.id));
      pageToken = page?.nextPageToken;
    } while (pageToken && ids.length < limit);
    return ids.slice(0, limit);
  }

  /** One message, or null when it was deleted in the meantime. */
  message(accessToken: string, id: string): Promise<GmailMessage | null> {
    return this.get(
      accessToken,
      `/messages/${encodeURIComponent(id)}?format=full`,
    );
  }
}
