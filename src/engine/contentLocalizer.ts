// ============================================================
// VoiceHire — Zero-API Cross-Language Content Localizer
// Translates & transliterates worker profiles, jobs, skills,
// locations, and user-entered text into the viewer's active
// language across all 13 supported VoiceHire languages.
// ============================================================

import type {
  Availability,
  BookingStatus,
  Customer,
  Job,
  Language,
  Profession,
  Worker,
} from '../types/index.ts';
import { TRANSLATIONS } from '../i18n/translations/index.ts';

type LangTextMap = Partial<Record<Language, string>>;

// ---- 1. Script Detection & Brahmic/Latin Transliteration ----

interface ScriptRange {
  langGroup: Language[];
  base: number;
  end: number;
}

const INDIC_RANGES: ScriptRange[] = [
  { langGroup: ['hindi', 'marathi'], base: 0x0900, end: 0x097f },
  { langGroup: ['bengali', 'assamese'], base: 0x0980, end: 0x09ff },
  { langGroup: ['punjabi'], base: 0x0a00, end: 0x0a7f },
  { langGroup: ['gujarati'], base: 0x0a80, end: 0x0aff },
  { langGroup: ['odia'], base: 0x0b00, end: 0x0b7f },
  { langGroup: ['tamil'], base: 0x0b80, end: 0x0bff },
  { langGroup: ['telugu'], base: 0x0c00, end: 0x0c7f },
  { langGroup: ['kannada'], base: 0x0c80, end: 0x0cff },
  { langGroup: ['malayalam'], base: 0x0d00, end: 0x0d7f },
];

const LANG_TO_BASE: Partial<Record<Language, number>> = {
  hindi: 0x0900,
  marathi: 0x0900,
  bengali: 0x0980,
  assamese: 0x0980,
  punjabi: 0x0a00,
  gujarati: 0x0a80,
  odia: 0x0b00,
  tamil: 0x0b80,
  telugu: 0x0c00,
  kannada: 0x0c80,
  malayalam: 0x0d00,
};

// Brahmic offset (0x00..0x7F) -> Roman phonetic equivalent
const INDIC_OFFSET_TO_LATIN: Record<number, string> = {
  0x02: 'n',
  0x03: 'h',
  0x05: 'a',
  0x06: 'aa',
  0x07: 'i',
  0x08: 'ee',
  0x09: 'u',
  0x0a: 'oo',
  0x0b: 'ri',
  0x0e: 'e',
  0x0f: 'e',
  0x10: 'ai',
  0x12: 'o',
  0x13: 'o',
  0x14: 'au',
  0x15: 'k',
  0x16: 'kh',
  0x17: 'g',
  0x18: 'gh',
  0x19: 'ng',
  0x1a: 'ch',
  0x1b: 'chh',
  0x1c: 'j',
  0x1d: 'jh',
  0x1e: 'ny',
  0x1f: 't',
  0x20: 'th',
  0x21: 'd',
  0x22: 'dh',
  0x23: 'n',
  0x24: 't',
  0x25: 'th',
  0x26: 'd',
  0x27: 'dh',
  0x28: 'n',
  0x2a: 'p',
  0x2b: 'ph',
  0x2c: 'b',
  0x2d: 'bh',
  0x2e: 'm',
  0x2f: 'y',
  0x30: 'r',
  0x31: 'r',
  0x32: 'l',
  0x33: 'l',
  0x35: 'v',
  0x36: 'sh',
  0x37: 'sh',
  0x38: 's',
  0x39: 'h',
  0x3e: 'a',
  0x3f: 'i',
  0x40: 'ee',
  0x41: 'u',
  0x42: 'oo',
  0x43: 'ri',
  0x46: 'e',
  0x47: 'e',
  0x48: 'ai',
  0x4a: 'o',
  0x4b: 'o',
  0x4c: 'au',
  0x4d: '', // virama / halant
};

const CONSONANT_OFFSETS = new Set<number>([
  0x15, 0x16, 0x17, 0x18, 0x19,
  0x1a, 0x1b, 0x1c, 0x1d, 0x1e,
  0x1f, 0x20, 0x21, 0x22, 0x23,
  0x24, 0x25, 0x26, 0x27, 0x28,
  0x2a, 0x2b, 0x2c, 0x2d, 0x2e,
  0x2f, 0x30, 0x31, 0x32, 0x33,
  0x35, 0x36, 0x37, 0x38, 0x39,
]);

const MATRA_OFFSETS = new Set<number>([
  0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x46, 0x47, 0x48, 0x4a, 0x4b, 0x4c, 0x4d,
]);

function detectIndicBase(code: number): number | null {
  for (const r of INDIC_RANGES) {
    if (code >= r.base && code <= r.end) return r.base;
  }
  return null;
}

const URDU_TO_LATIN: Record<string, string> = {
  ا: 'a', آ: 'aa', ب: 'b', پ: 'p', ت: 't', ٹ: 't', ث: 's', ج: 'j', چ: 'ch',
  ح: 'h', خ: 'kh', د: 'd', ڈ: 'd', ذ: 'z', ر: 'r', ڑ: 'r', ز: 'z', ژ: 'zh',
  س: 's', ش: 'sh', ص: 's', ض: 'z', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f',
  ق: 'q', ک: 'k', گ: 'g', ل: 'l', م: 'm', ن: 'n', ں: 'n', و: 'o', ہ: 'h',
  ھ: 'h', ی: 'i', ے: 'e',
};

export function indicToLatin(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = ch.charCodeAt(0);
    const base = detectIndicBase(code);
    if (base !== null) {
      const off = code - base;
      // Indic digits 0x66..0x6F
      if (off >= 0x66 && off <= 0x6f) {
        out += String(off - 0x66);
        continue;
      }
      const mapped = INDIC_OFFSET_TO_LATIN[off];
      if (mapped !== undefined) {
        out += mapped;
        if (CONSONANT_OFFSETS.has(off)) {
          const nextCode = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
          const nextBase = detectIndicBase(nextCode);
          const nextOff = nextBase !== null ? nextCode - nextBase : -1;
          if (!MATRA_OFFSETS.has(nextOff) && i + 1 < text.length && text[i + 1] !== ' ') {
            out += 'a';
          }
        }
      }
      continue;
    }
    if (URDU_TO_LATIN[ch]) {
      out += URDU_TO_LATIN[ch];
      continue;
    }
    out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

const LATIN_DIGRAPHS: Array<[string, number]> = [
  ['kh', 0x16], ['gh', 0x18], ['chh', 0x1b], ['ch', 0x1a], ['jh', 0x1d],
  ['th', 0x25], ['dh', 0x27], ['ph', 0x2b], ['bh', 0x2d], ['sh', 0x36],
  ['aa', 0x3e], ['ee', 0x40], ['oo', 0x42], ['ai', 0x48], ['au', 0x4c],
];

const LATIN_CONSONANTS: Record<string, number> = {
  k: 0x15, c: 0x15, q: 0x15,
  g: 0x17,
  j: 0x1c, z: 0x1c,
  t: 0x24,
  d: 0x26,
  n: 0x28,
  p: 0x2a, f: 0x2b,
  b: 0x2c,
  m: 0x2e,
  y: 0x2f,
  r: 0x30,
  l: 0x32,
  v: 0x35, w: 0x35,
  s: 0x38,
  h: 0x39,
};

const LATIN_INDEPENDENT_VOWELS: Record<string, number> = {
  a: 0x05, aa: 0x06, i: 0x07, ee: 0x08, u: 0x09, oo: 0x0a, e: 0x0f, ai: 0x10, o: 0x13, au: 0x14,
};

const LATIN_MATRAS: Record<string, number> = {
  a: -1, aa: 0x3e, i: 0x3f, ee: 0x40, u: 0x41, oo: 0x42, e: 0x47, ai: 0x48, o: 0x4b, au: 0x4c,
};

const LATIN_TO_URDU: Record<string, string> = {
  kh: 'خ', gh: 'غ', ch: 'چ', sh: 'ش', th: 'تھ', dh: 'دھ', ph: 'پھ', bh: 'بھ',
  a: 'ا', b: 'ب', c: 'ک', d: 'د', e: 'ے', f: 'ف', g: 'گ', h: 'ہ', i: 'ی',
  j: 'ج', k: 'ک', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'پ', q: 'ق', r: 'ر',
  s: 'س', t: 'ت', u: 'و', v: 'و', w: 'و', x: 'کس', y: 'ی', z: 'ز',
};

function latinToUrdu(text: string): string {
  const lower = text.toLowerCase();
  let out = '';
  let i = 0;
  while (i < lower.length) {
    const two = lower.slice(i, i + 2);
    if (LATIN_TO_URDU[two]) {
      out += LATIN_TO_URDU[two];
      i += 2;
      continue;
    }
    const one = lower[i];
    out += LATIN_TO_URDU[one] ?? text[i];
    i += 1;
  }
  return out;
}

export function latinToIndic(text: string, targetLang: Language): string {
  if (targetLang === 'english') return text;
  if (targetLang === 'urdu') return latinToUrdu(text);
  const base = LANG_TO_BASE[targetLang];
  if (!base) return text;

  const lower = text.toLowerCase();
  let out = '';
  let i = 0;
  let prevWasConsonant = false;

  while (i < lower.length) {
    const ch = lower[i];
    if (!/[a-z]/.test(ch)) {
      if (prevWasConsonant && ch === ' ') {
        prevWasConsonant = false;
      }
      out += text[i];
      i += 1;
      prevWasConsonant = false;
      continue;
    }

    // Check digraph vowels when following a consonant
    let matched = false;
    for (const [dig, off] of LATIN_DIGRAPHS) {
      if (lower.startsWith(dig, i)) {
        if (off >= 0x3e && off <= 0x4c) {
          if (prevWasConsonant) {
            out += String.fromCharCode(base + off);
            prevWasConsonant = false;
          } else {
            const indep = LATIN_INDEPENDENT_VOWELS[dig] ?? 0x05;
            out += String.fromCharCode(base + indep);
          }
        } else {
          if (prevWasConsonant) {
            out += String.fromCharCode(base + 0x4d); // halant
          }
          out += String.fromCharCode(base + off);
          prevWasConsonant = true;
        }
        i += dig.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    // Single vowel
    if (LATIN_MATRAS[ch] !== undefined) {
      if (prevWasConsonant) {
        const matra = LATIN_MATRAS[ch];
        if (matra > 0) {
          out += String.fromCharCode(base + matra);
        }
        prevWasConsonant = false;
      } else {
        out += String.fromCharCode(base + (LATIN_INDEPENDENT_VOWELS[ch] ?? 0x05));
      }
      i += 1;
      continue;
    }

    // Single consonant
    const cOff = LATIN_CONSONANTS[ch];
    if (cOff !== undefined) {
      if (prevWasConsonant) {
        out += String.fromCharCode(base + 0x4d);
      }
      out += String.fromCharCode(base + cOff);
      prevWasConsonant = true;
      i += 1;
      continue;
    }

    out += text[i];
    prevWasConsonant = false;
    i += 1;
  }

  return out;
}

export function transliterateText(text: string, targetLang: Language): string {
  if (!text.trim()) return text;
  if (targetLang === 'english') {
    // Convert any Indic/Urdu characters to readable Title-Case Latin
    const hasNonAscii = Array.from(text).some((ch) => ch.charCodeAt(0) > 0x7f);
    if (!hasNonAscii) return text;
    const latin = indicToLatin(text);
    return latin.replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }

  // First normalize any foreign Indic/Urdu script to Latin, then convert to targetLang script
  const targetBase = LANG_TO_BASE[targetLang];
  let hasForeignScript = false;
  let hasLatin = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (/[A-Za-z]/.test(text[i])) hasLatin = true;
    const b = detectIndicBase(code);
    if (b !== null && b !== targetBase) hasForeignScript = true;
    if (targetLang !== 'urdu' && code >= 0x0600 && code <= 0x06ff) hasForeignScript = true;
    if (targetLang === 'urdu' && b !== null) hasForeignScript = true;
  }

  if (!hasForeignScript && !hasLatin) return text;
  const intermediate = hasForeignScript ? indicToLatin(text) : text;
  return latinToIndic(intermediate, targetLang);
}

// ---- 2. Domain Dictionaries (Skills, Locations, Statuses, Common Phrases) ----

const SKILL_ENTRIES: Array<LangTextMap & { aliases?: string[] }> = [
  {
    english: 'House Wiring',
    telugu: 'హౌస్ వైరింగ్',
    hindi: 'हाउस वायरिंग',
    tamil: 'வீட்டு வயரிங்',
    kannada: 'ಮನೆ ವೈರಿಂಗ್',
    malayalam: 'ഹൗസ് വയറിംഗ്',
    bengali: 'হাউস ওয়্যারিং',
    marathi: 'घरगुती वायरिंग',
    gujarati: 'હાઉસ વાયરિંગ',
    punjabi: 'ਹਾਊਸ ਵਾਇਰਿੰਗ',
    odia: 'ଘର ୱାୟାରିଂ',
    assamese: 'ঘৰৰ ৱায়াৰিং',
    urdu: 'ہاؤس وائرنگ',
    aliases: ['wiring', 'వైరింగ్', 'वायरिंग'],
  },
  {
    english: 'Fan & Light Fitting',
    telugu: 'ఫ్యాన్ మరియు లైట్ ఫిట్టింగ్',
    hindi: 'पंखा और लाइट फिटिंग',
    tamil: 'மின்விசிறி மற்றும் விளக்கு பொருத்துதல்',
    kannada: 'ಫ್ಯಾನ್ ಮತ್ತು ಲೈಟ್ ಫಿಟ್ಟಿಂಗ್',
    malayalam: 'ഫാൻ & ലൈറ്റ് ഫിറ്റിംഗ്',
    bengali: 'ফ্যান ও লাইট ফিটিং',
    marathi: 'पंखा आणि लाईट फिटिंग',
    gujarati: 'પંખો અને લાઇટ ફિટિંગ',
    punjabi: 'ਪੱਖਾ ਅਤੇ ਲਾਈਟ ਫਿਟਿੰਗ',
    odia: 'ଫ୍ୟାନ୍ ଓ ଲାଇଟ୍ ଫିଟିଂ',
    assamese: 'ফেন আৰু লাইট ফিটিং',
    urdu: 'پنکھا اور لائٹ فٹنگ',
  },
  {
    english: 'MCB & Fuse Repair',
    telugu: 'MCB మరియు ఫ్యూజ్ రిపేర్',
    hindi: 'एमसीबी और फ्यूज मरम्मत',
    tamil: 'MCB மற்றும் பியூஸ் பழுது',
    kannada: 'MCB ಮತ್ತು ಫ್ಯೂಸ್ ರಿಪೇರಿ',
    malayalam: 'MCB & ഫ്യൂസ് റിപ്പയർ',
    bengali: 'এমসিবি ও ফিউজ মেরামত',
    marathi: 'MCB आणि फ्यूज दुरुस्ती',
    gujarati: 'MCB અને ફ્યુઝ રિપેર',
    punjabi: 'MCB ਅਤੇ ਫਿਊਜ਼ ਮੁਰੰਮਤ',
    odia: 'MCB ଓ ଫ୍ୟୁଜ୍ ମରାମତି',
    assamese: 'MCB আৰু ফিউজ মেৰামতি',
    urdu: 'ایم سی بی اور فیوز مرمت',
  },
  {
    english: 'Inverter Setup',
    telugu: 'ఇన్వర్టర్ సెటప్',
    hindi: 'इन्वर्टर सेटअप',
    tamil: 'இன்வெர்ட்டர் அமைப்பு',
    kannada: 'ಇನ್ವರ್ಟರ್ ಸೆಟಪ್',
    malayalam: 'ഇൻവെർട്ടർ സെറ്റപ്പ്',
    bengali: 'ইনভার্টার সেটআপ',
    marathi: 'इन्व्हर्टर सेटअप',
    gujarati: 'ઇન્વર્ટર સેટઅપ',
    punjabi: 'ਇਨਵਰਟਰ ਸੈੱਟਅੱਪ',
    odia: 'ଇନଭର୍ଟର ସେଟଅପ୍',
    assamese: 'ইনভাৰ্টাৰ ছেটআপ',
    urdu: 'انورٹر سیٹ اپ',
  },
  {
    english: 'Pipe Fitting',
    telugu: 'పైపు ఫిట్టింగ్',
    hindi: 'पाइप फिटिंग',
    tamil: 'குழாய் பொருத்துதல்',
    kannada: 'ಪೈಪ್ ಫಿಟ್ಟಿಂಗ್',
    malayalam: 'പൈപ്പ് ഫിറ്റിംഗ്',
    bengali: 'পাইপ ফিটিং',
    marathi: 'पाईप फिटिंग',
    gujarati: 'પાઇપ ફિટિંગ',
    punjabi: 'ਪਾਈਪ ਫਿਟਿੰਗ',
    odia: 'ପାଇପ୍ ଫିଟିଂ',
    assamese: 'পাইপ ফিটিং',
    urdu: 'پائپ فٹنگ',
  },
  {
    english: 'Tap & Sink Repair',
    telugu: 'ట్యాప్ మరియు సింక్ రిపేర్',
    hindi: 'नल और सिंक मरम्मत',
    tamil: 'குழாய் மற்றும் சிங்க் பழுது',
    kannada: 'ಟ್ಯಾಪ್ ಮತ್ತು ಸಿಂಕ್ ರಿಪೇರಿ',
    malayalam: 'ടാപ്പ് & സിങ്ക് റിപ്പയർ',
    bengali: 'কল ও সিঙ্ক মেরামত',
    marathi: 'नळ आणि सिंक दुरुस्ती',
    gujarati: 'નળ અને સિંક રિપેર',
    punjabi: 'ਟੂਟੀ ਅਤੇ ਸਿੰਕ ਮੁਰੰਮਤ',
    odia: 'ଟ୍ୟାପ୍ ଓ ସିଙ୍କ ମରାମତି',
    assamese: 'টেপ আৰু ছিংক মেৰামতি',
    urdu: 'نل اور سنک مرمت',
  },
  {
    english: 'Motor Installation',
    telugu: 'మోటార్ ఇన్‌స్టాలేషన్',
    hindi: 'मोटर इंस्टॉलेशन',
    tamil: 'மோட்டார் பொருத்துதல்',
    kannada: 'ಮೋಟಾರ್ ಅಳವಡಿಕೆ',
    malayalam: 'മോട്ടോർ ഇൻസ്റ്റലേഷൻ',
    bengali: 'মোটর ইনস্টলেশন',
    marathi: 'मोटर बसवणे',
    gujarati: 'મોટર ઇન્સ્ટોલેશન',
    punjabi: 'ਮੋਟਰ ਇੰਸਟਾਲੇਸ਼ਨ',
    odia: 'ମୋଟର ସ୍ଥାପନ',
    assamese: 'মটৰ সংস্থাপন',
    urdu: 'موٹر انسٹالیشن',
  },
  {
    english: 'Tank Cleaning',
    telugu: 'ట్యాంక్ శుభ్రపరచడం',
    hindi: 'टैंक सफाई',
    tamil: 'தொட்டி சுத்தம்',
    kannada: 'ಟ್ಯಾಂಕ್ ಶುಚಿಗೊಳಿಸುವಿಕೆ',
    malayalam: 'ടാങ്ക് ക്ലീനിംഗ്',
    bengali: 'ট্যাঙ্ক পরিষ্কার',
    marathi: 'टाकी स्वच्छता',
    gujarati: 'ટાંકી સફાઈ',
    punjabi: 'ਟੈਂਕੀ ਸਫਾਈ',
    odia: 'ଟାଙ୍କି ସଫା',
    assamese: 'টেংক চাফা কৰা',
    urdu: 'ٹینک صفائی',
  },
  {
    english: 'Wall Painting',
    telugu: 'గోడల పెయింటింగ్',
    hindi: 'दीवार पेंटिंग',
    tamil: 'சுவர் வண்ணம் பூசுதல்',
    kannada: 'ಗೋಡೆ ಪೇಂಟಿಂಗ್',
    malayalam: 'ചുമർ പെയിന്റിംഗ്',
    bengali: 'দেয়াল পেইন্টিং',
    marathi: 'भिंती रंगवणे',
    gujarati: 'દીવાલ પેઇન્ટિંગ',
    punjabi: 'ਕੰਧ ਪੇਂਟਿੰਗ',
    odia: 'କାନ୍ଥ ରଙ୍ଗ',
    assamese: 'বেৰ ৰং কৰা',
    urdu: 'دیوار پینٹنگ',
    aliases: ['painting', 'పెయింటింగ్', 'पेंटिंग'],
  },
  {
    english: 'Wall Putty',
    telugu: 'వాల్ పుట్టీ',
    hindi: 'वॉल पुट्टी',
    tamil: 'வால் புட்டி',
    kannada: 'ವಾಲ್ ಪುಟ್ಟಿ',
    malayalam: 'വാൾ പുട്ടി',
    bengali: 'ওয়াল পুটি',
    marathi: 'वॉल पुट्टी',
    gujarati: 'વોલ પુટ્ટી',
    punjabi: 'ਵਾਲ ਪੁੱਟੀ',
    odia: 'ୱାଲ୍ ପୁଟି',
    assamese: 'ৱাল পুটি',
    urdu: 'وال پٹی',
    aliases: ['putty', 'పుట్టీ', 'पुट्टी'],
  },
  {
    english: 'Waterproofing',
    telugu: 'వాటర్‌ప్రూఫింగ్',
    hindi: 'वॉटरप्रूफिंग',
    tamil: 'நீர்ப்புகா பூச்சு',
    kannada: 'ವಾಟರ್‌ಪ್ರೂಫಿಂಗ್',
    malayalam: 'വാട്ടർപ്രൂഫിംഗ്',
    bengali: 'ওয়াটারপ্রুফিং',
    marathi: 'वॉटरप्रूफिंग',
    gujarati: 'વોટરપ્રૂફિંગ',
    punjabi: 'ਵਾਟਰਪਰੂਫਿੰਗ',
    odia: 'ୱାଟରପ୍ରୁଫିଂ',
    assamese: 'ৱাটাৰপ্ৰুফিং',
    urdu: 'واٹر پروفنگ',
  },
  {
    english: 'Texture Finish',
    telugu: 'టెక్స్‌చర్ ఫినిష్',
    hindi: 'टेक्सचर फिनिश',
    tamil: 'டெக்ஸ்சர் பூச்சு',
    kannada: 'ಟೆಕ್ಸ್‌ಚರ್ ಫಿನಿಶ್',
    malayalam: 'ടെക്സ്ചർ ഫിനിഷ്',
    bengali: 'টেক্সচার ফিনিশ',
    marathi: 'टेक्सचर फिनिश',
    gujarati: 'ટેક્સચર ફિનિશ',
    punjabi: 'ਟੈਕਸਚਰ ਫਿਨਿਸ਼',
    odia: 'ଟେକ୍ସଚର ଫିନିସ୍',
    assamese: 'টেক্সচাৰ ফিনিছ',
    urdu: 'ٹیکسچر فنش',
  },
  {
    english: 'Wood Polish',
    telugu: 'వుడ్ పాలిష్',
    hindi: 'वुड पॉलिश',
    tamil: 'மர பாலிஷ்',
    kannada: 'ಮರದ ಪಾಲಿಶ್',
    malayalam: 'വുഡ് പോളിഷ്',
    bengali: 'কাঠের পালিশ',
    marathi: 'लाकूड पॉलिश',
    gujarati: 'લાકડાની પોલિશ',
    punjabi: 'ਲੱਕੜ ਪਾਲਿਸ਼',
    odia: 'କାଠ ପଲିସ୍',
    assamese: 'কাঠ পালিছ',
    urdu: 'لکڑی پالش',
  },
  {
    english: 'Door & Window Fitting',
    telugu: 'తలుపు మరియు కిటికీ ఫిట్టింగ్',
    hindi: 'दरवाजा और खिड़की फिटिंग',
    tamil: 'கதவு மற்றும் ஜன்னல் பொருத்துதல்',
    kannada: 'ಬಾಗಿಲು ಮತ್ತು ಕಿಟಕಿ ಫಿಟ್ಟಿಂಗ್',
    malayalam: 'വാതിലും ജനലും ഫിറ്റിംഗ്',
    bengali: 'দরজা ও জানালা ফিটিং',
    marathi: 'दार आणि खिडकी फिटिंग',
    gujarati: 'દરવાજા અને બારી ફિટિંગ',
    punjabi: 'ਦਰਵਾਜ਼ਾ ਅਤੇ ਖਿੜਕੀ ਫਿਟਿੰਗ',
    odia: 'କବାଟ ଓ ଝରକା ଫିଟିଂ',
    assamese: 'দুৱাৰ আৰু খিৰিকী ফিটিং',
    urdu: 'دروازہ اور کھڑکی فٹنگ',
  },
  {
    english: 'Furniture Repair',
    telugu: 'ఫర్నిచర్ రిపేర్',
    hindi: 'फर्नीचर मरम्मत',
    tamil: 'மரச்சாமான் பழுது',
    kannada: 'ಪೀಠೋಪಕರಣ ರಿಪೇರಿ',
    malayalam: 'ഫർണിച്ചർ റിപ്പയർ',
    bengali: 'আসবাবপত্র মেরামত',
    marathi: 'फर्निचर दुरुस्ती',
    gujarati: 'ફર્નિચર રિપેર',
    punjabi: 'ਫਰਨੀਚਰ ਮੁਰੰਮਤ',
    odia: 'ଆସବାବପତ୍ର ମରାମତି',
    assamese: 'আচবাব মেৰামতি',
    urdu: 'فرنیچر مرمت',
  },
  {
    english: 'Deep Cleaning',
    telugu: 'డీప్ క్లీనింగ్',
    hindi: 'डीप क्लीनिंग',
    tamil: 'ஆழமான சுத்தம்',
    kannada: 'ಡೀಪ್ ಕ್ಲೀನಿಂಗ್',
    malayalam: 'ഡീപ്പ് ക്ലീനിംഗ്',
    bengali: 'ডিপ ক্লিনিং',
    marathi: 'डीप क्लिनिंग',
    gujarati: 'ડીપ ક્લિનિંગ',
    punjabi: 'ਡੀਪ ਕਲੀਨਿੰਗ',
    odia: 'ଡିପ୍ କ୍ଲିନିଂ',
    assamese: 'ডিপ ক্লিনিং',
    urdu: 'ڈیپ کلیننگ',
    aliases: ['cleaning', 'శుభ్రత', 'सफाई'],
  },
  {
    english: 'Flower Decoration',
    telugu: 'పూల అలంకరణ',
    hindi: 'फूलों की सजावट',
    tamil: 'மலர் அலங்காரம்',
    kannada: 'ಹೂವಿನ ಅಲಂಕಾರ',
    malayalam: 'പൂവ് അലങ്കാരം',
    bengali: 'ফুলের সাজসজ্জা',
    marathi: 'फुलांची सजावट',
    gujarati: 'ફૂલોની સજાવટ',
    punjabi: 'ਫੁੱਲਾਂ ਦੀ ਸਜਾਵਟ',
    odia: 'ଫୁଲ ସଜା',
    assamese: 'ফুলৰ সজ্জা',
    urdu: 'پھولوں کی سجاوٹ',
  },
];

const LOCATION_ENTRIES: Array<LangTextMap & { aliases?: string[] }> = [
  {
    english: 'Chittoor',
    telugu: 'చిత్తూరు',
    hindi: 'चित्तूर',
    tamil: 'சித்தூர்',
    kannada: 'ಚಿತ್ತೂರು',
    malayalam: 'ചിറ്റൂർ',
    bengali: 'চিত্তুর',
    marathi: 'चित्तूर',
    gujarati: 'ચિત્તૂર',
    punjabi: 'ਚਿੱਤੂਰ',
    odia: 'ଚିତ୍ତୁର',
    assamese: 'চিত্তুৰ',
    urdu: 'چتور',
  },
  {
    english: 'Chittoor Town',
    telugu: 'చిత్తూరు టౌన్',
    hindi: 'चित्तूर टाउन',
    tamil: 'சித்தூர் டவுன்',
    kannada: 'ಚಿತ್ತೂರು ಟೌನ್',
    malayalam: 'ചിറ്റൂർ ടൗൺ',
    bengali: 'চিত্তুর টাউন',
    marathi: 'चित्तूर टाउन',
    gujarati: 'ચિત્તૂર ટાઉન',
    punjabi: 'ਚਿੱਤੂਰ ਟਾਊਨ',
    odia: 'ଚିତ୍ତୁର ଟାଉନ୍',
    assamese: 'চিত্তুৰ টাউন',
    urdu: 'چتور ٹاؤن',
  },
  {
    english: 'Tirupati',
    telugu: 'తిరుపతి',
    hindi: 'तिरुपति',
    tamil: 'திருப்பதி',
    kannada: 'ತಿರುಪತಿ',
    malayalam: 'തിരുപ്പതി',
    bengali: 'তিরুপতি',
    marathi: 'तिरुपती',
    gujarati: 'તિરુપતિ',
    punjabi: 'ਤਿਰੂਪਤੀ',
    odia: 'ତିରୁପତି',
    assamese: 'তিৰুপতি',
    urdu: 'تروپتی',
  },
  {
    english: 'Madanapalle',
    telugu: 'మదనపల్లె',
    hindi: 'मदनपल्ले',
    tamil: 'மதனப்பள்ளி',
    kannada: 'ಮದನಪಲ್ಲೆ',
    malayalam: 'മദനപ്പള്ളെ',
    bengali: 'মদনপল্লে',
    marathi: 'मदनपल्ले',
    gujarati: 'મદનપલ્લે',
    punjabi: 'ਮਦਨਪੱਲੇ',
    odia: 'ମଦନପଲ୍ଲେ',
    assamese: 'মদনপল্লে',
    urdu: 'مدنپلے',
  },
  {
    english: 'Srikalahasti',
    telugu: 'శ్రీకాళహస్తి',
    hindi: 'श्रीकालहस्ती',
    tamil: 'ஸ்ரீகாளஹஸ்தி',
    kannada: 'ಶ್ರೀಕಾಳಹಸ್ತಿ',
    malayalam: 'ശ്രീകാളഹസ്തി',
    bengali: 'শ্রীকালহস্তি',
    marathi: 'श्रीकालहस्ती',
    gujarati: 'શ્રીકાલહસ્તી',
    punjabi: 'ਸ੍ਰੀਕਾਲਹਸਤੀ',
    odia: 'ଶ୍ରୀକାଳହସ୍ତି',
    assamese: 'শ্ৰীকালহস্তি',
    urdu: 'سری کالہستی',
  },
  {
    english: 'Palamaner',
    telugu: 'పలమనేరు',
    hindi: 'पलमनेर',
    tamil: 'பலமனேர்',
    kannada: 'ಪಲಮನೇರು',
    malayalam: 'പലമനേർ',
    bengali: 'পলমনের',
    marathi: 'पलमनेर',
    gujarati: 'પલમનેર',
    punjabi: 'ਪਲਮਨੇਰ',
    odia: 'ପଲମନେର',
    assamese: 'পলমনেৰ',
    urdu: 'پلمنیر',
  },
  {
    english: 'Puttur',
    telugu: 'పుత్తూరు',
    hindi: 'पुत्तूर',
    tamil: 'புத்தூர்',
    kannada: 'ಪುತ್ತೂರು',
    malayalam: 'പുത്തൂർ',
    bengali: 'পুত্তুর',
    marathi: 'पुत्तूर',
    gujarati: 'પુત્તૂર',
    punjabi: 'ਪੁੱਤੂਰ',
    odia: 'ପୁତ୍ତୁର',
    assamese: 'পুত্তুৰ',
    urdu: 'پتور',
  },
  {
    english: 'Nagari',
    telugu: 'నగరి',
    hindi: 'नगरी',
    tamil: 'நகரி',
    kannada: 'ನಗರಿ',
    malayalam: 'നഗരി',
    bengali: 'নগরী',
    marathi: 'नगरी',
    gujarati: 'નગરી',
    punjabi: 'ਨਗਰੀ',
    odia: 'ନଗରୀ',
    assamese: 'নগৰী',
    urdu: 'نگری',
  },
  {
    english: 'Kuppam',
    telugu: 'కుప్పం',
    hindi: 'कुप्पम',
    tamil: 'குப்பம்',
    kannada: 'ಕುಪ್ಪಂ',
    malayalam: 'കുപ്പം',
    bengali: 'কুপ্পাম',
    marathi: 'कुप्पम',
    gujarati: 'કુપ્પમ',
    punjabi: 'ਕੁੱਪਮ',
    odia: 'କୁପ୍ପମ୍',
    assamese: 'কুপ্পম',
    urdu: 'کپم',
  },
  {
    english: 'Kattamanchi',
    telugu: 'కట్టమంచి',
    hindi: 'कट्टमंची',
    tamil: 'கட்டமஞ்சி',
    kannada: 'ಕಟ್ಟಮಂಚಿ',
    malayalam: 'കട്ടമഞ്ചി',
    bengali: 'কাট্টামাঞ্চি',
    marathi: 'कट्टमंची',
    gujarati: 'કટ્ટમંચી',
    punjabi: 'ਕੱਟਮੰਚੀ',
    odia: 'କଟ୍ଟମଞ୍ଚି',
    assamese: 'কট্টমাঞ্চি',
    urdu: 'کٹامنچی',
  },
  {
    english: 'Greamspet',
    telugu: 'గ్రీమ్స్‌పేట',
    hindi: 'ग्रीम्सपेट',
    tamil: 'கிரீம்ஸ்பேட்டை',
    kannada: 'ಗ್ರೀಮ್ಸ್‌ಪೇಟೆ',
    malayalam: 'ഗ്രീംസ്പേട്ട്',
    bengali: 'গ্রিমসপেট',
    marathi: 'ग्रीम्सपेट',
    gujarati: 'ગ્રીમ્સપેટ',
    punjabi: 'ਗ੍ਰੀਮਜ਼ਪੇਟ',
    odia: 'ଗ୍ରିମ୍ସପେଟ୍',
    assamese: 'গ্ৰীমছপেট',
    urdu: 'گریمس پیٹ',
  },
  {
    english: 'Kongareddypalle',
    telugu: 'కొంగారెడ్డిపల్లె',
    hindi: 'कोंगारेड्डीपल्ले',
    tamil: 'கொங்காரெட்டிபள்ளி',
    kannada: 'ಕೊಂಗಾರೆಡ್ಡಿಪಲ್ಲೆ',
    malayalam: 'കൊങ്കറെഡ്ഡിപ്പള്ളെ',
    bengali: 'কোঙ্গারেড্ডিপল্লে',
    marathi: 'कोंगारेड्डीपल्ले',
    gujarati: 'કોંગારેડ્ડીપલ્લે',
    punjabi: 'ਕੋਂਗਾਰੈੱਡੀਪੱਲੇ',
    odia: 'କୋଙ୍ଗାରେଡ୍ଡିପଲ୍ଲେ',
    assamese: 'কোংগাৰেড্ডিপল্লে',
    urdu: 'کونگاریڈی پلے',
  },
  {
    english: 'Murukambattu',
    telugu: 'మురుకంబట్టు',
    hindi: 'मुरुकंबट्टू',
    tamil: 'முருகம்பட்டு',
    kannada: 'ಮುರುಕಂಬಟ್ಟು',
    malayalam: 'മുരുകമ്പട്ട്',
    bengali: 'মুরুকাম্বাট্টু',
    marathi: 'मुरुकंबट्टू',
    gujarati: 'મુરુકંબટ્ટુ',
    punjabi: 'ਮੁਰੂਕੰਬੱਟੂ',
    odia: 'ମୁରୁକମ୍ବାଟ୍ଟୁ',
    assamese: 'মুৰুকাম্বাট্টু',
    urdu: 'مروکم بٹو',
  },
  {
    english: 'Hyderabad',
    telugu: 'హైదరాబాద్',
    hindi: 'हैदराबाद',
    tamil: 'ஹைதராபாத்',
    kannada: 'ಹೈದರಾಬಾದ್',
    malayalam: 'ഹൈദരാബാദ്',
    bengali: 'হায়দরাবাদ',
    marathi: 'हैदराबाद',
    gujarati: 'હૈદરાબાદ',
    punjabi: 'ਹੈਦਰਾਬਾਦ',
    odia: 'ହାଇଦ୍ରାବାଦ',
    assamese: 'হায়দৰাবাদ',
    urdu: 'حیدرآباد',
  },
  {
    english: 'Chennai',
    telugu: 'చెన్నై',
    hindi: 'चेन्नई',
    tamil: 'சென்னை',
    kannada: 'ಚೆನ್ನೈ',
    malayalam: 'ചെന്നൈ',
    bengali: 'চেন্নাই',
    marathi: 'चेन्नई',
    gujarati: 'ચેન્નઈ',
    punjabi: 'ਚੇਨਈ',
    odia: 'ଚେନ୍ନାଇ',
    assamese: 'চেন্নাই',
    urdu: 'چنئی',
  },
  {
    english: 'Bengaluru',
    telugu: 'బెంగళూరు',
    hindi: 'बेंगलुरु',
    tamil: 'பெங்களூரு',
    kannada: 'ಬೆಂಗಳೂರು',
    malayalam: 'ബെംഗളൂരു',
    bengali: 'বেঙ্গালুরু',
    marathi: 'बेंगळुरू',
    gujarati: 'બેંગલુરુ',
    punjabi: 'ਬੈਂਗਲੁਰੂ',
    odia: 'ବେଙ୍ଗାଲୁରୁ',
    assamese: 'বেংগালুৰু',
    urdu: 'بنگلورو',
    aliases: ['bangalore'],
  },
];

const BOOKING_STATUS_LOCALIZED: Record<Language, Record<BookingStatus, string>> = {
  english: {
    posted: 'Job Posted',
    worker_selected: 'Worker Selected',
    worker_accepted: 'Worker Accepted',
    scope_confirmed: 'Scope & Price Confirmed',
    booking_confirmed: 'Booking Confirmed',
    work_started: 'Work Started',
    work_completed: 'Work Completed',
    completion_confirmed: 'Completed & Confirmed',
  },
  telugu: {
    posted: 'పని పోస్ట్ చేయబడింది',
    worker_selected: 'పనివారు ఎంపికయ్యారు',
    worker_accepted: 'పనివారు అంగీకరించారు',
    scope_confirmed: 'పని & ధర ఖరారైంది',
    booking_confirmed: 'బుకింగ్ ఖరారైంది',
    work_started: 'పని మొదలైంది',
    work_completed: 'పని పూర్తయింది',
    completion_confirmed: 'పూర్తయి నిర్ధారించబడింది',
  },
  hindi: {
    posted: 'काम पोस्ट किया गया',
    worker_selected: 'कामगार चुना गया',
    worker_accepted: 'कामगार ने स्वीकार किया',
    scope_confirmed: 'काम और दाम तय',
    booking_confirmed: 'बुकिंग पक्की हुई',
    work_started: 'काम शुरू हुआ',
    work_completed: 'काम पूरा हुआ',
    completion_confirmed: 'पूर्ण और सत्यापित',
  },
  tamil: {
    posted: 'வேலை பதிவிடப்பட்டது',
    worker_selected: 'தொழிலாளி தேர்வு',
    worker_accepted: 'தொழிலாளி ஏற்றார்',
    scope_confirmed: 'வேலை & விலை உறுதி',
    booking_confirmed: 'முன்பதிவு உறுதி',
    work_started: 'வேலை தொடங்கியது',
    work_completed: 'வேலை முடிந்தது',
    completion_confirmed: 'முடிந்து உறுதிசெய்யப்பட்டது',
  },
  kannada: {
    posted: 'ಕೆಲಸ ಪೋಸ್ಟ್ ಆಗಿದೆ',
    worker_selected: 'ಕಾರ್ಮಿಕರ ಆಯ್ಕೆ',
    worker_accepted: 'ಕಾರ್ಮಿಕ ಒಪ್ಪಿದ್ದಾರೆ',
    scope_confirmed: 'ಕೆಲಸ ಮತ್ತು ದರ ಖಚಿತ',
    booking_confirmed: 'ಬುಕಿಂಗ್ ಖಚಿತವಾಗಿದೆ',
    work_started: 'ಕೆಲಸ ಪ್ರಾರಂಭವಾಗಿದೆ',
    work_completed: 'ಕೆಲಸ ಪೂರ್ಣಗೊಂಡಿದೆ',
    completion_confirmed: 'ಪೂರ್ಣಗೊಂಡು ದೃಢೀಕರಿಸಲಾಗಿದೆ',
  },
  malayalam: {
    posted: 'ജോലി പോസ്റ്റ് ചെയ്തു',
    worker_selected: 'തൊഴിലാളിയെ തിരഞ്ഞെടുത്തു',
    worker_accepted: 'തൊഴിലാളി സമ്മതിച്ചു',
    scope_confirmed: 'ജോലിയും നിരക്കും ഉറപ്പിച്ചു',
    booking_confirmed: 'ബുക്കിംഗ് സ്ഥിരീകരിച്ചു',
    work_started: 'ജോലി തുടങ്ങി',
    work_completed: 'ജോലി പൂർത്തിയായി',
    completion_confirmed: 'പൂർത്തിയായി സ്ഥിരീകരിച്ചു',
  },
  bengali: {
    posted: 'কাজ পোস্ট হয়েছে',
    worker_selected: 'কর্মী নির্বাচিত',
    worker_accepted: 'কর্মী সম্মত হয়েছেন',
    scope_confirmed: 'কাজ ও দাম চূড়ান্ত',
    booking_confirmed: 'বুকিং নিশ্চিত',
    work_started: 'কাজ শুরু হয়েছে',
    work_completed: 'কাজ শেষ হয়েছে',
    completion_confirmed: 'সম্পন্ন ও নিশ্চিত',
  },
  marathi: {
    posted: 'काम पोस्ट केले',
    worker_selected: 'कामगार निवडला',
    worker_accepted: 'कामगाराने स्वीकारले',
    scope_confirmed: 'काम व दर निश्चित',
    booking_confirmed: 'बुकिंग पक्की झाली',
    work_started: 'काम सुरू झाले',
    work_completed: 'काम पूर्ण झाले',
    completion_confirmed: 'पूर्ण व निश्चित',
  },
  gujarati: {
    posted: 'કામ પોસ્ટ થયું',
    worker_selected: 'કારીગર પસંદ',
    worker_accepted: 'કારીગરે સ્વીકાર્યું',
    scope_confirmed: 'કામ અને ભાવ નક્કી',
    booking_confirmed: 'બુકિંગ પાક્કું થયું',
    work_started: 'કામ શરૂ થયું',
    work_completed: 'કામ પૂરું થયું',
    completion_confirmed: 'પૂર્ણ અને ખાતરી કરેલ',
  },
  punjabi: {
    posted: 'ਕੰਮ ਪੋਸਟ ਹੋਇਆ',
    worker_selected: 'ਕਾਮਾ ਚੁਣਿਆ ਗਿਆ',
    worker_accepted: 'ਕਾਮੇ ਨੇ ਮਨਜ਼ੂਰ ਕੀਤਾ',
    scope_confirmed: 'ਕੰਮ ਅਤੇ ਰੇਟ ਪੱਕਾ',
    booking_confirmed: 'ਬੁਕਿੰਗ ਪੱਕੀ ਹੋਈ',
    work_started: 'ਕੰਮ ਸ਼ੁਰੂ ਹੋਇਆ',
    work_completed: 'ਕੰਮ ਪੂਰਾ ਹੋਇਆ',
    completion_confirmed: 'ਪੂਰਾ ਅਤੇ ਪੁਸ਼ਟੀ ਕੀਤਾ',
  },
  odia: {
    posted: 'କାମ ପୋଷ୍ଟ ହୋଇଛି',
    worker_selected: 'କାରିଗର ବଛାଗଲା',
    worker_accepted: 'କାରିଗର ଗ୍ରହଣ କଲେ',
    scope_confirmed: 'କାମ ଓ ଦର ସ୍ଥିର',
    booking_confirmed: 'ବୁକିଂ ନିଶ୍ଚିତ',
    work_started: 'କାମ ଆରম্ভ ହେଲା',
    work_completed: 'କାମ ଶେଷ ହେଲା',
    completion_confirmed: 'ସମ୍ପୂର୍ଣ୍ଣ ଓ ନିଶ୍ଚିତ',
  },
  assamese: {
    posted: 'কাম প’ষ্ট কৰা হ’ল',
    worker_selected: 'কৰ্মী নিৰ্বাচিত',
    worker_accepted: 'কৰ্মীয়ে সন্মতি দিলে',
    scope_confirmed: 'কাম আৰু দৰ নিশ্চিত',
    booking_confirmed: 'বুকিং নিশ্চিত হ’ল',
    work_started: 'কাম আৰম্ভ হ’ল',
    work_completed: 'কাম সম্পূર્ણ হ’ল',
    completion_confirmed: 'সম্পূર્ણ আৰু নিশ্চিত',
  },
  urdu: {
    posted: 'کام پوسٹ ہو گیا',
    worker_selected: 'کاریگر منتخب',
    worker_accepted: 'کاریگر نے قبول کیا',
    scope_confirmed: 'کام اور قیمت طے',
    booking_confirmed: 'بکنگ پکی ہو گئی',
    work_started: 'کام شروع ہو گیا',
    work_completed: 'کام مکمل ہو گیا',
    completion_confirmed: 'مکمل اور تصدیق شدہ',
  },
};

function findEntryMatch(
  value: string,
  entries: Array<LangTextMap & { aliases?: string[] }>
): LangTextMap | null {
  const norm = value.trim().toLowerCase();
  if (!norm) return null;
  for (const entry of entries) {
    for (const v of Object.values(entry)) {
      if (typeof v === 'string' && v.toLowerCase() === norm) {
        return entry;
      }
    }
    if (entry.aliases?.some((a) => a.toLowerCase() === norm)) {
      return entry;
    }
  }
  return null;
}

export function localizeProfession(prof: Profession, targetLang: Language): string {
  const dict = TRANSLATIONS[targetLang] ?? TRANSLATIONS.english;
  return dict[`prof.${prof}`] ?? TRANSLATIONS.english[`prof.${prof}`] ?? prof;
}

export function localizeAvailability(avail: Availability, targetLang: Language): string {
  const dict = TRANSLATIONS[targetLang] ?? TRANSLATIONS.english;
  const key = avail === 'available' ? 'hire.available' : avail === 'busy' ? 'hire.busy' : 'hire.unavailable';
  return dict[key] ?? TRANSLATIONS.english[key] ?? avail;
}

export function localizeBookingStatus(status: BookingStatus, targetLang: Language): string {
  return BOOKING_STATUS_LOCALIZED[targetLang]?.[status] ?? BOOKING_STATUS_LOCALIZED.english[status] ?? status;
}

export function localizeSkill(skill: string, targetLang: Language): string {
  const match = findEntryMatch(skill, SKILL_ENTRIES);
  if (match) {
    return match[targetLang] ?? match.english ?? skill;
  }
  return transliterateText(skill, targetLang);
}

export function localizeLocation(location: string, targetLang: Language): string {
  const match = findEntryMatch(location, LOCATION_ENTRIES);
  if (match) {
    return match[targetLang] ?? match.english ?? location;
  }
  // Check if location contains a known town name as a substring
  let out = location;
  for (const entry of LOCATION_ENTRIES) {
    for (const val of Object.values(entry)) {
      if (typeof val === 'string' && val.length >= 3 && out.toLowerCase().includes(val.toLowerCase())) {
        const target = entry[targetLang] ?? entry.english ?? val;
        out = out.replace(new RegExp(val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), target);
      }
    }
  }
  return transliterateText(out, targetLang);
}

const FROM_WORD: Record<Language, string> = {
  english: 'from',
  telugu: 'నుండి',
  hindi: 'से',
  tamil: 'இருந்து',
  kannada: 'ಇಂದ',
  malayalam: 'നിന്ന്',
  bengali: 'থেকে',
  marathi: 'येथील',
  gujarati: 'થી',
  punjabi: 'ਤੋਂ',
  odia: 'ରୁ',
  assamese: 'ৰ পৰা',
  urdu: 'سے',
};

const NEEDED_IN_WORD: Record<Language, string> = {
  english: 'needed in',
  telugu: 'అవసరం —',
  hindi: 'चाहिए —',
  tamil: 'தேவை —',
  kannada: 'ಬೇಕಾಗಿದೆ —',
  malayalam: 'ആവശ്യമുണ്ട് —',
  bengali: 'প্রয়োজন —',
  marathi: 'हवे आहेत —',
  gujarati: 'જોઈએ છે —',
  punjabi: 'ਚਾਹੀਦੇ ਹਨ —',
  odia: 'ଆବଶ୍ୟକ —',
  assamese: 'প্ৰয়োজন —',
  urdu: 'چاہیے —',
};

const PROFESSIONS: Profession[] = [
  'electrician',
  'plumber',
  'painter',
  'carpenter',
  'decorator',
  'household_helper',
];

export function localizeText(text: string, targetLang: Language): string {
  if (!text.trim()) return text;

  // Match structured pattern "<Profession> from <Location>"
  const fromMatch = text.match(/^(.+?)\s+(?:from|నుండి|से|இருந்து|ಇಂದ)\s+(.+)$/i);
  if (fromMatch) {
    const profCandidate = fromMatch[1].trim().toLowerCase();
    const matchedProf = PROFESSIONS.find((p) => {
      return Object.values(TRANSLATIONS).some(
        (dict) => dict[`prof.${p}`]?.toLowerCase() === profCandidate
      );
    });
    if (matchedProf) {
      const loc = localizeLocation(fromMatch[2].trim(), targetLang);
      const profText = localizeProfession(matchedProf, targetLang);
      if (targetLang === 'english') {
        return `${profText} from ${loc}`;
      }
      return `${loc} ${FROM_WORD[targetLang]} ${profText}`;
    }
  }

  // Match structured pattern "<Profession> needed in <Location>"
  const neededMatch = text.match(/^(.+?)\s+needed in\s+(.+)$/i);
  if (neededMatch) {
    const profCandidate = neededMatch[1].trim().toLowerCase();
    const matchedProf = PROFESSIONS.find((p) => {
      return Object.values(TRANSLATIONS).some(
        (dict) => dict[`prof.${p}`]?.toLowerCase() === profCandidate
      );
    });
    if (matchedProf) {
      const loc = localizeLocation(neededMatch[2].trim(), targetLang);
      const profText = localizeProfession(matchedProf, targetLang);
      return `${profText} ${NEEDED_IN_WORD[targetLang]} ${loc}`;
    }
  }

  // Replace known skills and locations inside free-form sentences
  let result = text;
  for (const entry of [...SKILL_ENTRIES, ...LOCATION_ENTRIES]) {
    for (const val of Object.values(entry)) {
      if (typeof val === 'string' && val.length >= 4 && result.toLowerCase().includes(val.toLowerCase())) {
        const target = entry[targetLang] ?? entry.english ?? val;
        result = result.replace(new RegExp(val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), target);
      }
    }
  }

  // Ensure no foreign script characters remain
  return transliterateText(result, targetLang);
}

export function localizeWorker(worker: Worker, targetLang: Language): Worker {
  if (worker.sourceLanguage === targetLang) return worker;
  return {
    ...worker,
    name: transliterateText(worker.name, targetLang),
    location: localizeLocation(worker.location, targetLang),
    skills: worker.skills.map((s) => localizeSkill(s, targetLang)),
    introduction: localizeText(worker.introduction, targetLang),
  };
}

export function localizeJob(job: Job, targetLang: Language): Job {
  if (job.sourceLanguage === targetLang) return job;
  return {
    ...job,
    title: localizeText(job.title, targetLang),
    description: localizeText(job.description, targetLang),
    location: localizeLocation(job.location, targetLang),
    requirements: job.requirements ? localizeText(job.requirements, targetLang) : job.requirements,
  };
}

export function localizeCustomer(customer: Customer, targetLang: Language): Customer {
  if (customer.sourceLanguage === targetLang) return customer;
  return {
    ...customer,
    name: transliterateText(customer.name, targetLang),
    location: localizeLocation(customer.location, targetLang),
  };
}
