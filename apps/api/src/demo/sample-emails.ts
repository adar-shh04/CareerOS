/** Made-up job emails in Gmail's format, for the demo and for tests. */
import type { GmailMessage } from '../gmail/email-content';

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64url');

export interface FakeEmail {
  id: string;
  threadId?: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
  at: Date;
  labels?: string[];
}

/** Builds a message the way Gmail returns it with format=full. */
export function gmailMessage(email: FakeEmail): GmailMessage {
  const part = (mimeType: string, body: string) => ({
    mimeType,
    filename: '',
    body: { size: body.length, data: b64(body) },
  });
  return {
    id: email.id,
    threadId: email.threadId ?? `thread-${email.id}`,
    labelIds: email.labels ?? ['INBOX', 'CATEGORY_UPDATES'],
    internalDate: String(email.at.getTime()),
    snippet: (email.text ?? '').slice(0, 100),
    payload: {
      mimeType: 'multipart/alternative',
      headers: [
        { name: 'From', value: email.from },
        { name: 'Subject', value: email.subject },
      ],
      parts: [
        ...(email.text ? [part('text/plain', email.text)] : []),
        ...(email.html ? [part('text/html', email.html)] : []),
      ],
    },
  };
}

const DAY = 86_400_000;

/** A small job hunt with made-up companies, dated relative to now. */
export function sampleMailbox(now = new Date()): GmailMessage[] {
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const ahead = (days: number) =>
    new Date(now.getTime() + days * DAY).toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
  return [
    gmailMessage({
      id: 'northwind-applied',
      from: 'Northwind Careers <no-reply@ashbyhq.com>',
      subject: 'Thanks for applying to Northwind!',
      text: 'Hi Asha,\n\nThank you for applying for the Backend Engineer role at Northwind. We will review your application and reach out if there is a fit.',
      at: ago(20),
    }),
    gmailMessage({
      id: 'northwind-interview',
      from: 'Priya Shah <priya.shah@northwind.example>',
      subject: 'Interview for Backend Engineer at Northwind',
      html: `<p>Hi Asha,</p><p>Thank you for applying. We would like to invite you to an interview for the Backend Engineer role on ${ahead(4)} at 9:00 AM IST.</p><p>The call will take 45 minutes.</p><p>Please keep a photo ID ready and join from a laptop.</p><p><a href="https://meet.google.com/abc-defg-hij">Join the call</a></p>`,
      at: ago(2),
      // Real invitations do land in Promotions.
      labels: ['INBOX', 'CATEGORY_PROMOTIONS'],
    }),
    gmailMessage({
      id: 'fabrikam-applied',
      from: 'Careers Fabrikam <careers@talent.fabrikam.example>',
      subject: 'Asha, we have received your application',
      text: 'Hello Asha,\n\nThank you for your application for the Software Engineer, Web role and for your interest in joining our team.',
      threadId: 'fabrikam',
      at: ago(30),
    }),
    gmailMessage({
      id: 'fabrikam-applied-2',
      from: 'Careers Fabrikam <careers@talent.fabrikam.example>',
      subject: 'Asha, we have received your application',
      text: 'Hello Asha,\n\nThank you for your application for the Software Development Engineer in Test role and for your interest in joining our team.',
      threadId: 'fabrikam',
      at: new Date(ago(30).getTime() + 5 * 60_000),
    }),
    gmailMessage({
      id: 'fabrikam-rejected',
      from: 'Careers Fabrikam <careers@talent.fabrikam.example>',
      subject: 'Update on your application',
      text: 'Hello Asha,\n\nThank you for applying for the Software Engineer, Web role. After careful review, we have decided to move forward with other candidates.',
      threadId: 'fabrikam',
      at: ago(12),
    }),
    gmailMessage({
      id: 'contoso-board',
      from: 'Indeed Apply <indeedapply@indeed.com>',
      subject: 'Indeed Application: Platform Engineer',
      text: 'Your application has been submitted. Good luck!',
      html: '<div>Application submitted</div><h1>Platform Engineer</h1><div>Contoso - Pune, Maharashtra</div><div>The following items were sent to Contoso. Good luck!</div><p>Never take job offers without an interview.</p>',
      at: ago(9),
    }),
    gmailMessage({
      id: 'contoso-applied',
      from: 'Contoso <contoso@myworkday.com>',
      subject: 'Thank you for your application!',
      text: 'Dear Asha,\n\nThank you for your interest in Contoso! We have received your application for the position of REQ510700 Platform Engineer II.',
      at: new Date(ago(9).getTime() + 60_000),
    }),
    gmailMessage({
      id: 'tailspin-test',
      from: 'Tailspin Hiring Team <jobs@tailspin.example>',
      subject: 'Online assessment: Data Engineer at Tailspin',
      text: `Hi Asha,\n\nThank you for applying for the Data Engineer role at Tailspin. We would like to invite you to complete an online technical assessment.\n\nIt takes 60 minutes. Please complete it by ${ahead(3)}.`,
      at: ago(1),
    }),
    gmailMessage({
      id: 'litware-interview',
      from: 'Sam Lee <sam.lee@litware.example>',
      subject: 'Interview invitation',
      text: 'Hello,\n\nWe came across your profile and would like to schedule an interview with you next week.',
      at: ago(1),
    }),
    gmailMessage({
      id: 'advert',
      from: 'Job Alerts <jobalerts@boards.example>',
      subject: '12 new jobs for you: interview this week',
      text: 'Apply now! Recommended jobs based on your profile.',
      at: ago(1),
    }),
  ];
}
