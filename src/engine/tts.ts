// ============================================================
// VoiceHire — Browser Text-to-Speech (TTS) Facade
// Delegates cleanly to browserSpeechEngine with natural feminine
// voice ranking and sentence-chunked conversational rhythm.
// ============================================================

import type { Language } from '../types/index.ts';
import { getSpeechLocaleForLanguage } from '../i18n/languages.ts';
import {
  browserSpeechEngine,
  type RankedVoice,
  type SpeechOptions,
} from './speechEngine.ts';

export interface TtsAvailability {
  supported: boolean;
  hasNativeVoice: boolean;
  voiceName?: string;
  langCode: string;
}

export function isTtsSupported(): boolean {
  return browserSpeechEngine.isSupported();
}

export function listVoicesForLanguage(lang: Language): RankedVoice[] {
  return browserSpeechEngine.getAvailableVoices(lang);
}

export function findVoiceForLanguage(lang: Language): SpeechSynthesisVoice | null {
  return browserSpeechEngine.selectBestVoice(lang);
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
  browserSpeechEngine.stop();
}

export function isAssistantSpeaking(): boolean {
  return browserSpeechEngine.isSpeaking();
}

/**
 * Speaks conversational text strictly when browser TTS is supported
 * AND a matching voice is installed for the target language.
 * Uses natural conversational rhythm and sentence chunking.
 */
export function speakInLanguage(
  text: string,
  lang: Language,
  options?: Omit<SpeechOptions, 'lang'>
): boolean {
  return browserSpeechEngine.speak(text, {
    lang,
    ...options,
  });
}
