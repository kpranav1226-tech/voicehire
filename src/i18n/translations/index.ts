import type { Language } from '../../types/index.ts';
import type { TranslationDictionary, TranslationKey } from '../types.ts';
import { ENGLISH_TRANSLATIONS } from './english.ts';
import {
  TELUGU_TRANSLATIONS,
  TAMIL_TRANSLATIONS,
  KANNADA_TRANSLATIONS,
  MALAYALAM_TRANSLATIONS,
} from './south.ts';
import {
  HINDI_TRANSLATIONS,
  MARATHI_TRANSLATIONS,
  GUJARATI_TRANSLATIONS,
  PUNJABI_TRANSLATIONS,
  URDU_TRANSLATIONS,
} from './northWest.ts';
import {
  BENGALI_TRANSLATIONS,
  ODIA_TRANSLATIONS,
  ASSAMESE_TRANSLATIONS,
} from './east.ts';

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  telugu: TELUGU_TRANSLATIONS,
  hindi: HINDI_TRANSLATIONS,
  tamil: TAMIL_TRANSLATIONS,
  kannada: KANNADA_TRANSLATIONS,
  malayalam: MALAYALAM_TRANSLATIONS,
  bengali: BENGALI_TRANSLATIONS,
  marathi: MARATHI_TRANSLATIONS,
  gujarati: GUJARATI_TRANSLATIONS,
  punjabi: PUNJABI_TRANSLATIONS,
  odia: ODIA_TRANSLATIONS,
  assamese: ASSAMESE_TRANSLATIONS,
  urdu: URDU_TRANSLATIONS,
  english: ENGLISH_TRANSLATIONS,
};

export function translate(
  language: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[language] ?? ENGLISH_TRANSLATIONS;
  let template = dict[key] ?? ENGLISH_TRANSLATIONS[key] ?? key;

  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}
