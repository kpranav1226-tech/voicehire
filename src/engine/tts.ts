// ============================================================
// VoiceHire — Browser Text-to-Speech (TTS) Controller Facade
// Delegates cleanly to browserSpeechEngine with cached voice
// selection, SpeechFormatter, pause/resume/stop, and settings.
// ============================================================

import type { Language } from '../types/index.ts';
import { getSpeechLocaleForLanguage } from '../i18n/languages.ts';
import {
  browserSpeechEngine,
  DEFAULT_SPEECH_SETTINGS,
  getSpeechSettings,
  saveSpeechSettings,
  resetSpeechSettings,
  getFallbackVoiceURI,
  setFallbackVoiceURI,
  type RankedVoice,
  type SpeechOptions,
  type SpeechSettings,
  type VoiceMatchType,
} from './speechEngine.ts';

export {
  DEFAULT_SPEECH_SETTINGS,
  getSpeechSettings,
  saveSpeechSettings,
  resetSpeechSettings,
  getFallbackVoiceURI,
  setFallbackVoiceURI,
  type SpeechSettings,
  type VoiceMatchType,
};

export interface TtsAvailability {
  supported: boolean;
  hasNativeVoice: boolean;
  matchType: VoiceMatchType;
  voiceName?: string;
  voiceLang?: string;
  langCode: string;
}

export function isTtsSupported(): boolean {
  return browserSpeechEngine.isSupported();
}

export function listVoicesForLanguage(lang: Language): RankedVoice[] {
  return browserSpeechEngine.getAvailableVoices(lang);
}

export function listAllSupportedDeviceVoices(): RankedVoice[] {
  return browserSpeechEngine.getAllSupportedDeviceVoices();
}

export function findVoiceForLanguage(lang: Language): SpeechSynthesisVoice | null {
  return browserSpeechEngine.selectBestVoice(lang);
}

export function getTtsAvailability(lang: Language): TtsAvailability {
  const langCode = getSpeechLocaleForLanguage(lang);
  if (!isTtsSupported()) {
    return { supported: false, hasNativeVoice: false, matchType: 'none', langCode };
  }
  const ranked = listVoicesForLanguage(lang);
  const selected = findVoiceForLanguage(lang);
  const selectedRanked = selected
    ? ranked.find((r) => r.voice.voiceURI === selected.voiceURI) ?? ranked[0]
    : undefined;
  return {
    supported: true,
    hasNativeVoice: Boolean(selectedRanked),
    matchType: selectedRanked ? selectedRanked.matchType : 'none',
    voiceName: selectedRanked?.voice.name,
    voiceLang: selectedRanked?.voice.lang,
    langCode,
  };
}

export function stopSpeaking(): void {
  browserSpeechEngine.stop();
}

export function pauseSpeaking(): void {
  browserSpeechEngine.pause();
}

export function resumeSpeaking(): void {
  browserSpeechEngine.resume();
}

export function isAssistantSpeaking(): boolean {
  return browserSpeechEngine.isSpeaking();
}

export function isAssistantPaused(): boolean {
  return browserSpeechEngine.isPaused();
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
