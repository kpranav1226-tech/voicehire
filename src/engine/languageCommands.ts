// ============================================================
// VoiceHire — Voice Language Command Recognition
// Detects explicit language switch requests across English and
// native Indian scripts. Flags ambiguity instead of guessing.
// ============================================================

import type { Language } from '../types/index.ts';
import { LANGUAGE_REGISTRY } from '../i18n/languages.ts';

const LANGUAGE_ALIASES: Record<Language, string[]> = {
  telugu: ['telugu', 'తెలుగు', 'తెలుగులో', 'तेलुगु', 'तेलुगू'],
  hindi: ['hindi', 'हिन्दी', 'हिंदी', 'హిందీ'],
  tamil: ['tamil', 'தமிழ்', 'தமிழில்', 'తమిళం', 'तमिल'],
  kannada: ['kannada', 'ಕನ್ನಡ', 'ಕನ್ನಡದಲ್ಲಿ', 'కన్నడ', 'कन्नड़'],
  malayalam: ['malayalam', 'മലയാളം', 'മലയാളത്തിൽ', 'मलयालम'],
  bengali: ['bengali', 'bangla', 'বাংলা', 'বাংলায়', 'बंगाली'],
  marathi: ['marathi', 'मराठी', 'मराठीत', 'मराठीमध्ये'],
  gujarati: ['gujarati', 'ગુજરાતી', 'ગુજરાતીમાં', 'गुजराती'],
  punjabi: ['punjabi', 'ਪੰਜਾਬੀ', 'पंजाबी'],
  odia: ['odia', 'oriya', 'ଓଡ଼ିଆ', 'ଓଡ଼ିଆରେ', 'उड़िया'],
  assamese: ['assamese', 'asomiya', 'অসমীয়া', 'অসমীয়াত', 'असमिया'],
  urdu: ['urdu', 'اردو', 'उर्दू'],
  english: ['english', 'angrezi', 'ఇంగ్లీష్', 'अंग्रेजी', 'ஆங்கிலம்'],
};

export type LanguageCommandResult =
  | { status: 'matched'; language: Language; transcript: string }
  | { status: 'ambiguous'; candidates: Language[]; transcript: string }
  | { status: 'unrecognized'; transcript: string };

/**
 * Recognizes language selection commands such as:
 * - "Switch to Telugu", "Change language to Hindi", "Use Tamil"
 * - "తెలుగులో మాట్లాడండి", "हिंदी में बोलो", "தமிழில் பேசுங்கள்"
 * - Direct language names: "मराठी", "বাংলা", "اردو", etc.
 */
export function parseLanguageCommand(rawTranscript: string): LanguageCommandResult {
  const transcript = rawTranscript.trim();
  if (!transcript) {
    return { status: 'unrecognized', transcript };
  }

  const lower = transcript.toLowerCase();
  const matchedLanguages: Language[] = [];

  for (const [lang, aliases] of Object.entries(LANGUAGE_ALIASES) as [Language, string[]][]) {
    if (aliases.some((alias) => lower.includes(alias.toLowerCase()))) {
      matchedLanguages.push(lang);
    }
  }

  if (matchedLanguages.length === 0) {
    return { status: 'unrecognized', transcript };
  }

  if (matchedLanguages.length === 1) {
    const target = matchedLanguages[0];
    // Validate against registry
    if (!(target in LANGUAGE_REGISTRY)) {
      return { status: 'unrecognized', transcript };
    }
    return { status: 'matched', language: target, transcript };
  }

  // Handle "Switch from <A> to <B>" disambiguation
  const fromToMatch = lower.match(/(?:from|instead of)\s+\S+\s+(?:to|into)\s+(\S+)/);
  if (fromToMatch) {
    const targetToken = fromToMatch[1];
    for (const candidate of matchedLanguages) {
      if (LANGUAGE_ALIASES[candidate].some((a) => targetToken.includes(a.toLowerCase()))) {
        return { status: 'matched', language: candidate, transcript };
      }
    }
  }

  // Multiple languages without clear directional disambiguation -> require confirmation
  return {
    status: 'ambiguous',
    candidates: matchedLanguages,
    transcript,
  };
}
