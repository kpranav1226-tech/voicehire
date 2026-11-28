// ============================================================
// VoiceHire — Conversational Onboarding Parsers
// Pure, testable helpers reusing existing speech & language parsers.
// ============================================================

import type { Availability, Profession } from '../types/index.ts';
import {
  parseSpokenNumber,
  parseWorkerProfileSpeech,
} from './speechParser.ts';

export type OnboardingRole = 'worker' | 'customer';

/**
 * Detects whether the user is looking for work ('worker') or hiring ('customer').
 * Returns null if ambiguous or unrecognized.
 */
export function parseOnboardingRole(raw: string): OnboardingRole | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;

  const workerSignals =
    /\b(worker|looking for work|find work|need work|want work|job seeker|i am a|i'm a|painter|electrician|plumber|carpenter|decorator|helper|daily wage)\b|పని కావాలి|పని వెతుకు|काम चाहिए|काम खोज|வேலை தேடு|ಕೆಲಸ ಹುಡುಕ/i;
  const customerSignals =
    /\b(hiring|hire|customer|need a worker|need someone|post a job|looking to hire|for my house|for my home)\b|పనివారు కావాలి|कामगार चाहिए|வேலைக்கு ஆள்|ಕೆಲಸಗಾರರು ಬೇಕು/i;

  const isWorker = workerSignals.test(text);
  const isCustomer = customerSignals.test(text);

  if (isWorker && !isCustomer) return 'worker';
  if (isCustomer && !isWorker) return 'customer';
  return null;
}

/**
 * Strips common conversational prefixes ("My name is ...", "I am ...")
 * and returns a clean name string.
 */
export function parseNameAnswer(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^(?:hello|hi|namaste|namaskaram)[,.\s]*/i, '')
    .replace(/^(?:my name is|i am|i'm|this is|name is|मेरा नाम|నా పేరు|என் பெயர்|ನನ್ನ ಹೆಸರು)\s+/i, '')
    .replace(/\s+(?:hai|हूँ|हूं|అండి)$/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  return cleaned;
}

/**
 * Extracts a 10-digit Indian phone number from spoken or typed digits
 * (e.g. "+91 98765 43210" -> "9876543210"). Returns cleaned digits.
 */
export function parsePhoneNumber(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    return digitsOnly.slice(2);
  }
  if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    return digitsOnly.slice(1);
  }
  return digitsOnly;
}

/**
 * Extracts years of experience from spoken or typed input.
 */
export function parseExperienceYears(raw: string): number | undefined {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (/\b(fresher|no experience|new|zero|0)\b/.test(trimmed)) return 0;

  const direct = trimmed.match(/\b(\d{1,2})\b/);
  if (direct) return Number(direct[1]);

  const spoken = parseSpokenNumber(trimmed);
  if (spoken !== undefined && spoken >= 0 && spoken <= 60) {
    return spoken;
  }
  return undefined;
}

/**
 * Extracts expected daily wage in INR from spoken or typed input.
 */
export function parseExpectedWage(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const direct = trimmed.replace(/,/g, '').match(/\b(\d{2,5})\b/);
  if (direct) return Number(direct[1]);
  const spoken = parseSpokenNumber(trimmed);
  return spoken && spoken > 0 ? spoken : undefined;
}

/**
 * Extracts worker trade and skills from a spoken answer.
 */
export function parseTradeAndSkills(raw: string): {
  profession?: Profession;
  skills: string[];
} {
  const parsed = parseWorkerProfileSpeech(raw);
  return {
    profession: parsed.profession,
    skills: parsed.skills,
  };
}

/**
 * Extracts availability status from spoken/typed answers.
 */
export function parseAvailabilityChoice(raw: string): Availability | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;

  if (/\b(unavailable|not available|no|off|cannot|can't)\b|లేదు|नहीं/i.test(text)) {
    return 'unavailable';
  }
  if (/\b(busy|later|next week|occupied)\b|బిజీ|व्यस्त/i.test(text)) {
    return 'busy';
  }
  if (/\b(available|yes|ready|free|now|today|tomorrow|haan|avunu)\b|అవును|అందుబాటు|हाँ|उपलब्ध|ஆம்|ಲಭ್ಯ/i.test(text)) {
    return 'available';
  }
  return null;
}

/**
 * Detects confirmation phrases ("yes", "confirm", "save") vs edit/cancel.
 */
export function parseConfirmIntent(raw: string): 'confirm' | 'edit' | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;
  if (/\b(confirm|yes|save|looks good|correct|ok|okay|done|submit)\b|అవును|సరి|हाँ|सही|ஆம்|ಸರಿ/i.test(text)) {
    return 'confirm';
  }
  if (/\b(edit|change|wrong|fix|no|back)\b|మార్చు|बदलें|नहीं/i.test(text)) {
    return 'edit';
  }
  return null;
}
