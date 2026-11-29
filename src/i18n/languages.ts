// ============================================================
// VoiceHire — Extensible Language Registry
// Add a new Indian language by registering it here and adding
// its translation dictionary without touching UI components.
// ============================================================

import type { Language } from '../types/index.ts';

export interface LanguageMetadata {
  id: Language;
  nativeName: string;
  englishName: string;
  speechLocale: string;
  dir: 'ltr' | 'rtl';
  sampleCommand: string;
  /** Regional priority order in Chittoor pilot & pan-India expansion */
  featured?: boolean;
}

export const DEFAULT_FALLBACK_LANGUAGE: Language = 'english';

export const LANGUAGE_REGISTRY: Record<Language, LanguageMetadata> = {
  telugu: {
    id: 'telugu',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    speechLocale: 'te-IN',
    dir: 'ltr',
    sampleCommand: 'తెలుగులో మాట్లాడండి',
    featured: true,
  },
  hindi: {
    id: 'hindi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    speechLocale: 'hi-IN',
    dir: 'ltr',
    sampleCommand: 'हिंदी में बोलो',
    featured: true,
  },
  tamil: {
    id: 'tamil',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    speechLocale: 'ta-IN',
    dir: 'ltr',
    sampleCommand: 'தமிழில் பேசுங்கள்',
    featured: true,
  },
  kannada: {
    id: 'kannada',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    speechLocale: 'kn-IN',
    dir: 'ltr',
    sampleCommand: 'ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ',
    featured: true,
  },
  malayalam: {
    id: 'malayalam',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    speechLocale: 'ml-IN',
    dir: 'ltr',
    sampleCommand: 'മലയാളത്തിൽ സംസാരിക്കുക',
  },
  bengali: {
    id: 'bengali',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    speechLocale: 'bn-IN',
    dir: 'ltr',
    sampleCommand: 'বাংলায় কথা বলুন',
  },
  marathi: {
    id: 'marathi',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    speechLocale: 'mr-IN',
    dir: 'ltr',
    sampleCommand: 'मराठीत बोला',
  },
  gujarati: {
    id: 'gujarati',
    nativeName: 'ગુજરાતી',
    englishName: 'Gujarati',
    speechLocale: 'gu-IN',
    dir: 'ltr',
    sampleCommand: 'ગુજરાતીમાં બોલો',
  },
  punjabi: {
    id: 'punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    englishName: 'Punjabi',
    speechLocale: 'pa-IN',
    dir: 'ltr',
    sampleCommand: 'ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲੋ',
  },
  odia: {
    id: 'odia',
    nativeName: 'ଓଡ଼ିଆ',
    englishName: 'Odia',
    speechLocale: 'or-IN',
    dir: 'ltr',
    sampleCommand: 'ଓଡ଼ିଆରେ କଥା ହୁଅନ୍ତୁ',
  },
  assamese: {
    id: 'assamese',
    nativeName: 'অসমীয়া',
    englishName: 'Assamese',
    speechLocale: 'as-IN',
    dir: 'ltr',
    sampleCommand: 'অসমীয়াত কথা পাতক',
  },
  urdu: {
    id: 'urdu',
    nativeName: 'اردو',
    englishName: 'Urdu',
    speechLocale: 'ur-IN',
    dir: 'rtl',
    sampleCommand: 'اردو میں بات کریں',
  },
  english: {
    id: 'english',
    nativeName: 'English',
    englishName: 'English',
    speechLocale: 'en-IN',
    dir: 'ltr',
    sampleCommand: 'Switch to English',
  },
};

export const SUPPORTED_LANGUAGES: LanguageMetadata[] = Object.values(LANGUAGE_REGISTRY);

export const INDIAN_LANGUAGES: LanguageMetadata[] = SUPPORTED_LANGUAGES.filter(
  (l) => l.id !== 'english'
);

export const SUPPORTED_LANGUAGE_LOCALES: Record<Language, readonly string[]> = {
  english: ['en-in', 'en-us', 'en-gb', 'en-au', 'en-ca', 'en-ie', 'en-nz', 'en-za', 'en'],
  telugu: ['te-in', 'te'],
  hindi: ['hi-in', 'hi'],
  tamil: ['ta-in', 'ta-sg', 'ta-lk', 'ta-my', 'ta'],
  kannada: ['kn-in', 'kn'],
  malayalam: ['ml-in', 'ml'],
  bengali: ['bn-in', 'bn-bd', 'bn'],
  marathi: ['mr-in', 'mr'],
  gujarati: ['gu-in', 'gu'],
  punjabi: ['pa-in', 'pa-guru-in', 'pa-pk', 'pa'],
  odia: ['or-in', 'or', 'od-in', 'od'],
  assamese: ['as-in', 'as'],
  urdu: ['ur-in', 'ur-pk', 'ur'],
};

/**
 * Checks whether a browser SpeechSynthesisVoice is compatible with one of
 * VOICEHIRE's 13 supported languages, accounting for locale variants
 * (e.g. en-IN, en-US, en-GB, or-IN/od-IN, ur-IN/ur-PK).
 */
export function isVoiceCompatibleWithLanguage(
  voice: { lang?: string; name?: string },
  lang: Language
): boolean {
  const rawLang = (voice.lang || '').trim().toLowerCase().replace(/_/g, '-');
  if (!rawLang) return false;
  const prefixes = SUPPORTED_LANGUAGE_LOCALES[lang];
  if (!prefixes) return false;

  return prefixes.some((code) => {
    if (rawLang === code) return true;
    const base = code.split('-')[0];
    return rawLang === base || rawLang.startsWith(`${base}-`);
  });
}

export function getSpeechLocaleForLanguage(lang: Language): string {
  return LANGUAGE_REGISTRY[lang]?.speechLocale ?? 'en-IN';
}
