// ============================================================
// VoiceHire — Weighted Rule-Based Intent Recognition Engine
// Maps natural multilingual phrases to canonical marketplace
// intents using weighted scoring, synonyms, role/page context,
// and confidence thresholds. Zero external APIs.
// ============================================================

import type { Profession } from '../types/index.ts';

export type CanonicalIntent =
  | 'GO_HOME'
  | 'OPEN_PROFILE'
  | 'OPEN_SETTINGS'
  | 'OPEN_JOBS'
  | 'OPEN_WORKERS'
  | 'OPEN_APPLICATIONS'
  | 'OPEN_BOOKINGS'
  | 'GO_BACK'
  | 'CREATE_WORKER_PROFILE'
  | 'CREATE_CUSTOMER_PROFILE'
  | 'UPDATE_PROFILE_FIELD'
  | 'SEARCH_JOBS'
  | 'OPEN_JOB'
  | 'SHOW_MORE_JOBS'
  | 'POST_JOB'
  | 'APPLY_FOR_JOB'
  | 'SEARCH_WORKERS'
  | 'OPEN_WORKER'
  | 'SHOW_MORE_WORKERS'
  | 'SHOW_BOOKINGS'
  | 'CONFIRM_BOOKING'
  | 'CANCEL_BOOKING'
  | 'SHOW_COMPLETED_JOBS'
  | 'CHANGE_LANGUAGE'
  | 'STOP_SPEAKING'
  | 'REPEAT_RESPONSE'
  | 'CANCEL_ACTION'
  | 'HELP'
  | 'CLARIFY';

export interface IntentScoreResult {
  intent: CanonicalIntent;
  confidence: number;
  needsClarification: boolean;
  clarificationPrompt?: string;
  matchedSynonyms: string[];
}

/**
 * Extended profession & skill dictionary mapping common real-world trades
 * and synonyms to VoiceHire's 6 core Profession categories + skill tags.
 */
export const EXTENDED_PROFESSION_SYNONYMS: Array<{
  keywords: string[];
  profession: Profession;
  skillTag: string;
}> = [
  { keywords: ['painter', 'painting', 'whitewash', 'wall putty', 'primer', 'పెయింటర్', 'पेंटर'], profession: 'painter', skillTag: 'Painting' },
  { keywords: ['electrician', 'electrical', 'wiring', 'switchboard', 'inverter', 'fan repair', 'ఎలక్ట్రీషియన్', 'इलेक्ट्रीशियन'], profession: 'electrician', skillTag: 'Electrical Wiring' },
  { keywords: ['plumber', 'plumbing', 'pipe', 'tap', 'leak', 'bathroom fitting', 'ప్లంబర్', 'प्लंबर'], profession: 'plumber', skillTag: 'Plumbing' },
  { keywords: ['carpenter', 'carpentry', 'woodwork', 'furniture', 'door', 'cupboard', 'కార్పెంటర్', 'बढ़ई'], profession: 'carpenter', skillTag: 'Carpentry' },
  { keywords: ['decorator', 'decoration', 'mandap', 'event setup', 'lighting', 'flower decor'], profession: 'decorator', skillTag: 'Event Decoration' },
  {
    keywords: [
      'household helper', 'helper', 'cleaner', 'cleaning', 'maid', 'cook', 'gardener',
      'driver', 'security guard', 'delivery', 'mason', 'construction', 'welder', 'mechanic',
      'tailor', 'agricultural', 'labour', 'labor',
    ],
    profession: 'household_helper',
    skillTag: 'General Helper',
  },
];

export function resolveExtendedProfession(lowerText: string): {
  profession?: Profession;
  skillTag?: string;
} {
  for (const entry of EXTENDED_PROFESSION_SYNONYMS) {
    for (const kw of entry.keywords) {
      if (lowerText.includes(kw.toLowerCase())) {
        return { profession: entry.profession, skillTag: entry.skillTag };
      }
    }
  }
  return {};
}

interface IntentRule {
  intent: CanonicalIntent;
  patterns: Array<{ rx: RegExp; weight: number; label: string }>;
}

const INTENT_RULES: IntentRule[] = [
  {
    intent: 'STOP_SPEAKING',
    patterns: [{ rx: /^(?:stop|stop speaking|stop talking|quiet|mute|ఆపు|रुक जाओ)$/i, weight: 0.98, label: 'stop' }],
  },
  {
    intent: 'REPEAT_RESPONSE',
    patterns: [{ rx: /\b(repeat|say again|what did you say)\b|మళ్ళీ|फिर से/i, weight: 0.95, label: 'repeat' }],
  },
  {
    intent: 'CANCEL_ACTION',
    patterns: [{ rx: /^(?:cancel|never mind|stop this|no thanks|రద్దు|रद्द)$/i, weight: 0.95, label: 'cancel' }],
  },
  {
    intent: 'CHANGE_LANGUAGE',
    patterns: [
      { rx: /\b(change|switch|speak|use)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b/i, weight: 0.92, label: 'language_switch' },
      { rx: /మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ/i, weight: 0.9, label: 'native_lang_switch' },
    ],
  },
  {
    intent: 'CREATE_CUSTOMER_PROFILE',
    patterns: [
      { rx: /\b(?:create|register|make)\s+(?:my\s+|a\s+)?(?:customer|job provider|employer)\s+(?:profile|account)\b/i, weight: 0.92, label: 'create_customer' },
    ],
  },
  {
    intent: 'CREATE_WORKER_PROFILE',
    patterns: [
      { rx: /\b(?:create|register|make|set up)\s+(?:my\s+|a\s+)?(?:worker\s+)?profile\b|\bregister as\b/i, weight: 0.9, label: 'create_worker' },
    ],
  },
  {
    intent: 'POST_JOB',
    patterns: [
      { rx: /\b(?:post|create)\s+(?:a\s+)?job\b|\bi need an?\s+(?:painter|electrician|plumber|carpenter|decorator|helper)\b/i, weight: 0.9, label: 'post_job' },
    ],
  },
  {
    intent: 'SEARCH_WORKERS',
    patterns: [
      { rx: /\b(?:find|show|search|look for)\s+(?:an?\s+|\d+\s+|one\s+|two\s+|three\s+|four\s+|five\s+)?(?:painters?|electricians?|plumbers?|carpenters?|decorators?|helpers?|workers?)\b(?!.*\bjobs?\b)/i, weight: 0.88, label: 'search_workers' },
    ],
  },
  {
    intent: 'SEARCH_JOBS',
    patterns: [
      { rx: /\b(?:find|show|search|look for)\s+.*?\bjobs?\b|\bjobs? near me\b|\bwork in\b/i, weight: 0.84, label: 'search_jobs' },
    ],
  },
  {
    intent: 'SHOW_COMPLETED_JOBS',
    patterns: [
      { rx: /\b(?:show|view)\s+(?:my\s+)?completed\s+(?:jobs?|bookings?|work)\b/i, weight: 0.95, label: 'completed_jobs' },
    ],
  },
  {
    intent: 'SHOW_BOOKINGS',
    patterns: [
      { rx: /\b(?:show|open|view)\s+(?:my\s+)?(?:upcoming\s+)?(?:bookings?|applications?)\b/i, weight: 0.88, label: 'show_bookings' },
    ],
  },
  {
    intent: 'CONFIRM_BOOKING',
    patterns: [
      { rx: /\b(?:confirm|accept)\s+(?:my\s+|the\s+)?booking\b/i, weight: 0.88, label: 'confirm_booking' },
    ],
  },
  {
    intent: 'OPEN_PROFILE',
    patterns: [
      { rx: /\b(?:open|go to|show|view)\s+(?:my\s+)?(?:profile|dashboard)\b/i, weight: 0.86, label: 'open_profile' },
    ],
  },
  {
    intent: 'GO_HOME',
    patterns: [
      { rx: /\b(?:go home|open home|home page)\b/i, weight: 0.86, label: 'go_home' },
    ],
  },
  {
    intent: 'GO_BACK',
    patterns: [
      { rx: /\b(?:go back|previous page)\b/i, weight: 0.86, label: 'go_back' },
    ],
  },
];

export function scoreUserIntent(lowerText: string): IntentScoreResult {
  const candidates: Array<{ intent: CanonicalIntent; score: number; labels: string[] }> = [];

  for (const rule of INTENT_RULES) {
    let score = 0;
    const labels: string[] = [];
    for (const p of rule.patterns) {
      if (p.rx.test(lowerText)) {
        score = Math.max(score, p.weight);
        labels.push(p.label);
      }
    }
    if (score > 0) {
      candidates.push({ intent: rule.intent, score, labels });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length === 0) {
    return {
      intent: 'HELP',
      confidence: 0.3,
      needsClarification: false,
      matchedSynonyms: [],
    };
  }

  const top = candidates[0];
  const second = candidates[1];
  const isAmbiguous =
    Boolean(second) && top.score - second.score < 0.08 && top.intent !== second.intent;

  if (isAmbiguous) {
    return {
      intent: 'CLARIFY',
      confidence: top.score,
      needsClarification: true,
      clarificationPrompt:
        'I heard two possible requests. Did you want to search jobs, find workers, or update your profile?',
      matchedSynonyms: [...top.labels, ...second.labels],
    };
  }

  return {
    intent: top.intent,
    confidence: top.score,
    needsClarification: false,
    matchedSynonyms: top.labels,
  };
}
