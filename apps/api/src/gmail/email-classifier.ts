/** Decides what a job email is about, using plain rules only. */
import type { EmailDetail, EmailKind } from '@repo/types';

import type { EmailContent } from './email-content';
import { findWhen } from './email-dates';
import { findCompanies, findRole } from './email-identity';

export interface JobEmail {
  kind: EmailKind;
  company: string | null;
  /** Other names the same company goes by in this email. */
  otherNames: string[];
  role: string | null;
  details: EmailDetail[];
  /** The email itself refers to an application the person made. */
  mentionsApplication: boolean;
  /** An application that was started but not sent yet. */
  unsubmitted: boolean;
}

/** Job adverts, digests and newsletters, by the mailbox they come from. */
const PROMOTIONAL_SENDER =
  /^(?:[^@]*(?:alerts?|recommend|newsletter|digest|marketing|promo|informationnc|reminder)[^@]*@|[^@]*@(?:[^@]*\.)?(?:ambitionbox\.com|glassdoor\.com|openai\.com|minis\.naukri\.com|himalayas\.app|jobaaj\.com|fireflies\.ai|ou\.oracle\.com)$)/;
const ADVERT =
  /\b(?:job invite from recruiter|walk-?in invite|apply now!|show interest!|recommended jobs|jobs? (?:you may like|for you|recommendations)|similar roles you may|your peers|unsubscribe from job alerts|discussions? happening)\b/i;
const ACCOUNT_SUBJECT =
  /\b(?:verify your|verification code|one-?time|password|otp|creation of your account|activate your|careers portal|welcome to (?:our|my)|security alert|sign-?in|job removed|resume tips)\b/i;

/** Sentences about what might happen say nothing about what did. */
const HYPOTHETICAL =
  /\b(?:if|unless|without|in case|in the event|should (?:you|your|there)|may|might|whether|once (?:we|your|you)|only (?:shortlisted|selected)|top candidates|shortlisted candidates|qualified (?:applicants|candidates)|when you)\b/i;

const REJECTED =
  /\bnot (?:to |be |been )*(?:mov(?:e|ing) (?:forward|ahead)|proceed(?:ing)?|progress(?:ing|ed)?|tak(?:e|ing) your application|selected|shortlisted|successful|considered further|pursu(?:e|ing))\b|\b(?:can't|cannot|won't|unable to|not able to) (?:\w+ ){0,2}(?:move|proceed|progress|offer|take|consider)\b|\b(?:move|moving|proceed|proceeding|gone|go|going) (?:forward |ahead )?with (?:an)?other (?:candidate|applicant)s?\b|\bpursu(?:e|ing) (?:other )?candidates\b|\bregret to (?:inform|let|say)\b|\b(?:position|role|vacancy|job) (?:has been|is|was) (?:now )?(?:filled|closed|cancell?ed|on hold)\b|\bpaus(?:e|ed|ing) (?:our|the) (?:search|hiring)\b|\bno longer (?:being )?(?:considered|considering|under consideration|moving forward)\b|\bother (?:candidates|applicants) (?:whose|who|more)\b/i;
const OFFER =
  /\b(?:official |your )offer letter (?:has been|is)\b|\bcongratulations on your new (?:role|job|position)\b|\b(?:pleased|happy|delighted|excited|thrilled) to (?:offer you(?! (?:an?|another|the|this) (?:\w+ )?(?:opportunity|chance|slot))|extend (?:you )?(?:an?|the|our|this) )|\b(?:your|the|an|formal|attached) offer letter\b|\bletter of (?:offer|intent)\b|\boffer of employment\b|\blike to offer you (?:the|a|an)\b(?! (?:\w+ )?(?:opportunity|chance|slot))|\baccept(?:ance of)? (?:the|this|our|your) offer\b/i;
const OFFER_SUBJECT =
  /\b(?:job offer|offer letter|offer of employment|your offer)\b/i;

const INTERVIEW_WORD =
  '(?:interview|phone screen|intro(?:ductory)? call|video call|call with|conversation|chat with)';
const INTERVIEW = new RegExp(
  `\\b(?:invit\\w+|schedul\\w+|book\\w*|arrang\\w+|set up|confirm\\w*|move you to|moved to|like to have|select\\w+ for|shortlisted for|next step is)\\b[^\\n]{0,70}\\b${INTERVIEW_WORD}|\\b${INTERVIEW_WORD}\\b[^\\n]{0,40}\\b(?:scheduled|confirmed|rescheduled|booked|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b`,
  'i',
);
const INTERVIEW_SUBJECT =
  /^(?:re: |fwd: )?interview\b|\binterview (?:invit\w*|confirm\w*|schedul\w*|resched\w*|details|with|for|slot|reminder)\b|\b(?:invitation|invited|schedule|shortlisted)\b.{0,40}\binterview\b/i;

const TEST_WORD =
  '(?:assessment|coding (?:test|round|challenge|exercise)|online (?:test|exam|assessment)|technical (?:test|round|assessment|screen\\w*)|aptitude test|take-?home|hackerrank|exam|test process|video application|video responses|intro video|test link)';
const ASSESSMENT = new RegExp(
  `\\b(?:invit\\w+|next (?:step|round|stage)|complete|take|schedul\\w+|rescheduled|shortlisted for|qualified for|participate in|attempt|record)\\b[^\\n]{0,140}\\b${TEST_WORD}\\b|\\b${TEST_WORD}\\b[^\\n]{0,40}\\b(?:scheduled|rescheduled|invit\\w+|link|on [A-Z])`,
  'i',
);
const ASSESSMENT_SUBJECT =
  /\b(?:online|practical|technical|coding|skills?)?\s?(?:assessment|coding (?:test|round|challenge)|exam (?:re)?scheduled|online test)\b/i;
const NEXT_ROUND_SUBJECT =
  /\b(?:through to the (?:next|final|\w+) round|next round|recruitment - round \d|you're shortlisted|you have been shortlisted)\b/i;

const UNSUBMITTED =
  /\b(?:complete|finish|confirm|continue|submit) your (?:\w+ ){0,8}application\b|\bstarted (?:your|an) application\b|\bapplication is (?:almost complete|incomplete|not complete)\b/i;
const ACTION =
  /\b(?:proceed with|process|review|support) your application\b[^\n]{0,60}\b(?:please|kindly|need|require)\b|\b(?:in order )?to proceed with your (?:application|candidature)\b|\bprofile (?:has been |is )?(?:screened|shortlisted)\b/i;

const APPLIED =
  /\b(?:thanks|thank you)(?: so much| very much| again)? for (?:your (?:recent |job )?application|applying|submitting (?:your|an)|sending (?:us )?your application|taking the time to apply)\b|\b(?:received|got|receipt of) your (?:\w+ ){0,3}application\b|\bapplication (?:has been |was |is |have been )?(?:successfully |now )?(?:received|submitted|sent|confirmed|successful|in\b)|\bapplication (?:to|for|with) [^.\n]{2,100}? (?:has been|was|is) (?:successfully )?(?:received|submitted|sent)\b|\byour application will be (?:taken|reviewed|considered|carefully)\b|\b(?:will|are) (?:now |currently )?review(?:ing)? your application\b|\bsuccessfully (?:applied|submitted|received)\b|\byou(?:'ve| have) (?:successfully )?applied (?:for|to)\b|\bcareer at\b[^\n]{0,30}\bby applying\b/i;
const APPLIED_SUBJECT =
  /\b(?:thanks|thank you) for (?:applying|your (?:job )?application)\b|\b(?:received|got) your application\b|\bapplication (?:received|submitted|confirm\w*|successful|acknowledge?ment|sent)\b|\b(?:confirmation|receipt) of your application\b|\bjob application (?:received|successful)\b|^you applied for \d+ job|^indeed application:/i;

const MENTIONS_APPLICATION =
  /\b(?:your (?:\w+ ){0,3}(?:application|candidature)|applying|you applied|you've applied|applied (?:for|to)|your (?:recent )?interest in|taking part in|speak(?:ing)? with us)\b/i;

const splitSentences = (text: string) =>
  text
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z"'(\d])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 1);

export function classifyEmail(email: EmailContent): JobEmail | null {
  if (email.labels.some((l) => ['SENT', 'DRAFT', 'SPAM', 'TRASH'].includes(l)))
    return null;
  if (PROMOTIONAL_SENDER.test(email.fromAddress)) return null;

  const { subject } = email;
  const sentences = splitSentences(email.text);
  const certain = sentences.filter((s) => !HYPOTHETICAL.test(s));
  const first = (pattern: RegExp) => certain.findIndex((s) => pattern.test(s));
  const says = (pattern: RegExp) => first(pattern) !== -1;

  const mentionsApplication =
    MENTIONS_APPLICATION.test(subject) || MENTIONS_APPLICATION.test(email.text);
  const unsubmitted =
    UNSUBMITTED.test(subject) ||
    (says(UNSUBMITTED) && !says(APPLIED) && !APPLIED_SUBJECT.test(subject));

  const pick = (): EmailKind | null => {
    if (says(REJECTED) && mentionsApplication) return 'rejected';
    if (OFFER_SUBJECT.test(subject) || says(OFFER)) return 'offer';
    if (unsubmitted) return 'action';
    if (ACCOUNT_SUBJECT.test(subject) && !APPLIED_SUBJECT.test(subject))
      return null;
    if (ADVERT.test(email.text) && !says(APPLIED)) return null;

    if (INTERVIEW_SUBJECT.test(subject)) return 'interview';
    const interviewAt = first(INTERVIEW);
    const testAt = first(ASSESSMENT);
    if (interviewAt !== -1 && (testAt === -1 || interviewAt <= testAt))
      return 'interview';
    if (testAt !== -1 || ASSESSMENT_SUBJECT.test(subject)) return 'assessment';
    if (NEXT_ROUND_SUBJECT.test(subject)) return 'assessment';
    if (says(ACTION)) return 'action';
    if (APPLIED_SUBJECT.test(subject) || says(APPLIED)) return 'applied';
    return null;
  };

  const kind = pick();
  if (!kind) return null;

  const names = findCompanies(email);
  const company = names.at(0) ?? null;
  return {
    kind,
    company,
    otherNames: names.slice(1),
    role: findRole(email, company),
    details:
      kind === 'applied' || kind === 'rejected'
        ? []
        : findDetails(email, sentences),
    // A confirmation is itself proof that the person applied.
    mentionsApplication: mentionsApplication || kind === 'applied',
    unsubmitted,
  };
}

/* ── Details ──────────────────────────────────────────────────────────── */

/** Only sites whose links are safe to offer as a button. */
const LINK_SITES: [RegExp, string][] = [
  [/(?:^|\.)zoom\.us$/, 'Join on Zoom'],
  [/^meet\.google\.com$/, 'Join on Google Meet'],
  [/^teams\.(?:microsoft|live)\.com$/, 'Join on Microsoft Teams'],
  [/(?:^|\.)webex\.com$/, 'Join on Webex'],
  [/^(?:calendly\.com|cal\.com|calendar\.app\.google)$/, 'Choose a time'],
  [
    /(?:^|\.)(?:hackerrank|hackerearth|codility|codesignal|testgorilla|mettl|coderbyte)\.com$/,
    'Open the test',
  ],
  [/^app\.sparkhire\.com$/, 'Open the video interview'],
];

const DEADLINE =
  /\b(?:by|before|deadline|due|no later than|until|expires?|last date|valid till)\b/i;
const REQUEST =
  /\b(?:please|kindly|you(?:'ll| will)? need to|make sure|ensure|you must|mandatory|required to|be available|are you available|your availability|carry|bring)\b/i;
/** Polite boilerplate that asks for nothing useful. */
const BOILERPLATE =
  /\b(?:do(?:n't| not) reply|not reply directly|ignore|unsubscribe|contact (?:us|indeed|our)|intended recipient|confidential|privacy|copy and paste|click (?:the )?below|browser|read the instructions|feel free|follow us|visit (?:our|the)|terms|do not pay|questions or|any quer(?:y|ies)|help center|disqualified|prohibited|destroy all)\b/i;
const DURATION =
  /\b(?:(?:\d{1,3}|one|two|three|four|half an)[ -]?(?:hours?|hrs?|minutes?|mins?))\b/i;
const NOT_A_DURATION =
  /\b(?:early|before|after|within|ago|than|remain|reply|hours of|24 hours|every|in advance)\b/i;

const clip = (text: string, max = 220) =>
  text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

function findDetails(email: EmailContent, sentences: string[]): EmailDetail[] {
  const details: EmailDetail[] = [];
  const has = (type: EmailDetail['type']) =>
    details.some((d) => d.type === type);
  const lines = [email.subject, ...sentences].filter((s) => s.length <= 600);

  // The day and the time may be stated in different places; prefer a line that
  // has both.
  const dated = lines
    // "Sessions run every Tuesday" is a timetable, not an appointment.
    .filter((line) => !BOILERPLATE.test(line) && !/\bevery\b/i.test(line))
    .map((line) => ({ line, when: findWhen(line, email.receivedAt) }))
    .filter(
      (d): d is { line: string; when: NonNullable<typeof d.when> } =>
        d.when !== null,
    );
  const appointment =
    dated.find((d) => d.when.date && d.when.time && !DEADLINE.test(d.line)) ??
    dated.find((d) => /^when\b/i.test(d.line)) ??
    dated.find(
      (d) =>
        d.when.time &&
        !DEADLINE.test(d.line) &&
        /\b(?:at|interview|call|session|test)\b/i.test(d.line),
    );
  if (appointment) {
    details.push({
      type: 'time',
      ...appointment.when,
      quote: clip(appointment.line),
    });
  }
  const deadline = dated.find((d) => d.when.date && DEADLINE.test(d.line));
  if (deadline) {
    details.push({
      type: 'deadline',
      ...deadline.when,
      quote: clip(deadline.line),
    });
  }

  for (const line of lines) {
    const length = DURATION.exec(line);
    if (length && !NOT_A_DURATION.test(line)) {
      details.push({ type: 'duration', text: length[0], quote: clip(line) });
      break;
    }
  }

  for (const { url } of email.links) {
    if (has('link') || url.length > 1500) continue;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    const site = LINK_SITES.find(([host]) => host.test(parsed.hostname));
    if (
      site &&
      parsed.protocol === 'https:' &&
      !parsed.username &&
      parsed.pathname.length > 1 &&
      !/unsubscribe|help|support|privacy/i.test(parsed.pathname)
    ) {
      details.push({
        type: 'link',
        text: site[1],
        url: parsed.toString(),
        quote: parsed.hostname,
      });
    }
  }

  const used = new Set(details.map((d) => d.quote));
  const requests = sentences.filter(
    (s) =>
      s.length >= 15 &&
      s.length <= 260 &&
      REQUEST.test(s) &&
      !BOILERPLATE.test(s) &&
      (!s.endsWith('?') || /\b(?:are|could|can|would) you\b/i.test(s)) &&
      !used.has(clip(s)),
  );
  for (const request of [...new Set(requests)].slice(0, 3)) {
    const text = clip(request.replace(/https?:\/\/\S+/g, '').trim());
    details.push({ type: 'request', text, quote: text });
  }
  return details;
}
