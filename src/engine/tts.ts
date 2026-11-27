// ============================================================
// VoiceHire — Optional Browser Text-to-Speech (TTS) Service
// Checks actual installed browser voices before claiming native
// voice output; never blocks core UI functionality.
// ============================================================

import type { Language } from '../types/index.ts';
import { getSpeechLocaleForLanguage } from '../i18n/languages.ts';

export interface TtsAvailability {
  supported: boolean;
  hasNativeVoice: boolean;
  voiceName?: string;
  langCode: string;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function findVoiceForLanguage(lang: Language): SpeechSynthesisVoice | null {
  if (!isTtsSupported()) return null;
  const targetLocale = getSpeechLocaleForLanguage(lang).toLowerCase();
  const shortCode = targetLocale.split('-')[0];
  const voices = window.speechSynthesis.getVoices();

  // Exact locale match first (e.g. te-IN), then language prefix (e.g. te)
  return (
    voices.find((v) => v.lang.toLowerCase() === targetLocale) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${shortCode}-`) || v.lang.toLowerCase() === shortCode) ??
    null
  );
}

export function getTtsAvailability(lang: Language): TtsAvailability {
  const langCode = getSpeechLocaleForLanguage(lang);
  if (!isTtsSupported()) {
    return { supported: false, hasNativeVoice: false, langCode };
  }
  const voice = findVoiceForLanguage(lang);
  return {
    supported: true,
    hasNativeVoice: voice !== null,
    voiceName: voice?.name,
    langCode,
  };
}

export function stopSpeaking(): void {
  if (isTtsSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Speaks a short confirmation strictly when browser TTS is supported
 * AND a matching voice is actually installed for the target language.
 * Returns true if spoken, false otherwise.
 */
export function speakInLanguage(text: string, lang: Language): boolean {
  if (!isTtsSupported() || !text.trim()) return false;
  const voice = findVoiceForLanguage(lang);
  if (!voice) {
    // Do not fall back to reading Telugu/Hindi script with an English voice
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
