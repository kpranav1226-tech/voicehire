// ============================================================
// VoiceHire — Rule-Based Text Normalization Engine
// Cleans ASR output, normalizes spoken numbers, currency,
// relative dates, common speech typos, and locality names
// without altering meaningful personal names.
// ============================================================

const SPOKEN_NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  hundred: 100,
  thousand: 1000,
};

const ASR_SYNONYM_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\belectrican\b/gi, 'electrician'],
  [/\bplummer\b/gi, 'plumber'],
  [/\bcarpentar\b/gi, 'carpenter'],
  [/\bpanter\b/gi, 'painter'],
  [/\bmechanik\b/gi, 'mechanic'],
  [/\btechnisian\b/gi, 'technician'],
  [/\bchittor\b|\bchitur\b/gi, 'Chittoor'],
  [/\btirupathi\b/gi, 'Tirupati'],
  [/\bmadanapalle\b|\bmadanapalli\b/gi, 'Madanapalle'],
  [/\bhydrabad\b/gi, 'Hyderabad'],
  [/\bbengalore\b|\bbanglore\b/gi, 'Bengaluru'],
  [/\bchenai\b/gi, 'Chennai'],
  [/\bmombai\b/gi, 'Mumbai'],
  [/\bvishakapatnam\b|\bvizag\b/gi, 'Visakhapatnam'],
  [/\bvijaywada\b/gi, 'Vijayawada'],
  [/\b(?:rs\.?|inr)\b/gi, 'rupees'],
];

export interface NormalizedUtterance {
  original: string;
  normalized: string;
  lower: string;
  resolvedDateISO?: string;
  extractedNumbers: number[];
}

/**
 * Resolves simple spoken date expressions ("today", "tomorrow", "day after tomorrow")
 * into local ISO YYYY-MM-DD dates without guessing ambiguous dates.
 */
export function resolveRelativeDateISO(text: string, referenceDate = new Date()): string | undefined {
  const lower = text.toLowerCase();
  const base = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const formatISO = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  if (/\bday after tomorrow\b/i.test(lower)) {
    base.setDate(base.getDate() + 2);
    return formatISO(base);
  }
  if (/\btomorrow\b|\b(?:repu|kal|naalai)\b|రేపు|कल|நாளை|ನಾಳೆ|നാളെ|কাল|उद्या|આવતીકાલે|ਕੱਲ੍ਹ|ଆସନ୍ତାକାଲି|کل/i.test(lower)) {
    base.setDate(base.getDate() + 1);
    return formatISO(base);
  }
  if (/\btoday\b|\b(?:eeroju|eroju|aaj|innaiku|ivattu)\b|ఈరోజు|आज|இன்று|ಇಂದು|ഇന്ന്|আজ|आज|આજે|ਅੱਜ|ଆଜି|آج/i.test(lower)) {
    return formatISO(base);
  }
  return undefined;
}

/**
 * Converts simple spoken English number phrases ("three thousand", "five", "two")
 * into digits inside normalized text while preserving unrelated words.
 */
export function normalizeSpokenNumbers(input: string): string {
  let out = input;
  out = out.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+thousand(?:\s+(one|two|three|four|five|six|seven|eight|nine)\s+hundred)?\b/gi,
    (_m, thousandsWord: string, hundredsWord?: string) => {
      const th = SPOKEN_NUMBER_WORDS[thousandsWord.toLowerCase()] ?? 0;
      const hu = hundredsWord ? (SPOKEN_NUMBER_WORDS[hundredsWord.toLowerCase()] ?? 0) * 100 : 0;
      return String(th * 1000 + hu);
    }
  );

  out = out.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty)\b(?=\s+(?:years?|yrs?|rooms?|rupees|plumbers?|painters?|electricians?|carpenters?|workers?)\b)/gi,
    (word) => String(SPOKEN_NUMBER_WORDS[word.toLowerCase()] ?? word)
  );

  return out;
}

export function normalizeUtterance(raw: string, referenceDate = new Date()): NormalizedUtterance {
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[.,!?;:\s]+|[;:\s]+$/g, '')
    .trim();

  let normalized = cleaned;
  for (const [rx, replacement] of ASR_SYNONYM_REPLACEMENTS) {
    normalized = normalized.replace(rx, replacement);
  }
  normalized = normalizeSpokenNumbers(normalized);

  const numbers = Array.from(normalized.matchAll(/\b\d+\b/g)).map((m) => Number(m[0]));
  const resolvedDateISO = resolveRelativeDateISO(normalized, referenceDate);

  return {
    original: raw,
    normalized,
    lower: normalized.toLowerCase(),
    resolvedDateISO,
    extractedNumbers: numbers,
  };
}
