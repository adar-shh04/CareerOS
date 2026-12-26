import { gmailMessage } from '../testing/fake-gmail';
import { classifyEmail } from './email-classifier';
import { htmlToText, readMessage } from './email-content';
import { findWhen } from './email-dates';
import { companyDomain, roleSimilarity, sameCompany } from './email-identity';

const at = new Date('2026-12-08T10:00:00Z'); // a Tuesday

/** Every company and person here is made up. */
const read = (email: {
  from?: string;
  subject: string;
  text?: string;
  html?: string;
  labels?: string[];
}) => {
  const { from = 'Acme Hiring Team <no-reply@ashbyhq.com>', ...rest } = email;
  return classifyEmail(
    readMessage(gmailMessage({ id: 'x', from, at, ...rest })),
  );
};

describe('what an email means', () => {
  it.each([
    [
      'a confirmation',
      'applied',
      'Thanks for applying to Acme!',
      'Thank you for applying for the Backend Engineer role at Acme. If your skills match, we will invite you to an interview.',
    ],
    [
      'a rejection that opens with thanks',
      'rejected',
      'Acme Application Update',
      "Thanks for your application for this position. We've reviewed your application and have decided not to move forward in the interview process.",
    ],
    [
      'a rejection in favour of others',
      'rejected',
      'Thank you for your interest in Acme',
      'Thank you for applying for the Backend Engineer role. We have decided to move forward with other candidates.',
    ],
    [
      'a paused search',
      'rejected',
      'Acme Application Update',
      'Thank you for applying for the Backend Engineer role at Acme. We have made the decision to pause our search for this role.',
    ],
    [
      'an interview',
      'interview',
      "You're through to the 2nd round: pick your slot",
      'Thanks for taking part in the live coding round. We would like to move you to the final interview for the Backend Engineer role.',
    ],
    [
      'a test',
      'assessment',
      'Your practical assessment: what to do before the day',
      'Thank you for applying for the Backend Engineer role at Acme. The next step is a two-hour practical assessment.',
    ],
    [
      'an offer',
      'offer',
      'Welcome to Acme',
      'We were truly impressed with your skills. Your official offer letter has been sent to you, please digitally sign it.',
    ],
    [
      'a request for papers',
      'action',
      'Profile screened for an open position in Acme',
      'In order to proceed with your application, please upload your recent photo.',
    ],
  ])('recognises %s', (_name, kind, subject, text) => {
    expect(read({ subject, text })?.kind).toBe(kind);
  });

  it.each([
    [
      'an unfinished application',
      'Reminder: Complete your Job application for Backend Engineer',
      'We noticed you recently started your application for Backend Engineer. Please complete the final step of your application.',
    ],
    [
      'a request to confirm an account',
      'Confirm your application',
      'Thank you for your interest in Acme, please confirm your application by creating an account.',
    ],
  ])('does not count %s as applied', (_name, subject, text) => {
    expect(read({ subject, text })).toMatchObject({
      kind: 'action',
      unsubmitted: true,
    });
  });

  it.each([
    [
      'Verify your candidate account',
      'Thank you for registering. Verify your account.',
    ],
    [
      'Track your job applications',
      'Your applications are moving. Track every update in our app.',
    ],
    ['Your meeting notes', 'Here is the summary of your project meeting.'],
  ])('ignores "%s"', (subject, text) => {
    expect(read({ subject, text })).toBeNull();
  });

  it('ignores job alerts and what the person sent', () => {
    const subject = 'Interview for Backend Engineer';
    const text = 'Thank you for applying. We invite you to an interview.';
    expect(
      read({ from: 'Jobs <jobalerts@board.example>', subject, text }),
    ).toBeNull();
    expect(read({ subject, text, labels: ['SENT'] })).toBeNull();
    expect(read({ subject, text })?.kind).toBe('interview');
  });

  it('does not mistake a second chance for a job offer', () => {
    expect(
      read({
        subject: 'Opportunity to take the assessment',
        text: 'You were unable to attend earlier. We are pleased to offer you another opportunity to participate in the online assessment.',
      })?.kind,
    ).toBe('assessment');
  });

  it('does not mistake a condition for a rejection', () => {
    const result = read({
      from: 'Acme via Spark Hire <info@sparkhire.com>',
      subject: 'Your next step with Acme',
      text: "Thank you for applying through Acme! Acme is inviting you to take the next step and record video responses to 5 questions.\nWithout completing the required steps, we won't be able to proceed with your application.",
    });
    expect(result).toMatchObject({ kind: 'assessment', company: 'Acme' });
  });
});

describe('company and role', () => {
  it.each([
    [
      'Careers Globex <careers@talent.globex.example>',
      'Asha, we have received your application',
      'Thank you for your application for the Software Engineer, Web role and for your interest in joining our team.',
      'Globex',
      'Software Engineer, Web',
    ],
    [
      'Initech Human Resources <initech@myworkday.com>',
      'Thank you for your interest in Initech!',
      'Thank you for taking the time to apply for the role of Junior Java Developer-26100700. We look forward to finding out more.',
      'Initech',
      'Junior Java Developer',
    ],
    [
      'no-reply@hooli.example',
      'Hooli Recruiting | Application Received - Software Engineer - Platforms & Tools',
      'Thank you for applying to Hooli, we wanted to let you know that we have received your application.',
      'Hooli',
      'Software Engineer - Platforms & Tools',
    ],
    [
      'Umbrella Notifications <notifications@mail.umbrella.example>',
      'Update on Your Application for 203365 - DEVOPS ENGINEER L3',
      'Thank you for your interest in the DEVOPS ENGINEER L3 position at Umbrella. After a review, we regret to inform you that we will not proceed.',
      'Umbrella',
      'DEVOPS ENGINEER L3',
    ],
    [
      'Mira Rao - PCS <mira.rao@acme-demo.teamtailor-mail.com>',
      'Thank you for your interest in Stark India.',
      'Thank you for taking the time to speak with us for the Lead Software Engineer position. We have decided not to move forward with your application.',
      'Stark India',
      'Lead Software Engineer',
    ],
    [
      'Y Combinator <workatastartup@ycombinator.com>',
      'Your application for Wonka - Software Engineer (AI)',
      'Your application to Wonka has been received.',
      'Wonka',
      'Software Engineer (AI)',
    ],
  ])('reads them from %s', (from, subject, text, company, role) => {
    expect(read({ from, subject, text })).toMatchObject({ company, role });
  });

  it('reads a job board receipt from the page people see', () => {
    expect(
      read({
        from: 'Indeed Apply <indeedapply@indeed.com>',
        subject: 'Indeed Application: Platform Engineer',
        text: 'Your application has been submitted. Good luck!',
        html: '<div>Application submitted</div><h1>Platform Engineer</h1><div>Contoso - Pune</div>',
      }),
    ).toMatchObject({
      kind: 'applied',
      company: 'Contoso',
      role: 'Platform Engineer',
    });
  });

  it('says so when no company is named', () => {
    expect(
      read({
        from: 'Indeed Apply <indeedapply@indeed.com>',
        subject: 'Indeed Application: Data Analyst',
        text: 'Your application has been submitted. Good luck!',
      }),
    ).toMatchObject({ kind: 'applied', company: null, otherNames: [] });
  });

  it('leaves the role empty rather than guess', () => {
    expect(
      read({
        subject: 'We got your application, Asha',
        text: "Your application is in, and we're glad you're here.",
      }),
    ).toMatchObject({ kind: 'applied', company: 'Acme', role: null });
  });

  it('prefers the company address over the name of a recruiter', () => {
    expect(
      read({
        from: 'Ravi Kumar <noreply@globex.example>',
        subject: 'Received your application for Data Analyst',
        text: 'We acknowledge receipt of your application for the position of Data Analyst.',
      }),
    ).toMatchObject({ company: 'Globex', role: 'Data Analyst' });
  });

  it('compares names the way people do', () => {
    expect(sameCompany('Vena', 'Vena Solutions')).toBe(true);
    expect(sameCompany('Phoenix Pvt Ltd', 'Phoenix')).toBe(true);
    expect(sameCompany('Delta', 'Dell')).toBe(false);
    expect(
      roleSimilarity('Sr. Software Developer', 'Senior Software Engineer'),
    ).toBe(1);
    expect(roleSimilarity('Engineer, U.S. Hours', 'Engineer US Hours')).toBe(1);
    expect(roleSimilarity('Data Analyst', 'Backend Engineer')).toBe(0);
  });

  it('never treats a hiring system as the employer', () => {
    expect(companyDomain('no-reply@ashbyhq.com')).toBeNull();
    expect(companyDomain('a@talent.icims.com')).toBeNull();
    expect(companyDomain('jobs@mail.acme.co.in')).toBe('acme.co.in');
  });
});

describe('details for the card', () => {
  const details = (text: string, html?: string) =>
    read({ subject: 'Interview for Backend Engineer at Acme', text, html })
      ?.details ?? [];

  it('keeps the time exactly as the email states it', () => {
    expect(
      details(
        'We would like you to be available on Tuesday at 9 a.m. for a call.',
      ),
    ).toContainEqual(
      expect.objectContaining({
        type: 'time',
        date: '2026-12-15',
        time: '09:00',
      }),
    );
    expect(
      findWhen(
        'The exam is on 24th May at 03:00 PM IST',
        new Date('2026-05-17'),
      ),
    ).toMatchObject({ date: '2026-05-24', time: '15:00', zone: 'IST' });
    expect(
      findWhen('Submit before Thursday, October 29, 2026 at 6:04 AM EDT.', at),
    ).toMatchObject({ date: '2026-10-29', time: '06:04', zone: 'EDT' });
    expect(findWhen('See you on 3 January', at)).toMatchObject({
      date: '2027-01-03',
    });
  });

  it('collects requests, length and a safe meeting link', () => {
    const found = details(
      '',
      '<p>The interview takes 45 minutes.</p><p>Please keep a photo ID ready.</p><p>Please do not reply to this email.</p><a href="https://zoom.us/j/123">Join</a>',
    );
    expect(found.map((d) => [d.type, d.text])).toEqual([
      ['duration', '45 minutes'],
      ['link', 'Join on Zoom'],
      ['request', 'Please keep a photo ID ready.'],
    ]);
  });

  it('offers no button for unknown or disguised sites', () => {
    for (const url of [
      'https://zoom.us.evil.example/j/1',
      'https://evil.example/zoom.us',
      'http://zoom.us/j/1',
      'https://zoom.us@evil.example/j/1',
      'javascript:alert(1)',
    ]) {
      expect(
        details('', `<a href="${url}">Join on Zoom</a>`),
      ).not.toContainEqual(expect.objectContaining({ type: 'link' }));
    }
  });

  it('does not read a timetable as an appointment', () => {
    expect(
      details('Sessions run every Tuesday and Thursday at 5:00 PM IST.'),
    ).not.toContainEqual(expect.objectContaining({ type: 'time' }));
  });
});

describe('reading messages', () => {
  it('uses the HTML part when the plain part is a stub', () => {
    expect(
      readMessage(
        gmailMessage({
          id: 'x',
          from: 'a@b.example',
          subject: 's',
          text: 'Please Enable HTML',
          html: '<style>p{color:red}</style><p>Your application&nbsp;is in &amp; safe.</p>',
          at,
        }),
      ).text,
    ).toBe('Your application is in & safe.');
  });

  it('drops the quoted conversation', () => {
    const { text } = readMessage(
      gmailMessage({
        id: 'x',
        from: 'a@b.example',
        subject: 's',
        text: 'Sounds good, see you at the office tomorrow morning then.\n\nOn Tue, Dec 8, 2026 at 5:38 PM, Acme wrote:\n> We regret to inform you',
        at,
      }),
    );
    expect(text).not.toContain('regret');
  });

  it('stays fast on hostile HTML', () => {
    const started = Date.now();
    for (const piece of ['<', '<style>', '<a href="', '<!--', '&#', 'a, A']) {
      const html = piece.repeat(400_000 / piece.length);
      htmlToText(html);
      read({ subject: 'Interview for '.repeat(20), html });
      read({
        subject: 'x',
        text: `for the ${piece.repeat(400_000 / piece.length)}`,
      });
    }
    expect(Date.now() - started).toBeLessThan(4_000);
  });
});
