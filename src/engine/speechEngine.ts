// ============================================================
// VoiceHire — Modular Speech Engine & Voice Preference Manager
// Provides a clean SpeechEngine abstraction so a future neural
// voice provider can plug in without rewriting UI components.
// Default uses browser SpeechSynthesis (zero API keys).
// ============================================================

import type { Language } from '../types/index.ts';
import { getSpeechLocaleForLanguage } from '../i18n/languages.ts';

export interface SpeechOptions {
  lang: Language;
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export interface RankedVoice {
  voice: SpeechSynthesisVoice;
  score: number;
  reason: string;
}

export interface SpeechEngine {
  readonly id: string;
  readonly name: string;
  readonly isNeural: boolean;
  isSupported(): boolean;
  getAvailableVoices(lang: Language): RankedVoice[];
  selectBestVoice(lang: Language, preferredVoiceURI?: string): SpeechSynthesisVoice | null;
  speak(text: string, options: SpeechOptions): boolean;
  stop(): void;
  isSpeaking(): boolean;
}

const VOICE_PREF_PREFIX = 'voicehire_voice_pref_';

// Default conversational rhythm — natural pace, gentle warmth, no robotic drawl
export const CONVERSATIONAL_SPEECH_PARAMS = {
  rate: 0.98,
  pitch: 1.03,
  sentencePauseMs: 170,
} as const;

const NATURAL_QUALITY_TOKENS = [
  'natural',
  'online',
  'neural',
  'wavenet',
  'aria',
  'jenny',
  'sonia',
  'samantha',
  'neerja',
  'heera',
  'swara',
  'shruti',
  'priya',
  'lekha',
  'veena',
  'pallavi',
  'kalpana',
  'niharika',
  'dhwani',
  'kavya',
  'zira',
  'google',
];

const ROBOTIC_OR_MALE_TOKENS = [
  'espeak',
  'festival',
  'david',
  'mark',
  'george',
  'daniel',
  'ravi',
  'prabhat',
  'rishi',
  'madhur',
  'hemant',
  'valluvar',
  'male',
];

/**
 * Scores a SpeechSynthesisVoice for natural conversational quality and
 * warm feminine tone, prioritizing Indian English / native locales.
 * Never picks a voice blindly just because its name contains "female".
 */
export function scoreVoiceNaturalness(
  voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>,
  targetLocale: string
): { score: number; reason: string } {
  const nameLower = voice.name.toLowerCase();
  const voiceLang = voice.lang.toLowerCase();
  const targetLower = targetLocale.toLowerCase();
  const shortTarget = targetLower.split('-')[0];

  let score = 0;
  const reasons: string[] = [];

  if (voiceLang === targetLower) {
    score += 45;
    reasons.push(`exact locale ${voice.lang}`);
  } else if (voiceLang.startsWith(`${shortTarget}-`) || voiceLang === shortTarget) {
    score += 25;
    reasons.push(`matching language ${voice.lang}`);
  } else {
    return { score: -100, reason: 'different language' };
  }

  // Indian English preference when target is en-IN
  if (shortTarget === 'en' && voiceLang === 'en-in') {
    score += 18;
    reasons.push('Indian English');
  }

  if (NATURAL_QUALITY_TOKENS.some((tok) => nameLower.includes(tok))) {
    score += 25;
    reasons.push('natural/warm voice profile');
  }

  if (!voice.localService) {
    score += 10;
    reasons.push('cloud/enhanced voice');
  }

  if (ROBOTIC_OR_MALE_TOKENS.some((tok) => nameLower.includes(tok))) {
    score -= 35;
    reasons.push('lower priority legacy/male voice');
  }

  return {
    score,
    reason: reasons.join(', ') || voice.lang,
  };
}

/**
 * Splits longer conversational text cleanly at sentence boundaries
 * without introducing unnatural pauses between individual words.
 */
export function splitIntoSpeechChunks(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const rawSentences = cleaned.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if (trimmed.length <= 180) {
      chunks.push(trimmed);
    } else {
      // Split overly long sentences at commas/semicolons so browser TTS stays fluid
      const subParts = trimmed.split(/(?<=[,;:])\s+/);
      let buffer = '';
      for (const part of subParts) {
        if (!buffer) {
          buffer = part;
        } else if (buffer.length + part.length + 1 <= 160) {
          buffer = `${buffer} ${part}`;
        } else {
          chunks.push(buffer);
          buffer = part;
        }
      }
      if (buffer) chunks.push(buffer);
    }
  }

  return chunks;
}

export function getPreferredVoiceURI(lang: Language): string | undefined {
  if (typeof localStorage === 'undefined') return undefined;
  try {
    return localStorage.getItem(`${VOICE_PREF_PREFIX}${lang}`) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setPreferredVoiceURI(lang: Language, voiceURI: string | null): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (voiceURI) {
      localStorage.setItem(`${VOICE_PREF_PREFIX}${lang}`, voiceURI);
    } else {
      localStorage.removeItem(`${VOICE_PREF_PREFIX}${lang}`);
    }
  } catch {
    // ignore
  }
}

class BrowserSpeechEngineImpl implements SpeechEngine {
  readonly id = 'browser-speech-synthesis';
  readonly name = 'Browser Web Speech Synthesis';
  readonly isNeural = false;

  private activeSessionId = 0;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private currentlySpeaking = false;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  getAvailableVoices(lang: Language): RankedVoice[] {
    if (!this.isSupported()) return [];
    const targetLocale = getSpeechLocaleForLanguage(lang);
    const voices = window.speechSynthesis.getVoices();

    return voices
      .map((voice) => {
        const { score, reason } = scoreVoiceNaturalness(voice, targetLocale);
        return { voice, score, reason };
      })
      .filter((item) => item.score > -50)
      .sort((a, b) => b.score - a.score);
  }

  selectBestVoice(lang: Language, preferredVoiceURI?: string): SpeechSynthesisVoice | null {
    const ranked = this.getAvailableVoices(lang);
    if (ranked.length === 0) return null;

    const savedURI = preferredVoiceURI ?? getPreferredVoiceURI(lang);
    if (savedURI) {
      const saved = ranked.find((r) => r.voice.voiceURI === savedURI);
      if (saved) return saved.voice;
    }

    return ranked[0].voice;
  }

  isSpeaking(): boolean {
    if (!this.isSupported()) return false;
    return this.currentlySpeaking || window.speechSynthesis.speaking;
  }

  stop(): void {
    this.activeSessionId += 1;
    this.currentlySpeaking = false;
    if (this.pauseTimer) {
      clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  speak(text: string, options: SpeechOptions): boolean {
    if (!this.isSupported() || !text.trim()) {
      options.onEnd?.();
      return false;
    }

    const voice = this.selectBestVoice(options.lang, options.voiceURI);
    if (!voice) {
      options.onEnd?.();
      return false;
    }

    const chunks = splitIntoSpeechChunks(text);
    if (chunks.length === 0) {
      options.onEnd?.();
      return false;
    }

    // Cancel any ongoing speech cleanly before starting new queue
    this.stop();
    const sessionId = this.activeSessionId;
    this.currentlySpeaking = true;
    options.onStart?.();

    const speakChunkAt = (idx: number) => {
      if (sessionId !== this.activeSessionId) return;
      if (idx >= chunks.length) {
        this.currentlySpeaking = false;
        options.onEnd?.();
        return;
      }

      try {
        const utterance = new SpeechSynthesisUtterance(chunks[idx]);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = options.rate ?? CONVERSATIONAL_SPEECH_PARAMS.rate;
        utterance.pitch = options.pitch ?? CONVERSATIONAL_SPEECH_PARAMS.pitch;

        utterance.onend = () => {
          if (sessionId !== this.activeSessionId) return;
          if (idx + 1 < chunks.length) {
            this.pauseTimer = setTimeout(
              () => speakChunkAt(idx + 1),
              CONVERSATIONAL_SPEECH_PARAMS.sentencePauseMs
            );
          } else {
            this.currentlySpeaking = false;
            options.onEnd?.();
          }
        };

        utterance.onerror = (ev) => {
          if (sessionId !== this.activeSessionId) return;
          this.currentlySpeaking = false;
          options.onError?.(ev.error || 'speech_error');
          options.onEnd?.();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        this.currentlySpeaking = false;
        options.onError?.('speech_exception');
        options.onEnd?.();
      }
    };

    speakChunkAt(0);
    return true;
  }
}

export const browserSpeechEngine: SpeechEngine = new BrowserSpeechEngineImpl();
