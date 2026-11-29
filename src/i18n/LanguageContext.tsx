// Re-export hook cleanly? Keep hook in useLanguage.ts to satisfy fast-refresh rule.
// VoiceHire — Global Language Context & Persistence
// Re-export hook cleanly? Keep hook in useLanguage.ts to satisfy fast-refresh rule.

import { useState, useEffect, useCallback, type ReactNode } from 'react';
import type { Language, Profession } from '../types/index.ts';
import { LANGUAGE_REGISTRY, DEFAULT_FALLBACK_LANGUAGE } from './languages.ts';
import type { TranslationKey } from './types.ts';
import { translate } from './translations/index.ts';
import {
  getTtsAvailability,
  speakInLanguage,
  isTtsSupported,
} from '../engine/tts.ts';
import { LanguageContext } from './useLanguage.ts';

const LANG_STORAGE_KEY = 'voicehire_language';
const TTS_STORAGE_KEY = 'voicehire_tts_enabled';

function loadInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
    if (stored && stored in LANGUAGE_REGISTRY) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FALLBACK_LANGUAGE;
}

function loadInitialTtsEnabled(): boolean {
  try {
    const raw = localStorage.getItem(TTS_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(loadInitialLanguage);
  const [ttsEnabled, setTtsEnabledState] = useState<boolean>(loadInitialTtsEnabled);
  const [voicesTick, setVoicesTick] = useState(0);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);

  const languageMeta = LANGUAGE_REGISTRY[language] ?? LANGUAGE_REGISTRY[DEFAULT_FALLBACK_LANGUAGE];

  // Sync document lang & dir (for Urdu RTL)
  useEffect(() => {
    document.documentElement.lang = languageMeta.speechLocale;
    document.documentElement.dir = languageMeta.dir;
  }, [languageMeta]);

  // Listen for asynchronous browser voice list population
  useEffect(() => {
    if (!isTtsSupported()) return;
    const handleVoicesChanged = () => {
      setVoicesTick((n) => n + 1);
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handleVoicesChanged);
    const syncTimer = setTimeout(() => {
      if (window.speechSynthesis.getVoices().length > 0) {
        handleVoicesChanged();
      }
    }, 0);
    return () => {
      clearTimeout(syncTimer);
      window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoicesChanged);
    };
  }, []);

  // Derived synchronously from browser speechSynthesis voices
  void voicesTick;
  const ttsStatus = getTtsAvailability(language);

  const setTtsEnabled = useCallback((enabled: boolean) => {
    setTtsEnabledState(enabled);
    try {
      localStorage.setItem(TTS_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }, []);

  const setLanguage = useCallback(
    (nextLang: Language, announce = false) => {
      if (!(nextLang in LANGUAGE_REGISTRY)) return;
      setLanguageState(nextLang);
      try {
        localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      } catch {
        // ignore
      }
      if (announce && ttsEnabled) {
        const confirmationText = translate(nextLang, 'lang.switchedConfirmation');
        speakInLanguage(confirmationText, nextLang);
      }
    },
    [ttsEnabled]
  );

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      return translate(language, key, vars);
    },
    [language]
  );

  const tProfession = useCallback(
    (prof: Profession) => {
      return translate(language, `prof.${prof}` as TranslationKey);
    },
    [language]
  );

  const speakConfirmation = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      if (!ttsEnabled) return false;
      const phrase = translate(language, key, vars);
      return speakInLanguage(phrase, language);
    },
    [language, ttsEnabled]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        languageMeta,
        setLanguage,
        t,
        tProfession,
        ttsEnabled,
        setTtsEnabled,
        ttsStatus,
        speakConfirmation,
        isSwitcherOpen,
        openSwitcher: () => setIsSwitcherOpen(true),
        closeSwitcher: () => setIsSwitcherOpen(false),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
