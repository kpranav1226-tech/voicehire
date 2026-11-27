import { createContext, useContext } from 'react';
import type { Language, Profession } from '../types/index.ts';
import type { LanguageMetadata } from './languages.ts';
import type { TranslationKey } from './types.ts';
import type { TtsAvailability } from '../engine/tts.ts';

export interface LanguageContextValue {
  language: Language;
  languageMeta: LanguageMetadata;
  setLanguage: (lang: Language, announce?: boolean) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  tProfession: (prof: Profession) => string;
  ttsEnabled: boolean;
  setTtsEnabled: (enabled: boolean) => void;
  ttsStatus: TtsAvailability;
  speakConfirmation: (key: TranslationKey, vars?: Record<string, string | number>) => boolean;
  isSwitcherOpen: boolean;
  openSwitcher: () => void;
  closeSwitcher: () => void;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
