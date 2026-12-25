/** Turns a Gmail API message into the text a person would read. */

export interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; size?: number };
  parts?: GmailPart[];
}

export interface GmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  internalDate?: string;
  snippet?: string;
  payload?: GmailPart;
}

export interface EmailLink {
  label: string;
  url: string;
}

export interface EmailContent {
  id: string;
  threadId: string;
  receivedAt: Date;
  fromName: string;
  fromAddress: string;
  subject: string;
  text: string;
  links: EmailLink[];
  labels: string[];
}

const MAX_SOURCE = 400_000;
const MAX_TEXT = 20_000;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  bull: '•',
  middot: '·',
  zwnj: '',
  zwj: '',
  shy: '',
  copy: '©',
  reg: '®',
  trade: '™',
};

export function decodeEntities(value: string): string {
  return value.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi,
    (whole, decimal?: string, hex?: string, name?: string) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? whole;
      const code = decimal ? Number(decimal) : parseInt(hex ?? '', 16);
      return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
        ? String.fromCodePoint(code)
        : '';
    },
  );
}

/** Remove everything between two markers. Linear, even on broken HTML. */
function removeBetween(source: string, open: string, close: string): string {
  const lower = source.toLowerCase();
  let out = '';
  let at = 0;
  for (;;) {
    const start = lower.indexOf(open, at);
    if (start === -1) return out + source.slice(at);
    out += source.slice(at, start) + ' ';
    const end = lower.indexOf(close, start + open.length);
    if (end === -1) return out;
    at = end + close.length;
  }
}

/** Straight quotes, no invisible padding, single spaces, trimmed lines. */
export function tidyText(value: string): string {
  return (
    value
      .replace(/\r\n?/g, '\n')
      .replace(/[\u2018\u2019\u02bc]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      // Padding characters mailers use to push the preview text around.
      .replace(/\u034f|[\u00ad\u061c\u200b-\u200f\u2060-\u2064\ufeff]/g, '')
      .replace(/[^\S\n]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

export function htmlToText(html: string): { text: string; links: EmailLink[] } {
  let source = html.slice(0, MAX_SOURCE);
  source = removeBetween(source, '<!--', '-->');
  for (const tag of ['head', 'style', 'script', 'title']) {
    source = removeBetween(source, `<${tag}>`, `</${tag}>`);
    source = removeBetween(source, `<${tag} `, `</${tag}>`);
  }

  const links: EmailLink[] = [];
  // Split on link starts so each piece holds at most one link.
  for (const piece of source.split(/<a\s/i).slice(1)) {
    const url = /^[^<>]*?href\s*=\s*["']([^"'<>]+)["']/i.exec(piece)?.[1];
    const body = piece.slice(piece.indexOf('>') + 1);
    const end = body.toLowerCase().indexOf('</a>');
    if (url && end !== -1) {
      links.push({
        url: decodeEntities(url).trim(),
        label: tidyText(
          decodeEntities(body.slice(0, end).replace(/<[^<>]*>/g, ' ')),
        ).slice(0, 120),
      });
    }
  }

  const text = decodeEntities(
    source
      .replace(/\s+/g, ' ')
      .replace(
        /<\/?(?:p|div|br|tr|td|th|li|ul|ol|table|h[1-6]|hr|section|article|blockquote)\b[^<>]*>/gi,
        '\n',
      )
      .replace(/<[^<>]*>/g, ''),
  );
  return { text: tidyText(text), links };
}

/** Plain text keeps the sender's hard line wraps; join them back together. */
export function unwrap(text: string): string {
  const out: string[] = [];
  let wrapped = false;
  for (const line of text.split('\n')) {
    if (wrapped && /^[A-Za-z(]/.test(line)) {
      out[out.length - 1] += ` ${line}`;
    } else {
      out.push(line);
    }
    wrapped = line.length > 60 && !/[.!?:]$/.test(line);
  }
  return out.join('\n');
}

const decodeBody = (data: string) =>
  Buffer.from(data, 'base64url').toString('utf8').slice(0, MAX_SOURCE);

function collect(part: GmailPart | undefined, type: string): string[] {
  if (!part || part.filename) return [];
  const own =
    part.mimeType === type && part.body?.data
      ? [decodeBody(part.body.data)]
      : [];
  return [...own, ...(part.parts ?? []).flatMap((p) => collect(p, type))];
}

/** Cut the quoted conversation below a reply. */
function dropQuoted(text: string): string {
  const cut =
    /\n(?:On [^\n]{5,150} wrote:|-{2,} ?Original Message ?-{2,})/i.exec(text);
  return (cut ? text.slice(0, cut.index) : text)
    .split('\n')
    .filter((line) => !line.startsWith('>'))
    .join('\n');
}

function parseFrom(value: string): { name: string; address: string } {
  const match = /^\s*(.*?)\s*<([^<>\s]+)>\s*$/.exec(value);
  const address = (match?.[2] ?? value).trim().toLowerCase();
  const name = (match?.[1] ?? '').replace(/^"|"$/g, '').replace(/\\"/g, '"');
  return { name: tidyText(name), address };
}

export function readMessage(message: GmailMessage): EmailContent {
  const header = (name: string) =>
    message.payload?.headers?.find((h) => h.name.toLowerCase() === name)
      ?.value ?? '';

  const plain = collect(message.payload, 'text/plain').join('\n');
  const html = collect(message.payload, 'text/html').join('\n');

  // The HTML part is what people see. Some senders leave the plain part empty
  // ("Please enable HTML"), or put HTML in it.
  let { text, links } = htmlToText(html);
  const stub = /\benable html\b|\bhtml (?:e-?mail )?(?:client|viewer)\b/i.test(
    plain,
  );
  if (plain.length > text.length && text.length < 40 && !stub) {
    if (/<(?:html|body|div|table|p)\b/i.test(plain)) {
      ({ text, links } = htmlToText(plain));
    } else {
      text = unwrap(tidyText(plain));
      links = (plain.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []).map((url) => ({
        url,
        label: '',
      }));
    }
  }

  const from = parseFrom(header('from'));
  return {
    id: message.id,
    threadId: message.threadId,
    receivedAt: new Date(Number(message.internalDate ?? Date.now())),
    fromName: from.name,
    fromAddress: from.address,
    subject: tidyText(header('subject')).replace(/\n/g, ' ').slice(0, 300),
    text: dropQuoted(text || decodeEntities(message.snippet ?? '')).slice(
      0,
      MAX_TEXT,
    ),
    links,
    labels: message.labelIds ?? [],
  };
}
