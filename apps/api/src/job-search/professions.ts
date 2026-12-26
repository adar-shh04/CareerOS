/**
 * What different kinds of work call their jobs and skills.
 *
 * Titles decide whether a search result is the work someone asked for ("Staff
 * Nurse" for "Registered Nurse"). Work that isn't listed here still works: its
 * titles are compared word by word.
 */
interface Profession {
  /** Any of these in a title means the job is this kind of work. */
  titles: RegExp;
  /** Skills worth recognising in a description, as they should be shown. */
  skills: string[];
}

const skills = (text: string) => text.split('|');

export const PROFESSIONS: Record<string, Profession> = {
  nursing: {
    titles: /\b(?:nurs(?:e|es|ing)|midwi(?:fe|fery|ves)|rn|lpn|gnm|anm)\b/i,
    skills: skills(
      'Patient Care|Medication Administration|Wound Care|Triage|Critical Care|Infection Control|IV Therapy|Phlebotomy|Vital Signs|Midwifery',
    ),
  },
  medicine: {
    titles:
      /\b(?:doctors?|physicians?|surgeons?|medical officer|resident medical officer|general practitioner|gp|rmo|mbbs|hospitalist|intensivist|registrar|senior resident|junior resident|anaesthetist|p(?:a)?ediatrician|psychiatrist|obstetrician|(?:cardi|dermat|neur|onc|radi|path|gastroenter|nephr|ur|pulmon|endocrin|gyna?ec|ophthalm|haemat|hemat|rheumat|anesthesi|anaesthesi)ologist)\b/i,
    skills: skills(
      'Patient Care|Diagnosis|Emergency Medicine|Internal Medicine|General Medicine|Surgery|Pediatrics|Obstetrics|Radiology|Cardiology|Anesthesia|Critical Care|Telemedicine|MBBS',
    ),
  },
  dentistry: {
    titles: /\b(?:dentists?|dental|orthodontist|endodontist|bds)\b/i,
    skills: skills('Dentistry|Orthodontics|Endodontics|Oral Surgery|BDS|MDS'),
  },
  pharmacy: {
    titles: /\b(?:pharmacists?|pharmacy|pharmacolog(?:y|ist)|dispenser)\b/i,
    skills: skills(
      'Dispensing|Pharmacology|Pharmacovigilance|Drug Safety|Clinical Trials|B.Pharm|M.Pharm|GMP|Inventory Management',
    ),
  },
  'allied health': {
    titles:
      /\b(?:physiotherap(?:ist|y)|physical therapist|occupational therapist|speech therapist|lab(?:oratory)? technician|medical technologist|radiographer|dieti[ct]ian|nutritionist|optometrist|paramedic|phlebotomist|caregiver|healthcare assistant)\b/i,
    skills: skills(
      'Physiotherapy|Rehabilitation|Manual Therapy|Occupational Therapy|Speech Therapy|Nutrition|Phlebotomy|Medical Imaging|Laboratory Testing',
    ),
  },
  'mental health': {
    titles:
      /\b(?:psychologists?|psychotherap(?:ist|y)|counsell?ors?|therapist|social workers?)\b/i,
    skills: skills(
      'Counselling|Counseling|Psychotherapy|CBT|Case Management|Safeguarding|Crisis Intervention|Social Work',
    ),
  },
  teaching: {
    titles:
      /\b(?:teachers?|tutors?|lecturers?|professors?|faculty|educators?|instructors?|teaching assistant|headteacher|pgt|tgt|prt)\b/i,
    skills: skills(
      'Lesson Planning|Classroom Management|Curriculum Development|Special Education|Student Assessment|Phonics|CBSE|ICSE|IGCSE|IB|B.Ed|M.Ed|TEFL|TESOL|Early Childhood Education',
    ),
  },
  law: {
    titles:
      /\b(?:lawyers?|advocates?|attorneys?|solicitors?|barristers?|paralegals?|legal (?:counsel|associate|advisor|adviser|officer|executive|assistant|manager|intern|expert|consultant)|company secretary|counsel)\b|^legal\b|\blegal$/i,
    skills: skills(
      'Litigation|Legal Research|Legal Drafting|Contract Drafting|Contract Law|Corporate Law|Criminal Law|Family Law|Labour Law|Intellectual Property|Due Diligence|Arbitration|Compliance|Conveyancing|LLB|LLM',
    ),
  },
  accounting: {
    titles:
      /\b(?:accountants?|accounts? (?:executive|assistant|officer|manager|payable|receivable)|auditors?|book-?keeper|tax (?:consultant|analyst|associate|advisor|manager)|chartered accountant|ca|cpa|payroll)\b/i,
    skills: skills(
      'Bookkeeping|Accounts Payable|Accounts Receivable|Reconciliation|Taxation|GST|TDS|Auditing|Financial Reporting|IFRS|GAAP|Payroll|Budgeting|Tally|QuickBooks|SAP|Excel',
    ),
  },
  finance: {
    titles:
      /\b(?:financial (?:analyst|advisor|adviser|planner|controller)|finance (?:manager|analyst|executive|officer|associate)|investment (?:analyst|banker|associate)|credit analyst|relationship manager|loan officer|bank(?:er|ing)|equity research|actuar(?:y|ial)|underwriter)\b/i,
    skills: skills(
      'Financial Modelling|Financial Modeling|Valuation|Forecasting|Budgeting|Risk Management|Credit Analysis|Investment Analysis|KYC|Excel|Power BI',
    ),
  },
  'human resources': {
    titles:
      /\b(?:hr|human resources?|recruiters?|talent acquisition|people (?:operations|partner)|recruitment|employee relations)\b/i,
    skills: skills(
      'Recruitment|Onboarding|Employee Relations|Payroll|Performance Management|HRIS|Labour Law|Talent Acquisition|Training and Development',
    ),
  },
  sales: {
    titles:
      /\b(?:sales|business development|account (?:executive|manager)|medical representative|tele-?caller|inside sales|bd[me])\b/i,
    skills: skills(
      'Lead Generation|Negotiation|Cold Calling|B2B Sales|B2C Sales|CRM|Salesforce|Account Management|Business Development|Channel Sales',
    ),
  },
  marketing: {
    titles:
      /\b(?:marketing|seo|sem|social media|brand (?:manager|executive)|content (?:writer|strategist|creator|marketer)|copywriters?|public relations|growth)\b/i,
    skills: skills(
      'SEO|Content Writing|Copywriting|Google Ads|Google Analytics|Social Media Marketing|Email Marketing|Brand Management|Market Research|Canva',
    ),
  },
  'customer support': {
    titles:
      /\b(?:customer (?:service|support|success|care|experience)|call cent(?:er|re)|help ?desk|bpo)\b/i,
    skills: skills(
      'Customer Service|Zendesk|Complaint Handling|Call Handling|CRM|Live Chat',
    ),
  },
  administration: {
    titles:
      /\b(?:receptionists?|office (?:assistant|administrator|manager|coordinator)|admin(?:istrative)? (?:assistant|officer|executive)|executive assistant|personal assistant|data entry|secretary|clerk)\b/i,
    skills: skills(
      'Data Entry|Calendar Management|Record Keeping|Office Administration|Travel Coordination|MS Office|Excel|Typing',
    ),
  },
  design: {
    titles:
      /\b(?:(?:graphic|ui|ux|product|visual|web|interior|fashion|motion|industrial) (?:\/ ?ux )?designers?|ui\/ux|illustrators?|animators?|art director|video editors?)\b/i,
    skills: skills(
      'Figma|Photoshop|Illustrator|InDesign|After Effects|Premiere Pro|Typography|Branding|Wireframing|Prototyping|User Research|AutoCAD|SketchUp',
    ),
  },
  architecture: {
    titles:
      /\b(?:(?<!software |solutions? |cloud |data |enterprise |security |technical )architects?(?! ?(?:-|–) ?(?:cloud|software|data))|urban planner|draughts(?:man|person)|drafts(?:man|person))\b/i,
    skills: skills(
      'AutoCAD|Revit|SketchUp|3ds Max|Building Regulations|Site Supervision|BIM|Rendering',
    ),
  },
  'civil engineering': {
    titles:
      /\b(?:civil|structural|site|highway|geotechnical) engineers?\b|\bquantity surveyor\b|\bconstruction manager\b/i,
    skills: skills(
      'AutoCAD|STAAD Pro|Revit|ETABS|Site Supervision|Quantity Surveying|Construction Management|Structural Analysis|Primavera|MS Project',
    ),
  },
  'mechanical engineering': {
    titles:
      /\b(?:mechanical|production|manufacturing|maintenance|automotive|design|hvac|quality) engineers?\b/i,
    skills: skills(
      'SolidWorks|CATIA|ANSYS|AutoCAD|Lean Manufacturing|Six Sigma|HVAC|CNC|Preventive Maintenance|Quality Control|GD&T',
    ),
  },
  'electrical engineering': {
    titles:
      /\b(?:electrical|electronics|instrumentation|embedded|power|vlsi) engineers?\b/i,
    skills: skills(
      'PLC|SCADA|MATLAB|Circuit Design|PCB Design|Power Systems|Embedded C|Verilog|VHDL|AutoCAD Electrical',
    ),
  },
  trades: {
    titles:
      /\b(?:electricians?|plumbers?|carpenters?|welders?|fitters?|mechanics?|technicians?|machinists?|painters?|masons?)\b/i,
    skills: skills(
      'Electrical Wiring|Plumbing|Welding|Carpentry|Preventive Maintenance|Troubleshooting|Blueprint Reading|HVAC|Safety Compliance',
    ),
  },
  hospitality: {
    titles:
      /\b(?:chefs?|cooks?|commis|waiters?|waitress|baristas?|bartenders?|hotel|housekeeping|front office|food and beverage|f&b|steward|sous chef)\b/i,
    skills: skills(
      'Food Safety|Menu Planning|Guest Relations|Housekeeping|Food Preparation|HACCP|Front Office|Event Management|Point of Sale',
    ),
  },
  logistics: {
    titles:
      /\b(?:logistics|supply chain|warehouse|procurement|purchase (?:officer|executive|manager)|drivers?|delivery|dispatch|inventory)\b/i,
    skills: skills(
      'Supply Chain Management|Inventory Management|Procurement|Warehouse Management|Vendor Management|Logistics|Demand Planning|SAP|Forklift',
    ),
  },
  retail: {
    titles:
      /\b(?:store (?:manager|associate|executive)|retail|cashiers?|merchandiser|shop assistant)\b/i,
    skills: skills(
      'Visual Merchandising|Point of Sale|Stock Management|Cash Handling|Customer Service|Inventory Management',
    ),
  },
  software: {
    titles:
      /\b(?:software|front-?end|back-?end|full[- ]?stack|web|mobile|android|ios|java|python|react|node(?:\.?js)?|\.net|php|application|platform|devops|cloud|site reliability|sre|embedded software) ?(?:development |application )?(?:engineers?|developers?|programmers?)\b|\bsde\b|\bprogrammers?\b|\bdevelopers?\b|\bsdet\b|\b(?:software|solutions?|cloud|data|technical|enterprise|security) architects?\b/i,
    skills: [],
  },
  data: {
    titles:
      /\b(?:data (?:analysts?|scientists?|engineers?)|(?:machine learning|ml|ai) (?:engineers?|scientists?|developers?)|business (?:intelligence|analysts?)|statisticians?|bi (?:analysts?|developers?))\b/i,
    skills: skills(
      'Machine Learning|Data Analysis|Statistics|Power BI|Tableau|Excel|Pandas|ETL|Deep Learning',
    ),
  },
  'it support': {
    titles:
      /\b(?:it support|desktop support|system(?:s)? administrator|network (?:engineer|administrator)|technical support|cyber ?security|security analyst|qa|quality assurance|test(?:ing)? engineer|software tester)\b/i,
    skills: skills(
      'Networking|Active Directory|Windows Server|Linux|Technical Support|Ticketing|Cybersecurity|Manual Testing|Selenium',
    ),
  },
  'project management': {
    titles:
      /\b(?:project (?:manager|coordinator|engineer|lead)|program(?:me)? manager|scrum master|product (?:manager|owner)|operations (?:manager|executive|associate))\b/i,
    skills: skills(
      'Project Management|Stakeholder Management|Agile|Scrum|Jira|MS Project|Risk Management|PMP|Budgeting|Roadmapping',
    ),
  },
  research: {
    titles:
      /\b(?:research (?:scientist|associate|assistant|fellow|analyst)|scientists?|chemists?|biologists?|microbiologist|biochemist|clinical research)\b/i,
    skills: skills(
      'Clinical Research|Clinical Trials|Data Collection|Statistical Analysis|Laboratory Techniques|PCR|HPLC|Scientific Writing|SPSS',
    ),
  },
  media: {
    titles:
      /\b(?:journalists?|reporters?|editors?|writers?|photographers?|videographers?|translators?|interpreters?|news)\b/i,
    skills: skills(
      'Reporting|Proofreading|Photography|Video Editing|Translation|Storytelling|Copy Editing|Interviewing',
    ),
  },
};

const PROFESSION_NAMES = Object.keys(PROFESSIONS);

export function professionsOf(title: string): string[] {
  return PROFESSION_NAMES.filter((name) =>
    PROFESSIONS[name].titles.test(title),
  );
}

/* ── Is this the work someone asked for? ───────────────────────────────── */

/** Words that say how senior or what sort of contract, not what the work is. */
const NOT_THE_WORK = new Set(
  (
    'senior sr junior jr lead principal staff head chief associate assistant trainee intern internship fresher ' +
    'graduate entry level mid experienced registered qualified licensed certified full part time contract ' +
    'permanent temporary remote hybrid onsite freelance the a an of and or for in at to with i ii iii iv 1 2 3'
  ).split(' '),
);

const stem = (word: string) =>
  word.length > 4 ? word.replace(/(?:ies|es|s|ing|er|or|ist|y)$/, '') : word;

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((word) => word.replace(/^\.+|\.+$/g, ''))
    .filter((word) => word && !NOT_THE_WORK.has(word))
    .map(stem);

/** "Nurse Recruiter" is a recruiting job and "Pharma Sales" is a sales job. */
const OTHER_WORK_FIRST = ['sales', 'marketing', 'human resources'];

export function isWantedWork(title: string, roles: string[]): boolean {
  const titleWords = new Set(words(title));
  const kinds = professionsOf(title);
  return roles.some((role) => {
    const roleKinds = professionsOf(role);
    const elsewhere = OTHER_WORK_FIRST.some(
      (kind) => kinds.includes(kind) && !roleKinds.includes(kind),
    );
    if (elsewhere) return false;
    const roleWords = words(role);
    // One word can be shared by different work: Architect, Software Architect.
    if (
      roleWords.length === 1 &&
      kinds.length > 0 &&
      roleKinds.length > 0 &&
      !roleKinds.some((kind) => kinds.includes(kind))
    ) {
      return false;
    }
    if (roleWords.length > 0 && roleWords.every((w) => titleWords.has(w))) {
      return true;
    }
    return roleKinds.some((kind) => kinds.includes(kind));
  });
}

/* ── Skills in a description ───────────────────────────────────────────── */

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const byLowerName = new Map(
  Object.values(PROFESSIONS)
    .flatMap((profession) => profession.skills)
    .map((skill) => [skill.toLowerCase(), skill]),
);
const anySkill = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${[...byLowerName.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
);
/** Short enough to be something else unless written in capitals. */
const needsCapitals = (skill: string) => /^[A-Z]{2,4}$/.test(skill);

/** One pass over the text, whatever the number of skills. */
export function findProfessionSkills(text: string): string[] {
  const found = new Set<string>();
  for (const [match] of text.matchAll(anySkill)) {
    const skill = byLowerName.get(match.toLowerCase());
    if (skill && (!needsCapitals(skill) || match === skill)) found.add(skill);
  }
  return [...found];
}
