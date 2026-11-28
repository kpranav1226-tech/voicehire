// ============================================================
// VoiceHire — Global Voice Navigation & Language Command Router
// ============================================================

import type { Language } from '../types/index.ts';
import { parseLanguageCommand } from './languageCommands.ts';

export type VoiceNavAction =
  | { type: 'navigate'; path: string; spokenLabel: string }
  | { type: 'go_back'; spokenLabel: string }
  | { type: 'switch_language'; language: Language }
  | null;

/**
 * Recognizes global navigation and language-switch voice commands
 * such as "Open my bookings", "Open my profile", "Show my applications",
 * "Find jobs near me", "Go back", or "Change language to Telugu".
 */
export function parseGlobalVoiceNavigation(raw: string): VoiceNavAction {
  const text = raw.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // Language switching commands
  if (/\b(change|switch|use|speak)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b|మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ/i.test(text)) {
    const langCmd = parseLanguageCommand(text);
    if (langCmd.status === 'matched') {
      return { type: 'switch_language', language: langCmd.language };
    }
  }

  if (/^(?:go\s+back|back)$/i.test(lower)) {
    return { type: 'go_back', spokenLabel: 'Going back.' };
  }
  if (/\b(?:open|show|go to|view)\s+(?:my\s+)?(?:bookings|applications)\b/i.test(lower)) {
    return { type: 'navigate', path: '/bookings', spokenLabel: 'Opening your bookings.' };
  }
  if (/\b(?:open|show|go to|view)\s+(?:my\s+)?profile\b/i.test(lower)) {
    return { type: 'navigate', path: '/profile', spokenLabel: 'Opening your profile.' };
  }
  if (/\b(?:go\s+home|open\s+home)\b/i.test(lower)) {
    return { type: 'navigate', path: '/', spokenLabel: 'Going home.' };
  }
  if (/\b(?:hire\s+workers|browse\s+workers|show\s+workers)\b/i.test(lower)) {
    return { type: 'navigate', path: '/hire', spokenLabel: 'Opening worker directory.' };
  }
  if (/^(?:post\s+a\s+job|create\s+a\s+job)$/i.test(lower)) {
    return { type: 'navigate', path: '/hire/post-job', spokenLabel: 'Opening job posting.' };
  }

  return null;
}
