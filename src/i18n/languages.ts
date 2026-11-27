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

export function getSpeechLocaleForLanguage(lang: Language): string {
  return LANGUAGE_REGISTRY[lang]?.speechLocale ?? 'en-IN';
}
