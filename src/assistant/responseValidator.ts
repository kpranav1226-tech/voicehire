// ============================================================
// VoiceHire — Response Validation Layer
// Checks non-emptiness, prevents verbatim repetition, and
// guarantees clear, honest fallback/clarification instead of
// generic welcome messages.
// ============================================================

import type { Language } from '../types/index.ts';

export interface ValidationContext {
  language: Language;
  previousAssistantReply?: string;
}

export function validateAssistantReply(
  candidateReply: string,
  ctx: ValidationContext
): string {
  const trimmed = candidateReply.trim();
  if (!trimmed) return '';

  // Prevent verbatim repetition when the exact same answer was just given
  if (
    ctx.previousAssistantReply &&
    ctx.previousAssistantReply.trim().toLowerCase() === trimmed.toLowerCase() &&
    trimmed.length > 30
  ) {
    if (ctx.language === 'telugu') {
      return `${trimmed} (మరింత సమాచారం కావాలంటే నిర్దిష్ట ప్రశ్న అడగండి.)`;
    }
    if (ctx.language === 'hindi') {
      return `${trimmed} (अधिक जानकारी के लिए कृपया स्पष्ट प्रश्न पूछें।)`;
    }
    return `${trimmed} Let me know if you need anything more specific.`;
  }

  return trimmed;
}
