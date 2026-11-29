// ============================================================
// VoiceHire — Modular Local Speech & Intent Parser
// Cautious extraction: never invents missing values and flags
// ambiguous dates, budgets, or locations for user confirmation.
// Designed so an external LLM/ASR parser can swap in cleanly later.
// ============================================================

import type { Profession, Language } from '../types/index.ts';
import { PROFESSION_LABELS } from '../types/index.ts';

export const PROFESSION_KEYWORDS: Record<Profession, string[]> = {
  electrician: [
    'electrician', 'electricians', 'electrical', 'wiring', 'wire', 'fan', 'mcb', 'fuse',
    'switch', 'light', 'ac repair', 'inverter', 'solar', 'cctv', 'current', 'bijli',
    'ఎలక్ట్రీషియన్', 'కరెంట్', 'వైరింగ్', 'इलेक्ट्रीशियन', 'बिजली', 'எலக்ட்ரீஷியன்', 'மின்சாரம்',
    'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'इलेक्ट्रिशियन', 'ইলেকট্রিশিয়ান', 'ઇલેક્ટ્રિશિયન', 'الیکٹریشن',
  ],
  plumber: [
    'plumber', 'plumbers', 'plumbing', 'pipe', 'leak', 'leaking', 'tap', 'bathroom',
    'toilet', 'sink', 'basin', 'water tank', 'motor', 'drain',
    'ప్లంబర్', 'పైప్', 'నీరు', 'प्लंबर', 'नल', 'पाइप', 'பிளம்பர்', 'குழாய்',
    'ಪ್ಲಂಬರ್', 'প্লাম্বার', 'پلمبر',
  ],
  painter: [
    'painter', 'painters', 'painting', 'paint', 'wall', 'walls', 'putty', 'texture',
    'whitewash', 'waterproofing', 'primer', 'rooms',
    'పెయింటర్', 'పెయింటింగ్', 'రంగు', 'पेंटर', 'रंगाई', 'पेंट', 'பெயிண்டர்',
    'ಪೇಂಟರ್', 'পেইন্টার', 'پینٹر',
  ],
  carpenter: [
    'carpenter', 'carpenters', 'carpentry', 'wood', 'furniture', 'door', 'window',
    'cupboard', 'shelf', 'shelving', 'plywood', 'polish',
    'కార్పెంటర్', 'వడ్రంగి', 'बढ़ई', 'कारपेंटर', 'लकड़ी', 'தச்சர்', 'ಬಡಗಿ', 'सुतार', 'কাঠমিস্ত্রি', 'بڑھئی',
  ],
  decorator: [
    'decorator', 'decorators', 'decoration', 'decorate', 'wedding', 'event', 'flower',
    'stage', 'lighting design', 'mandap', 'function',
    'డెకరేటర్', 'అలంకరణ', 'डेकोरेटर', 'सजावट', 'அலங்காரம்', 'ಡೆಕೋರೇಟರ್', 'ডেকোরেটর', 'ڈیکوریٹر',
  ],
  household_helper: [
    'helper', 'helpers', 'household', 'cleaning', 'clean', 'maid', 'cook', 'cooking',
    'laundry', 'elder care', 'baby care', 'vessel', 'sweep', 'mop',
    'పనిమనిషి', 'ఇంటి పని', 'శుభ్రం', 'सफाई', 'कामवाली', 'घरेलू', 'வீட்டு வேலை', 'ಮನೆ ಕೆಲಸ', 'গৃহকর্মী', 'گھریلو',
  ],
};

export const KNOWN_LOCALITIES = [
  'Tirupati Road, Chittoor',
  'Chittoor Town',
  'Kuppam',
  'Palamaner',
  'Puttur',
  'Madanapalle',
];

const LANGUAGE_TOKENS: { lang: Language; tokens: string[] }[] = [
  { lang: 'telugu', tokens: ['telugu', 'తెలుగు'] },
  { lang: 'hindi', tokens: ['hindi', 'हिन्दी'] },
  { lang: 'tamil', tokens: ['tamil', 'தமிழ்'] },
  { lang: 'kannada', tokens: ['kannada', 'ಕನ್ನಡ'] },
  { lang: 'english', tokens: ['english'] },
];

const SMALL_NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

/**
 * Parses English spoken number phrases (e.g., "five thousand",
 * "two thousand five hundred", "eight hundred", "5k", "5,000").
 */
export function parseSpokenNumber(phrase: string): number | undefined {
  const cleaned = phrase.toLowerCase().replace(/,/g, '').trim();

  // Direct numeric + optional k suffix (e.g. "5000", "5k", "1.5k")
  const numericK = cleaned.match(/\b(\d+(?:\.\d+)?)\s*k\b/);
  if (numericK) {
    return Math.round(Number(numericK[1]) * 1000);
  }
  const numericPlain = cleaned.match(/\b(\d{2,6})\b/);
  if (numericPlain) {
    return Number(numericPlain[1]);
  }

  // Spoken words parser
  const words = cleaned.split(/[\s-]+/);
  let total = 0;
  let current = 0;
  let foundAny = false;

  for (const w of words) {
    if (w in SMALL_NUMBERS) {
      current += SMALL_NUMBERS[w];
      foundAny = true;
    } else if (w === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
      foundAny = true;
    } else if (w === 'thousand') {
      total += (current === 0 ? 1 : current) * 1000;
      current = 0;
      foundAny = true;
    } else if (w === 'lakh') {
      total += (current === 0 ? 1 : current) * 100000;
      current = 0;
      foundAny = true;
    } else if (foundAny && w !== 'and') {
      break;
    }
  }

  if (!foundAny) return undefined;
  const value = total + current;
  return value > 0 ? value : undefined;
}

export function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNextWeekdayDate(targetDayIndex: number, baseDate = new Date()): Date {
  const d = new Date(baseDate);
  const diff = (targetDayIndex - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return d;
}

export interface UncertainFields {
  location?: string;
  preferredDate?: string;
  budget?: string;
  category?: string;
  minimumWage?: string;
}

export interface ParsedJobCreation {
  title: string;
  category: Profession | '';
  description: string;
  location: string;
  preferredDate: string;
  budget: string;
  materialsProvided: boolean | null; // null when unmentioned
  requirements: string;
  uncertain: UncertainFields;
}

export interface ParsedWorkerJobSearch {
  profession: Profession | '';
  skills: string[];
  location: string;
  availabilityHint: 'available_now' | 'available_tomorrow' | 'weekend' | '';
  minimumWage: string;
  uncertain: UncertainFields;
}

export interface ParsedWorkerProfile {
  name?: string;
  phone?: string;
  profession?: Profession;
  skills: string[];
  yearsExperience?: number;
  location?: string;
  minimumWage?: number;
  languages: Language[];
}

function extractProfession(lower: string): Profession | '' {
  for (const [prof, keywords] of Object.entries(PROFESSION_KEYWORDS) as [Profession, string[]][]) {
    if (keywords.some((kw) => new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'i').test(lower) || (kw.length > 4 && lower.includes(kw)))) {
      return prof;
    }
  }
  return '';
}

function extractSkillsForProfession(lower: string, profession: Profession | ''): string[] {
  const pool = profession
    ? PROFESSION_KEYWORDS[profession]
    : Object.values(PROFESSION_KEYWORDS).flat();
  const skills: string[] = [];
  for (const kw of pool) {
    if (kw === profession || kw === 'rooms') continue;
    if (lower.includes(kw)) {
      const formatted = kw.replace(/\b\w/g, (c) => c.toUpperCase());
      if (!skills.includes(formatted)) skills.push(formatted);
    }
  }
  return skills.slice(0, 6);
}

const NATIVE_LOCALITIES: [RegExp, string][] = [
  [/చిత్తూరు|चित्तूर|சித்தூர்|ಚಿತ್ತೂರು|چتور/i, 'Chittoor Town'],
  [/కుప్పం|कुप्पम|குப்பம்|ಕುಪ್ಪಂ/i, 'Kuppam'],
  [/పలమనేరు|पलमनेर/i, 'Palamaner'],
  [/పుత్తూరు|पुत्तूर/i, 'Puttur'],
  [/మదనపల్లె|मदनपल्ले/i, 'Madanapalle'],
  [/తిరుపతి రోడ్|तिरुपति रोड/i, 'Tirupati Road, Chittoor'],
];

function extractLocationCautious(text: string): { location: string; uncertainty?: string } {
  const lower = text.toLowerCase();
  for (const loc of KNOWN_LOCALITIES) {
    if (lower.includes(loc.toLowerCase()) || lower.includes(loc.split(',')[0].toLowerCase())) {
      return { location: loc };
    }
  }
  for (const [rx, mapped] of NATIVE_LOCALITIES) {
    if (rx.test(text)) {
      return {
        location: mapped,
        uncertainty: mapped === 'Chittoor Town'
          ? 'Matched regional name to Chittoor Town — please confirm exact locality.'
          : undefined,
      };
    }
  }
  if (/\bchittoor\b/i.test(lower)) {
    return {
      location: 'Chittoor Town',
      uncertainty: 'You said "Chittoor" — mapped to Chittoor Town. Please confirm or specify exact area (e.g. Tirupati Road).',
    };
  }
  // Check generic "in <Place>" or "near <Place>" without inventing if too generic
  const genericLoc = text.match(/\b(?:in|at|near)\s+([A-Z][a-zA-Z]{2,}(?:\s+[A-Z][a-zA-Z]{2,})?)/);
  if (genericLoc) {
    const candidate = genericLoc[1].trim();
    if (!/Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Telugu|Hindi|Tamil|Kannada|English|January|February|March|April|May|June|July|August|September|October|November|December/i.test(candidate)) {
      return {
        location: candidate,
        uncertainty: `Extracted locality "${candidate}" — please verify spelling or neighborhood.`,
      };
    }
  }
  return { location: '' };
}

function extractDateCautious(lower: string): { date: string; hint: string; uncertainty?: string } {
  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return { date: isoMatch[1], hint: '' };
  }
  if (/\btoday\b|ఈ\s*రోజు|आज|இன்று|ಇಂದು/i.test(lower)) {
    return { date: formatISODate(new Date()), hint: 'available_now' };
  }
  if (/\btomorrow\b|రేపు|कल|நாளை|ನಾಳೆ/i.test(lower)) {
    const tmr = new Date();
    tmr.setDate(tmr.getDate() + 1);
    return {
      date: formatISODate(tmr),
      hint: 'available_tomorrow',
      uncertainty: `Interpreted "tomorrow" as ${formatISODate(tmr)} — please confirm date.`,
    };
  }

  const weekdays: [RegExp, number, string][] = [
    [/\bsunday\b/, 0, 'Sunday'],
    [/\bmonday\b/, 1, 'Monday'],
    [/\btuesday\b/, 2, 'Tuesday'],
    [/\bwednesday\b/, 3, 'Wednesday'],
    [/\bthursday\b/, 4, 'Thursday'],
    [/\bfriday\b/, 5, 'Friday'],
    [/\bsaturday\b/, 6, 'Saturday'],
  ];
  for (const [rx, dayIdx, name] of weekdays) {
    if (rx.test(lower)) {
      const target = formatISODate(getNextWeekdayDate(dayIdx));
      return {
        date: target,
        hint: 'weekend',
        uncertainty: `Interpreted "${name}" as ${target} — please confirm the exact date.`,
      };
    }
  }
  if (/\bweekend\b/.test(lower)) {
    const target = formatISODate(getNextWeekdayDate(6));
    return {
      date: target,
      hint: 'weekend',
      uncertainty: `Interpreted "this weekend" as ${target} — please confirm Saturday or Sunday.`,
    };
  }
  return { date: '', hint: '' };
}

function extractMoneyCautious(text: string): { amount?: number; isDailyRate: boolean; uncertainty?: string } {
  // Match digit or spoken word amounts near money/budget/wage indicators
  const moneyContextRegex =
    /(?:budget(?:\s+is)?|pay|cost|rate|wage|at\s*least|minimum|around|about|for|₹|rs\.?|inr)\s*[:=-]?\s*((?:\d+(?:\.\d+)?\s*k?|(?:[a-z]+\s+){1,4})(?:rupees|rs\.?|inr|\/\s*day|per\s*day|daily)?)/i;
  const trailingCurrencyRegex =
    /((?:\d+(?:,\d{3})*(?:\.\d+)?\s*k?|(?:(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|and)\s*){1,5}))\s*(?:rupees|rs\.?|inr|రూపాయలు|रुपये|ரூபாய்|ರೂಪಾಯಿ|\/\s*day|per\s*day)/i;

  const isDailyRate = /per\s*day|\/\s*day|daily|wage|minimum/i.test(text);

  const m1 = text.match(moneyContextRegex);
  const m2 = text.match(trailingCurrencyRegex);
  const candidate = m2?.[1] ?? m1?.[1];

  if (!candidate) return { isDailyRate };

  const parsed = parseSpokenNumber(candidate);
  if (!parsed) return { isDailyRate };

  const isApprox = /\b(?:around|about|approx|roughly|maybe)\b/i.test(text);
  return {
    amount: parsed,
    isDailyRate,
    uncertainty: isApprox
      ? `Interpreted approximate amount as ₹${parsed.toLocaleString('en-IN')} — please confirm.`
      : undefined,
  };
}

/**
 * Cautious speech parser for Customer Job Creation.
 * Never fabricates missing dates, budgets, or locations.
 */
export function parseCustomerJobSpeech(transcript: string): ParsedJobCreation {
  const cleaned = transcript.trim();
  const lower = cleaned.toLowerCase();

  const category = extractProfession(lower);
  const locResult = extractLocationCautious(cleaned);
  const dateResult = extractDateCautious(lower);
  const moneyResult = extractMoneyCautious(cleaned);

  let materialsProvided: boolean | null = null;
  if (/\b(?:materials?\s*provided|i\s*have\s*(?:the\s*)?materials|with\s*materials|provide\s*(?:the\s*)?materials|will\s*provide\s*materials)\b/i.test(lower)) {
    materialsProvided = true;
  } else if (/\b(?:no\s*materials|without\s*materials|worker\s*brings?\s*materials|bring\s*(?:own\s*)?materials)\b/i.test(lower)) {
    materialsProvided = false;
  }

  // Extract succinct title if sentence is concise, otherwise synthesize from trade + skills
  const skills = extractSkillsForProfession(lower, category);
  let title = '';
  if (category) {
    const profLabel = PROFESSION_LABELS[category];
    title = skills.length > 0
      ? `${profLabel}: ${skills.slice(0, 2).join(' & ')}`
      : `${profLabel} Needed${locResult.location ? ` in ${locResult.location}` : ''}`;
  } else if (cleaned.length > 0 && cleaned.length <= 52) {
    title = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  const uncertain: UncertainFields = {};
  if (locResult.uncertainty) uncertain.location = locResult.uncertainty;
  if (dateResult.uncertainty) uncertain.preferredDate = dateResult.uncertainty;
  if (moneyResult.uncertainty) uncertain.budget = moneyResult.uncertainty;
  if (!category && cleaned.length > 0) {
    uncertain.category = 'Could not confidently detect trade category — please choose one.';
  }

  const requirementsParts: string[] = [];
  if (/\b(?:isi|certified|experienced|urgent|morning|evening|weekend|paint\s*cost)\b/i.test(lower)) {
    const reqMatch = cleaned.match(/\b(?:must|need|prefer|urgent|bring)[^.?!]*/i);
    if (reqMatch) requirementsParts.push(reqMatch[0].trim());
  }

  return {
    title,
    category,
    description: cleaned,
    location: locResult.location,
    preferredDate: dateResult.date,
    budget: moneyResult.amount !== undefined ? String(moneyResult.amount) : '',
    materialsProvided,
    requirements: requirementsParts.join('. '),
    uncertain,
  };
}

/**
 * Cautious speech parser for Worker Job Discovery.
 * Extracts profession, skills, location, availability, and minimum wage without inventing gaps.
 */
export function parseWorkerJobSearchSpeech(transcript: string): ParsedWorkerJobSearch {
  const cleaned = transcript.trim();
  const lower = cleaned.toLowerCase();

  const profession = extractProfession(lower);
  const skills = extractSkillsForProfession(lower, profession);
  const locResult = extractLocationCautious(cleaned);
  const dateResult = extractDateCautious(lower);
  const moneyResult = extractMoneyCautious(cleaned);

  let availabilityHint: ParsedWorkerJobSearch['availabilityHint'] = '';
  if (dateResult.hint === 'available_now' || /\b(?:available\s*(?:now|today)|free\s*today|ready\s*to\s*work)\b/.test(lower)) {
    availabilityHint = 'available_now';
  } else if (dateResult.hint === 'available_tomorrow' || /\bwork\s*tomorrow|available\s*tomorrow\b/.test(lower)) {
    availabilityHint = 'available_tomorrow';
  } else if (dateResult.hint === 'weekend') {
    availabilityHint = 'weekend';
  }

  const uncertain: UncertainFields = {};
  if (locResult.uncertainty) uncertain.location = locResult.uncertainty;
  if (moneyResult.uncertainty) uncertain.minimumWage = moneyResult.uncertainty;

  return {
    profession,
    skills,
    location: locResult.location,
    availabilityHint,
    minimumWage: moneyResult.amount !== undefined ? String(moneyResult.amount) : '',
    uncertain,
  };
}

/**
 * Cautious speech parser for Worker Profile self-introduction.
 */
export function parseWorkerProfileSpeech(transcript: string): ParsedWorkerProfile {
  const cleaned = transcript.trim();
  const lower = cleaned.toLowerCase();

  const profession = extractProfession(lower) || undefined;
  const skills = extractSkillsForProfession(lower, profession ?? '');
  const locResult = extractLocationCautious(cleaned);
  const moneyResult = extractMoneyCautious(cleaned);

  const expMatch = cleaned.match(/(\d{1,2})\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)?/i);
  const yearsExperience = expMatch ? Number(expMatch[1]) : undefined;

  const languages: Language[] = [];
  for (const item of LANGUAGE_TOKENS) {
    if (item.tokens.some((tok) => lower.includes(tok))) {
      languages.push(item.lang);
    }
  }

  const phoneMatch = cleaned.match(/(?:\+91[\s-]?)?[6-9]\d{9}/);
  const nameMatch = cleaned.match(/(?:i am|my name is|this is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  const name =
    nameMatch && !/electrician|plumber|painter|carpenter|decorator|helper|looking/i.test(nameMatch[1])
      ? nameMatch[1].trim()
      : undefined;

  return {
    name,
    phone: phoneMatch?.[0],
    profession,
    skills,
    yearsExperience,
    location: locResult.location || undefined,
    minimumWage: moneyResult.amount,
    languages,
  };
}
