// ============================================================
// VoiceHire — Modular Speech Engine, VoiceSelector & Queue
// Cached async voice loading, 5-tier scoring (no blind "female"
// matching), rate/pitch/volume persistence, pause/resume/interrupt.
// Zero paid APIs or external TTS services.
// ============================================================

import type { Language } from '../types/index.ts';
import {
  getSpeechLocaleForLanguage,
  isVoiceCompatibleWithLanguage,
} from '../i18n/languages.ts';
import { formatTextForSpeech } from './speechFormatter.ts';

export interface SpeechSettings {
  rate: number;
  pitch: number;
  volume: number;
}

export const DEFAULT_SPEECH_SETTINGS: SpeechSettings = {
  rate: 0.95,
  pitch: 1.0, // Keep pitch neutral by default; prioritize natural voice over artificial pitch shift
  volume: 1.0,
};

export interface SpeechOptions {
  lang: Language;
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export type VoiceMatchType = 'exact' | 'language' | 'fallback' | 'none';

export interface RankedVoice {
  voice: SpeechSynthesisVoice;
  score: number;
  tier: 1 | 2 | 3 | 4 | 5;
  matchType: VoiceMatchType;
  reason: string;
}

export interface SpeechEngine {
  readonly id: string;
  readonly name: string;
  readonly isNeural: boolean;
  isSupported(): boolean;
  getAvailableVoices(lang: Language): RankedVoice[];
  getAllSupportedDeviceVoices(): RankedVoice[];
  selectBestVoice(lang: Language, preferredVoiceURI?: string): SpeechSynthesisVoice | null;
  speak(text: string, options: SpeechOptions): boolean;
  pause(): void;
  resume(): void;
  stop(): void;
  isSpeaking(): boolean;
  isPaused(): boolean;
}

const VOICE_PREF_PREFIX = 'voicehire_voice_pref_';
const FALLBACK_VOICE_KEY = 'voicehire_fallback_voice_uri';
const SETTINGS_STORAGE_KEY = 'voicehire_tts_settings';
const SENTENCE_PAUSE_MS = 160;

// Natural / neural / warm feminine voice identifiers across Windows, macOS, Android, Chrome
const HIGH_QUALITY_TOKENS = ['natural', 'neural', 'online', 'wavenet', 'enhanced', 'premium'];
const FEMININE_HINT_TOKENS = [
  'aria', 'jenny', 'sonia', 'samantha', 'neerja', 'heera', 'swara', 'shruti',
  'priya', 'lekha', 'veena', 'pallavi', 'kalpana', 'niharika', 'dhwani',
  'kavya', 'zira', 'karen', 'moira', 'tessa', 'fiona', 'google',
];
const LOWER_PRIORITY_TOKENS = [
  'espeak', 'festival', 'david', 'mark', 'george', 'daniel', 'ravi',
  'prabhat', 'rishi', 'madhur', 'hemant', 'valluvar',
];

/**
 * 5-tier scoring system for selecting the clearest natural voice
 * matching the target language without relying blindly on "female" in name.
 */
export function scoreVoiceNaturalness(
  voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>,
  targetLocale: string
): { score: number; tier: 1 | 2 | 3 | 4 | 5; matchType: VoiceMatchType; reason: string } {
  const nameLower = voice.name.toLowerCase();
  const voiceLang = (voice.lang || '').toLowerCase();
  const targetLower = targetLocale.toLowerCase();
  const shortTarget = targetLower.split('-')[0];

  const isExactLocale = voiceLang === targetLower;
  const isSameLanguage = voiceLang.startsWith(`${shortTarget}-`) || voiceLang === shortTarget;

  const isHighQuality = HIGH_QUALITY_TOKENS.some((tok) => nameLower.includes(tok));
  const isFeminineHint = FEMININE_HINT_TOKENS.some((tok) => nameLower.includes(tok));
  const isLowerPriority = LOWER_PRIORITY_TOKENS.some((tok) => nameLower.includes(tok));

  if (!isExactLocale && !isSameLanguage) {
    return {
      score: -100,
      tier: 5,
      matchType: 'none',
      reason: `incompatible language (${voice.lang || 'unknown'})`,
    };
  }

  let score = isExactLocale ? 60 : 45;
  const reasons: string[] = [isExactLocale ? `exact locale ${voice.lang}` : `language ${voice.lang}`];

  // English hierarchy: en-IN > other English > en-US > en-GB
  if (shortTarget === 'en') {
    if (voiceLang === 'en-in') {
      score += 18;
      reasons.push('Indian English');
    } else if (voiceLang === 'en-us') {
      score -= 2;
    } else if (voiceLang === 'en-gb') {
      score -= 4;
    }
  }
  if (isHighQuality) {
    score += 30;
    reasons.push('natural/neural quality');
  }
  if (isFeminineHint) {
    score += 15;
    reasons.push('warm conversational profile');
  }
  if (!voice.localService) {
    score += 8;
    reasons.push('enhanced voice');
  }
  if (isLowerPriority) {
    score -= 35;
    reasons.push('legacy/male voice');
  }

  let tier: 1 | 2 | 3 | 4 | 5 = 4;
  if (isExactLocale && isHighQuality) tier = 1;
  else if (isExactLocale && isFeminineHint) tier = 2;
  else if (isExactLocale || (shortTarget === 'en' && voiceLang === 'en-in')) tier = 3;

  return {
    score,
    tier,
    matchType: isExactLocale ? 'exact' : 'language',
    reason: reasons.join(', '),
  };
}

/**
 * Splits conversational speech cleanly at sentence boundaries
 * without introducing artificial pauses between individual words.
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

export function getFallbackVoiceURI(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(FALLBACK_VOICE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setFallbackVoiceURI(voiceURI: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (voiceURI) {
      localStorage.setItem(FALLBACK_VOICE_KEY, voiceURI);
    } else {
      localStorage.removeItem(FALLBACK_VOICE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getSpeechSettings(): SpeechSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SPEECH_SETTINGS };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SPEECH_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SpeechSettings>;
    return {
      rate: typeof parsed.rate === 'number' ? Math.min(1.5, Math.max(0.6, parsed.rate)) : DEFAULT_SPEECH_SETTINGS.rate,
      pitch: typeof parsed.pitch === 'number' ? Math.min(1.3, Math.max(0.7, parsed.pitch)) : DEFAULT_SPEECH_SETTINGS.pitch,
      volume: typeof parsed.volume === 'number' ? Math.min(1.0, Math.max(0.1, parsed.volume)) : DEFAULT_SPEECH_SETTINGS.volume,
    };
  } catch {
    return { ...DEFAULT_SPEECH_SETTINGS };
  }
}

export function saveSpeechSettings(next: SpeechSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function resetSpeechSettings(): SpeechSettings {
  saveSpeechSettings(DEFAULT_SPEECH_SETTINGS);
  return { ...DEFAULT_SPEECH_SETTINGS };
}

class BrowserSpeechEngineImpl implements SpeechEngine {
  readonly id = 'browser-speech-synthesis';
  readonly name = 'Browser Web Speech Synthesis';
  readonly isNeural = false;

  private activeSessionId = 0;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private currentlySpeaking = false;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private listenerAttached = false;
  private lastUtteranceKey = '';
  private lastUtteranceTime = 0;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  private getVoicesCached(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    if (!this.listenerAttached) {
      this.listenerAttached = true;
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.cachedVoices = window.speechSynthesis.getVoices();
      });
    }
    if (this.cachedVoices.length === 0) {
      this.cachedVoices = window.speechSynthesis.getVoices();
    }
    return this.cachedVoices;
  }

  getAvailableVoices(lang: Language): RankedVoice[] {
    const targetLocale = getSpeechLocaleForLanguage(lang);
    const voices = this.getVoicesCached();
    if (voices.length === 0) return [];

    const seen = new Set<string>();
    const compatible: RankedVoice[] = [];

    for (const voice of voices) {
      if (!isVoiceCompatibleWithLanguage(voice, lang)) continue;
      const dedupeKey = voice.voiceURI || `${voice.name}|${voice.lang}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const { score, tier, matchType, reason } = scoreVoiceNaturalness(voice, targetLocale);
      compatible.push({ voice, score, tier, matchType, reason });
    }

    return compatible.sort((a, b) => b.score - a.score);
  }

  /**
   * Returns all deduplicated device voices compatible with ANY of the
   * 13 supported VoiceHire languages (used for user-controlled fallback).
   */
  getAllSupportedDeviceVoices(): RankedVoice[] {
    const voices = this.getVoicesCached();
    if (voices.length === 0) return [];
    const supportedIds: Language[] = [
      'english', 'hindi', 'telugu', 'tamil', 'kannada', 'malayalam',
      'bengali', 'marathi', 'gujarati', 'punjabi', 'odia', 'assamese', 'urdu',
    ];
    const seen = new Set<string>();
    const result: RankedVoice[] = [];
    for (const voice of voices) {
      const matchedLang = supportedIds.find((id) => isVoiceCompatibleWithLanguage(voice, id));
      if (!matchedLang) continue;
      const key = voice.voiceURI || `${voice.name}|${voice.lang}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const { score, tier, matchType, reason } = scoreVoiceNaturalness(
        voice,
        getSpeechLocaleForLanguage(matchedLang)
      );
      result.push({ voice, score, tier, matchType, reason });
    }
    return result.sort((a, b) => b.score - a.score);
  }

  selectBestVoice(lang: Language, preferredVoiceURI?: string): SpeechSynthesisVoice | null {
    const ranked = this.getAvailableVoices(lang);
    if (ranked.length > 0) {
      const savedURI = preferredVoiceURI ?? getPreferredVoiceURI(lang);
      if (savedURI) {
        const saved = ranked.find((r) => r.voice.voiceURI === savedURI);
        if (saved) return saved.voice;
      }
      return ranked[0].voice;
    }

    // Optional user-controlled fallback voice for devices missing a native voice
    const fallbackURI = getFallbackVoiceURI();
    if (fallbackURI) {
      const allSupported = this.getAllSupportedDeviceVoices();
      const match =
        fallbackURI === 'auto'
          ? allSupported[0]
          : allSupported.find((r) => r.voice.voiceURI === fallbackURI);
      if (match) return match.voice;
    }

    return null;
  }

  isSpeaking(): boolean {
    if (!this.isSupported()) return false;
    return this.currentlySpeaking || window.speechSynthesis.speaking;
  }

  isPaused(): boolean {
    if (!this.isSupported()) return false;
    return Boolean(window.speechSynthesis.paused);
  }

  pause(): void {
    if (this.isSupported() && window.speechSynthesis.speaking) {
      try {
        window.speechSynthesis.pause();
      } catch {
        // ignore
      }
    }
  }

  resume(): void {
    if (this.isSupported() && window.speechSynthesis.paused) {
      try {
        window.speechSynthesis.resume();
      } catch {
        // ignore
      }
    }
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

  speak(rawText: string, options: SpeechOptions): boolean {
    const formattedText = formatTextForSpeech(rawText);
    if (!this.isSupported() || !formattedText) {
      options.onEnd?.();
      return false;
    }

    // Duplicate utterance guard within 400ms
    const now = Date.now();
    const key = `${options.lang}:${formattedText}`;
    if (key === this.lastUtteranceKey && now - this.lastUtteranceTime < 400 && this.currentlySpeaking) {
      return true;
    }
    this.lastUtteranceKey = key;
    this.lastUtteranceTime = now;

    const voice = this.selectBestVoice(options.lang, options.voiceURI);
    if (!voice) {
      options.onEnd?.();
      return false;
    }

    const chunks = splitIntoSpeechChunks(formattedText);
    if (chunks.length === 0) {
      options.onEnd?.();
      return false;
    }

    const settings = getSpeechSettings();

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
        const chunkText = chunks[idx];
        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        const baseRate = options.rate ?? settings.rate;
        utterance.rate = options.lang !== 'english' && baseRate > 0.96 ? 0.94 : baseRate;
        const basePitch = options.pitch ?? settings.pitch;
        utterance.pitch = /[?？؟]$/.test(chunkText.trim()) ? Math.min(1.12, basePitch + 0.03) : basePitch;
        utterance.volume = options.volume ?? settings.volume;

        utterance.onend = () => {
          if (sessionId !== this.activeSessionId) return;
          if (idx + 1 < chunks.length) {
            this.pauseTimer = setTimeout(() => speakChunkAt(idx + 1), SENTENCE_PAUSE_MS);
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
