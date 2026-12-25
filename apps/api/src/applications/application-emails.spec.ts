import { summarizeEmails } from './application-emails';

const now = new Date('2026-12-10T12:00:00Z');
const event = (
  kind: string,
  receivedAt: string,
  details: { type: string; text?: string; date?: string; time?: string }[] = [],
) => ({ kind, receivedAt: new Date(receivedAt), details });

describe('summarizeEmails', () => {
  it('has nothing to say without emails', () => {
    expect(summarizeEmails([], now)).toBeNull();
  });

  it('shows the newest time, then requests', () => {
    const summary = summarizeEmails(
      [
        event('interview', '2026-12-09', [
          { type: 'time', date: '2026-12-17', time: '10:00' },
          { type: 'request', text: 'Bring your ID' },
        ]),
        event('interview', '2026-12-05', [
          { type: 'time', date: '2026-12-15', time: '09:00' },
        ]),
      ],
      now,
    );
    expect(summary?.highlights).toMatchObject([
      { date: '2026-12-17' },
      { text: 'Bring your ID' },
    ]);
  });

  it('drops what has passed, and everything once rejected', () => {
    const past = event('assessment', '2026-11-01', [
      { type: 'deadline', date: '2026-11-05' },
      { type: 'request', text: 'Install the app' },
    ]);
    expect(summarizeEmails([past], now)?.highlights).toEqual([]);
    expect(
      summarizeEmails(
        [
          event('rejected', '2026-12-09'),
          event('interview', '2026-12-05', [
            { type: 'time', date: '2026-12-15' },
          ]),
        ],
        now,
      )?.highlights,
    ).toEqual([]);
  });
});
