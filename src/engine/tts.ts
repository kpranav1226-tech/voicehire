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
 * AND a matching voice is installed. If the target language has no
 * installed OS voice (e.g. Windows without Telugu pack) and the text
 * itself is Latin/English script, falls back to the best English voice
 * so the assistant still speaks aloud instead of staying silent.
 */
export function speakInLanguage(
  text: string,
  lang: Language,
  options?: Omit<SpeechOptions, 'lang'>
): boolean {
  const hasTargetVoice = browserSpeechEngine.selectBestVoice(lang, options?.voiceURI) !== null;
  if (hasTargetVoice) {
    return browserSpeechEngine.speak(text, { lang, ...options });
  }

  const isLatinScript = /^[\x20-\x7E\u20B9–—‘’“”]+$/.test(text.trim());
  if (lang !== 'english' && isLatinScript) {
    return browserSpeechEngine.speak(text, { ...options, lang: 'english' });
  }

  options?.onEnd?.();
  return false;
}
