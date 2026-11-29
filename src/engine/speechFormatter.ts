// ============================================================
// VoiceHire — Dedicated Speech Text Formatter
// Sanitizes UI strings, expands currency, abbreviations, and
// punctuation into smooth, natural spoken sentences without
// altering facts or reading decorative markup aloud.
// ============================================================

import { formatRupeesSpoken } from './conversationalFormatter.ts';

/**
 * Converts UI-oriented text (symbols, markdown, currency, abbreviations,
 * URLs, and punctuation) into natural spoken phrasing before TTS.
 */
export function formatTextForSpeech(rawText: string): string {
  let text = rawText.trim();
  if (!text) return '';

  // 1. Strip HTML tags and markdown formatting
  text = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/[`*_~#>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // 2. Replace URLs cleanly without reading query strings/slashes aloud
  text = text.replace(/https?:\/\/[^\s]+/gi, 'the website link');

  // 3. Convert Rupee currency patterns: "₹1,500/day", "Rs. 5000", "₹12,000"
  text = text.replace(
    /(?:₹|rs\.?|inr)\s*([\d,]+)(?:\s*\/\s*(day|hr|hour|month|job))?/gi,
    (_match, numStr: string, unit?: string) => {
      const amount = Number(numStr.replace(/,/g, ''));
      const spokenAmount = Number.isFinite(amount) && amount > 0
        ? formatRupeesSpoken(amount)
        : `${numStr} rupees`;
      if (!unit) return spokenAmount;
      const u = unit.toLowerCase();
      if (u === 'day') return `${spokenAmount} per day`;
      if (u === 'hr' || u === 'hour') return `${spokenAmount} per hour`;
      if (u === 'month') return `${spokenAmount} per month`;
      return `${spokenAmount} for the job`;
    }
  );

  // 4. Expand common abbreviations & units cleanly
  text = text
    .replace(/(\d+(?:\.\d+)?)\s*km\b/gi, (_m, n: string) =>
      Number(n) === 1 ? '1 kilometre' : `${n} kilometres`
    )
    .replace(/\byrs\s+exp\b/gi, 'years of experience')
    .replace(/\byrs\b/gi, 'years')
    .replace(/\be\.g\./gi, 'for example')
    .replace(/\bi\.e\./gi, 'that is')
    .replace(/\betc\./gi, 'and more')
    .replace(/\b2BHK\b/gi, '2 B H K')
    .replace(/\b3BHK\b/gi, '3 B H K')
    .replace(/\bBHK\b/gi, 'B H K')
    .replace(/\bMCB\b/g, 'M C B')
    .replace(/\bISI\b/g, 'I S I')
    .replace(/\bCCTV\b/g, 'C C T V')
    .replace(/\bAC\b/g, 'A C')
    .replace(/\bGPS\b/g, 'G P S');

  // 5. Replace decorative separators/bullets with natural clause breaks
  text = text
    .replace(/[•·|→←★☆✓✔✕×]/g, ', ')
    .replace(/\s*–\s*|\s*—\s*/g, ', ')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  // 6. Ensure clean ending punctuation so speech cadence resolves naturally
  if (text && !/[.!?।]$/.test(text)) {
    text = `${text}.`;
  }

  return text;
}
