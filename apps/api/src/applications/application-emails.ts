import type {
  ApplicationEmailSummary,
  EmailDetail,
  EmailKind,
} from '@repo/types';

const DAY = 86_400_000;
/** How long an undated request ("please bring your ID") stays on the card. */
const REQUEST_DAYS = 21;
const MAX_HIGHLIGHTS = 2;

/**
 * What a card should say about the emails behind it: the next appointment and
 * deadline, or what the employer last asked for. A newer email replaces what
 * an older one said, so a rescheduled interview shows only its new time.
 *
 * @param events newest first
 */
export function summarizeEmails(
  events: { kind: string; receivedAt: Date; details: unknown }[],
  now: Date,
): ApplicationEmailSummary | null {
  const latest = events.at(0);
  if (!latest) return null;
  const summary = {
    lastAt: latest.receivedAt.toISOString(),
    lastKind: latest.kind as EmailKind,
  };
  if (latest.kind === 'rejected') return { ...summary, highlights: [] };

  // The day is the employer's; allow for time zones behind the server's.
  const today = new Date(now.getTime() - DAY / 2).toISOString().slice(0, 10);
  const all = events.map((event) => ({
    event,
    details: event.details as EmailDetail[],
  }));
  const newest = (type: EmailDetail['type']) =>
    all.flatMap(({ details }) => details).find((d) => d.type === type);

  const dated = [newest('time'), newest('deadline')]
    .filter((d): d is EmailDetail => d?.date !== undefined && d.date >= today)
    .sort((a, b) =>
      `${a.date ?? ''}${a.time ?? ''}`.localeCompare(
        `${b.date ?? ''}${b.time ?? ''}`,
      ),
    );

  const recent =
    now.getTime() - latest.receivedAt.getTime() < REQUEST_DAYS * DAY
      ? all[0].details.filter(
          (d) => d.type === 'request' || (d.type === 'time' && !d.date),
        )
      : [];

  return {
    ...summary,
    highlights: [...dated, ...recent].slice(0, MAX_HIGHLIGHTS),
  };
}
