/**
 * Turns the places job boards write ("Pune, Maharashtra, India", "US Only",
 * "Remote - EMEA") into country codes. Everything the country check decides
 * rests on this, so it never guesses: text it can't read gives no countries,
 * and the caller leaves the job out.
 */
import { COUNTRY_CODES } from '@repo/types';

export { COUNTRY_CODES };

const codes = new Set(COUNTRY_CODES);
const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });

export const isCountryCode = (value: unknown): value is string =>
  typeof value === 'string' && codes.has(value);

export const countryName = (code: string): string =>
  displayNames.of(code) ?? code;

/** 'uk' is what several job boards say instead of the ISO code. */
export function toCountryCode(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const code = value.trim().toUpperCase();
  if (code === 'UK') return 'GB';
  return isCountryCode(code) ? code : undefined;
}

const EU =
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE';
const EUROPE = `${EU} GB CH NO IS LI AL AD BA XK MC MD ME MK SM RS UA BY GI JE GG IM FO`;
const LATAM =
  'AR BO BR CL CO CR CU DO EC SV GT HN MX NI PA PY PE PR UY VE GF BZ GY SR';
const MIDDLE_EAST = 'AE BH IL IQ JO KW LB OM PS QA SA SY YE TR IR EG';
const AFRICA =
  'DZ AO BJ BW BF BI CM CV CF TD KM CG CD CI DJ EG GQ ER ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD SZ TZ TG TN UG ZM ZW';
const SOUTH_ASIA = 'AF BD BT IN LK MV NP PK';
const SOUTH_EAST_ASIA = 'BN KH ID LA MY MM PH SG TH TL VN';
const ASIA = `${SOUTH_ASIA} ${SOUTH_EAST_ASIA} CN HK JP KR MO MN TW KZ KG TJ TM UZ`;
const OCEANIA = 'AU NZ FJ PG SB VU WS TO KI TV NR PW MH FM';

const REGIONS: Record<string, string> = {
  europe: EUROPE,
  'european union': EU,
  eu: EU,
  eea: `${EU} NO IS LI`,
  emea: `${EUROPE} ${MIDDLE_EAST} ${AFRICA}`,
  apac: `${ASIA} ${OCEANIA}`,
  'asia pacific': `${ASIA} ${OCEANIA}`,
  asia: ASIA,
  'south asia': SOUTH_ASIA,
  'southeast asia': SOUTH_EAST_ASIA,
  'south east asia': SOUTH_EAST_ASIA,
  oceania: OCEANIA,
  africa: AFRICA,
  'middle east': MIDDLE_EAST,
  'western asia': MIDDLE_EAST,
  mena: `${MIDDLE_EAST} DZ LY MA TN SD`,
  gulf: 'AE BH KW OM QA SA',
  gcc: 'AE BH KW OM QA SA',
  'latin america': LATAM,
  latam: LATAM,
  'south america': 'AR BO BR CL CO EC GF GY PY PE SR UY VE',
  'central america': 'BZ CR SV GT HN NI PA',
  'north america': 'US CA MX',
  americas: `US CA ${LATAM}`,
  'united kingdom and ireland': 'GB IE',
  nordics: 'DK FI IS NO SE',
  scandinavia: 'DK NO SE',
  benelux: 'BE NL LU',
  dach: 'DE AT CH',
};

const OTHER_NAMES: Record<string, string> = {
  'united states of america': 'US',
  america: 'US',
  'great britain': 'GB',
  britain: 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  'republic of ireland': 'IE',
  'the netherlands': 'NL',
  holland: 'NL',
  'czech republic': 'CZ',
  turkey: 'TR',
  'south korea': 'KR',
  korea: 'KR',
  'hong kong': 'HK',
  macau: 'MO',
  macao: 'MO',
  'ivory coast': 'CI',
  burma: 'MM',
  myanmar: 'MM',
  bosnia: 'BA',
  macedonia: 'MK',
  palestine: 'PS',
  'democratic republic of the congo': 'CD',
  'cape verde': 'CV',
  swaziland: 'SZ',
  'viet nam': 'VN',
  'russian federation': 'RU',
  bharat: 'IN',
};

const list = (text: string) => text.split('|');

/** States, provinces and emirates job boards write without a country. */
const STATES: Record<string, string[]> = {
  US: list(
    'alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|district of columbia',
  ),
  CA: list(
    'ontario|quebec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick|newfoundland|prince edward island',
  ),
  IN: list(
    'andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|orissa|punjab|rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|west bengal|jammu and kashmir|ladakh|puducherry|delhi',
  ),
  AU: list(
    'new south wales|queensland|south australia|tasmania|western australia|australian capital territory',
  ),
  DE: list(
    'bavaria|bayern|hessen|north rhine-westphalia|nordrhein-westfalen|baden-württemberg|saxony|sachsen|lower saxony|niedersachsen',
  ),
};

/** Used only when nothing else in the text names a place. */
const CITIES: Record<string, string[]> = {
  IN: list(
    'bengaluru|bangalore|mumbai|navi mumbai|thane|new delhi|noida|gurugram|gurgaon|hyderabad|chennai|pune|kolkata|ahmedabad|indore|jaipur|lucknow|kochi|coimbatore|chandigarh|bhopal|nagpur|surat|vadodara|visakhapatnam|patna|bhubaneswar|thiruvananthapuram|mysuru|ghaziabad|faridabad',
  ),
  US: list(
    'san francisco|los angeles|new york city|nyc|chicago|houston|boston|seattle|austin|denver|atlanta|miami|dallas|philadelphia|phoenix|san diego|san jose|washington dc|detroit|minneapolis|portland',
  ),
  GB: list(
    'london|manchester|edinburgh|glasgow|leeds|bristol|liverpool|cardiff|belfast|sheffield|nottingham',
  ),
  DE: list(
    'berlin|munich|münchen|hamburg|frankfurt|cologne|köln|stuttgart|düsseldorf|leipzig',
  ),
  CA: list('toronto|vancouver|montreal|ottawa|calgary|edmonton|winnipeg'),
  AU: list('sydney|melbourne|brisbane|perth|adelaide|canberra'),
  AE: list('dubai|abu dhabi|sharjah'),
  AT: list('vienna|wien|graz|salzburg|innsbruck|linz'),
  CH: list('zurich|zürich|geneva|basel|lausanne'),
  FR: list('paris|lyon|marseille|toulouse|lille'),
  NL: list('amsterdam|rotterdam|the hague|utrecht|eindhoven'),
  ES: list('madrid|barcelona|valencia|seville'),
  IT: list('rome|milan|milano|turin|naples'),
  IE: list('dublin|galway'),
  PT: list('lisbon|porto'),
  PL: list('warsaw|krakow|kraków|wroclaw'),
  SE: list('stockholm|gothenburg'),
  JP: list('tokyo|osaka|kyoto'),
  SA: list('riyadh|jeddah|dammam'),
  QA: list('doha'),
  PK: list('karachi|lahore|islamabad'),
  BD: list('dhaka'),
  PH: list('manila|cebu|makati|quezon city'),
  ID: list('jakarta'),
  MY: list('kuala lumpur'),
  TH: list('bangkok'),
  KE: list('nairobi'),
  NG: list('lagos|abuja'),
  ZA: list('johannesburg|cape town|durban'),
  BR: list('são paulo|sao paulo|rio de janeiro'),
  MX: list('mexico city|guadalajara|monterrey'),
};

const US_STATE_CODES = new Set(
  'AL AK AZ AR CA CO CT DE FL HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(
    ' ',
  ),
);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One pass over the text for any of the names, longest name first. */
function finder(entries: Iterable<[string, string[]]>) {
  const byName = new Map(entries);
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `(?<![\\p{L}])(?:${names.map(escape).join('|')})(?![\\p{L}])`,
    'gu',
  );
  return (text: string): string[] =>
    [...text.matchAll(pattern)].flatMap((m) => byName.get(m[0]) ?? []);
}

const flat = (groups: Record<string, string[]>): [string, string[]][] =>
  Object.entries(groups).flatMap(([code, names]) =>
    names.map((name): [string, string[]] => [name, [code]]),
  );

/** Countries, regions and states together, so "New Mexico" is never Mexico. */
const findNamed = finder([
  ...flat(STATES),
  ...COUNTRY_CODES.map((code): [string, string[]] => [
    countryName(code).toLowerCase().replace(/&/g, 'and'),
    [code],
  ]),
  ...Object.entries(OTHER_NAMES).map(([name, code]): [string, string[]] => [
    name,
    [code],
  ]),
  ...Object.entries(REGIONS).map(([name, text]): [string, string[]] => [
    name,
    text.split(' '),
  ]),
]);
const findCity = finder(flat(CITIES));

const ANYWHERE =
  /\b(?:worldwide|anywhere|globally?|any country|all countries|international)\b/i;

export interface Places {
  countries: string[];
  /** Says it is open to everyone, and names no country. */
  worldwide: boolean;
}

export function readPlaces(text: string | null | undefined): Places {
  const original = (text ?? '').trim();
  const lower = original
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[\s_]+/g, ' ');
  const found = new Set(findNamed(lower));

  // Abbreviations only in capitals: "us" is also a word.
  if (/(?<![A-Za-z.])(?:USA?|U\.S\.(?:A\.)?)(?![A-Za-z])/.test(original)) {
    found.add('US');
  }
  if (/(?<![A-Za-z.])(?:UK|U\.K\.)(?![A-Za-z])/.test(original)) found.add('GB');
  if (/(?<![A-Za-z.])(?:UAE|U\.A\.E\.)(?![A-Za-z])/.test(original)) {
    found.add('AE');
  }

  // "Atlanta, Georgia" and "Tbilisi, Georgia" need the city to tell apart.
  const cities = findCity(lower);
  if (found.has('GE') && cities.includes('US')) {
    found.delete('GE');
    found.add('US');
  }
  if (found.size === 0) cities.forEach((code) => found.add(code));
  if (found.size === 0) {
    // "Springfield, IL" or "Springfield, IL 62701"
    const state = /,\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?$/.exec(original)?.[1];
    if (state && US_STATE_CODES.has(state)) found.add('US');
  }
  return {
    countries: [...found].sort(),
    worldwide: found.size === 0 && ANYWHERE.test(original),
  };
}

/* ── Cities ────────────────────────────────────────────────────────────── */

/** The same city under different names, or the area people mean by it. */
const SAME_CITY = [
  ['bengaluru', 'bangalore'],
  ['mumbai', 'bombay', 'navi mumbai', 'thane'],
  [
    'delhi',
    'new delhi',
    'delhi ncr',
    'noida',
    'greater noida',
    'gurugram',
    'gurgaon',
    'ghaziabad',
    'faridabad',
  ],
  ['chennai', 'madras'],
  ['kolkata', 'calcutta'],
  ['pune', 'pimpri-chinchwad', 'pimpri chinchwad'],
  ['kochi', 'cochin', 'ernakulam'],
  ['thiruvananthapuram', 'trivandrum'],
  ['mysuru', 'mysore'],
  ['vadodara', 'baroda'],
  ['visakhapatnam', 'vizag'],
  ['hyderabad', 'secunderabad'],
  ['new york', 'new york city', 'nyc', 'manhattan', 'brooklyn'],
  ['munich', 'münchen'],
  ['cologne', 'köln'],
  ['vienna', 'wien'],
  ['zurich', 'zürich'],
];

export function isInCity(location: string, city: string): boolean {
  const wanted = city.trim().toLowerCase();
  if (!wanted) return false;
  const names = SAME_CITY.find((group) => group.includes(wanted)) ?? [wanted];
  return names.some((name) =>
    new RegExp(`(?<![\\p{L}])${escape(name)}(?![\\p{L}])`, 'iu').test(location),
  );
}
