// ============================================================
// VoiceHire — Conversational Speech Text Formatter
// Turns structured job/application facts into short, warm,
// natural everyday sentences without inventing any details.
// ============================================================

import type { Job, Language } from '../types/index.ts';
import { PROFESSION_LABELS } from '../types/index.ts';
import { LANGUAGE_REGISTRY } from '../i18n/languages.ts';

const ONES = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

/**
 * Formats Indian Rupee amounts into natural spoken phrasing:
 * - 1500 -> "fifteen hundred rupees"
 * - 800  -> "eight hundred rupees"
 * - 5000 -> "five thousand rupees"
 */
export function formatRupeesSpoken(amount: number): string {
  if (!amount || amount <= 0) {
    return 'an unspecified amount';
  }

  const rounded = Math.round(amount);

  // Natural "fifteen hundred", "twenty-five hundred" for clean X500 / X00 between 1100 and 1900
  if (rounded >= 1100 && rounded <= 1900 && rounded % 100 === 0) {
    const hundreds = rounded / 100;
    return `${ONES[hundreds]} hundred rupees`;
  }

  if (rounded < 100) {
    return `${twoDigitsToWords(rounded)} rupees`;
  }

  if (rounded < 1000 && rounded % 100 === 0) {
    return `${ONES[rounded / 100]} hundred rupees`;
  }

  if (rounded < 100000 && rounded % 1000 === 0) {
    const thousands = rounded / 1000;
    if (thousands < 100) {
      return `${twoDigitsToWords(thousands)} thousand rupees`;
    }
  }

  return `${rounded.toLocaleString('en-IN')} rupees`;
}

export function formatDistanceSpoken(distanceKm: number | null | undefined): string {
  if (distanceKm === null || distanceKm === undefined || Number.isNaN(distanceKm)) {
    return '';
  }
  const rounded = Math.round(distanceKm);
  if (rounded <= 0) {
    return 'right in your area';
  }
  if (rounded === 1) {
    return 'about one kilometre away';
  }
  return `about ${rounded} kilometres away`;
}

export function formatDateSpoken(isoDate: string): string {
  if (!isoDate) return '';
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const tmr = new Date(today);
  tmr.setDate(today.getDate() + 1);
  const tmrIso = tmr.toISOString().slice(0, 10);

  if (isoDate === todayIso) return 'today';
  if (isoDate === tmrIso) return 'tomorrow';

  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return `on ${parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}`;
}

export type AcknowledgementContext = 'search' | 'confirm' | 'next' | 'details' | 'update';

const ACKNOWLEDGEMENTS: Record<AcknowledgementContext, string[]> = {
  search: ['Sure, let me check.', 'Okay, here is what I found.', 'Alright, let me look for that.'],
  confirm: ['Got it.', 'Great!', 'Okay, done.'],
  next: ['Sure.', 'Alright, here is the next one.', 'Okay.'],
  details: ['Sure.', 'Here are the details.', 'Of course.'],
  update: ['Got it, updating that now.', 'Okay, let me update that.'],
};

/**
 * Picks a contextual conversational acknowledgement without noisy randomness.
 */
export function getConversationalAcknowledgement(
  context: AcknowledgementContext,
  turnIndex = 0
): string {
  const pool = ACKNOWLEDGEMENTS[context];
  return pool[Math.abs(turnIndex) % pool.length];
}

export function formatSalarySpoken(job: Pick<Job, 'budget' | 'paymentType'>): string {
  if (!job.budget || job.budget <= 0) {
    return "The employer hasn't specified the payment amount yet.";
  }
  const amountText = formatRupeesSpoken(job.budget);
  if (job.paymentType === 'per_day') {
    return `They're offering ${amountText} per day.`;
  }
  if (job.paymentType === 'hourly') {
    return `They're offering ${amountText} per hour.`;
  }
  return `It pays ${amountText} for the work.`;
}

export function formatJobCardSpoken(
  job: Job,
  options?: {
    distanceKm?: number | null;
    includeFollowUp?: boolean;
  }
): string {
  const trade = PROFESSION_LABELS[job.category].toLowerCase();
  const datePart = formatDateSpoken(job.preferredDate);
  const distancePart = formatDistanceSpoken(options?.distanceKm);
  const payPart = formatSalarySpoken(job);

  const intro = datePart
    ? `There's a ${trade} job in ${job.location} ${datePart}.`
    : `There's a ${trade} job in ${job.location}.`;

  const sentences = [intro, payPart];

  if (distancePart) {
    sentences.push(`It's ${distancePart}.`);
  }

  if (options?.includeFollowUp) {
    sentences.push('Want to hear more about this job, or check the next one?');
  }

  return sentences.join(' ');
}

export function formatJobSearchSummarySpeech(
  jobs: Job[],
  options?: {
    locationLabel?: string;
    firstJobDistanceKm?: number | null;
    turnIndex?: number;
  }
): string {
  if (jobs.length === 0) {
    return "I couldn't find any open jobs matching that right now. Want to try a different area or trade?";
  }

  if (jobs.length === 1) {
    const first = formatJobCardSpoken(jobs[0], {
      distanceKm: options?.firstJobDistanceKm,
      includeFollowUp: false,
    });
    return `Hey, I found one job for you. ${first} Want to apply or hear more details?`;
  }

  const areaNote = options?.locationLabel ? ` near ${options.locationLabel}` : '';
  const firstPreview = formatJobCardSpoken(jobs[0], {
    distanceKm: options?.firstJobDistanceKm,
    includeFollowUp: false,
  });

  return `I found ${jobs.length} open jobs${areaNote}. First, ${firstPreview.charAt(0).toLowerCase()}${firstPreview.slice(1)} Want me to tell you about the next job, or hear more details?`;
}

export function formatJobDetailsSpoken(job: Job, distanceKm?: number | null): string {
  const parts: string[] = [
    `Sure. This is for ${job.title} in ${job.location}.`,
  ];

  if (job.description) {
    parts.push(job.description);
  }

  parts.push(formatSalarySpoken(job));

  if (job.materialsProvided) {
    parts.push('Materials will be provided by the customer.');
  } else {
    parts.push('You may need to bring your own tools.');
  }

  const dist = formatDistanceSpoken(distanceKm);
  if (dist) {
    parts.push(`It is ${dist}.`);
  }

  return parts.join(' ');
}

export function formatJobApplicationPrompt(job: Job): string {
  return `Okay. Before I send your application, just confirm that you want to apply for ${job.title} in ${job.location}.`;
}

export function formatJobApplicationConfirmed(): string {
  return 'Great! Your application has been submitted. You can track it anytime in Bookings.';
}

export function formatJobPublishedSpeech(job: Job, matchCount: number): string {
  const trade = PROFESSION_LABELS[job.category].toLowerCase();
  if (matchCount > 0) {
    return `All set! Your ${trade} job in ${job.location} is published, and I found ${matchCount} local workers who match.`;
  }
  return `All set! Your ${trade} job in ${job.location} has been published.`;
}

export function formatVoicePreviewSentence(lang: Language): string {
  const meta = LANGUAGE_REGISTRY[lang];
  if (lang === 'telugu') {
    return 'నమస్కారం! నేను మీ వాయిస్‌హైర్ సహాయకురాలిని. మీకు దగ్గరలోని పనిని కనుగొనడంలో నేను సహాయం చేస్తాను.';
  }
  if (lang === 'hindi') {
    return 'नमस्ते! मैं आपकी वॉइसहायर सहायक हूँ। मैं आपको आस-पास का सही काम ढूँढने में मदद करूँगी।';
  }
  if (lang === 'tamil') {
    return 'வணக்கம்! நான் உங்கள் வாய்ஸ்ஹையர் உதவியாளர். அருகிலுள்ள வேலைகளைத் தேட நான் உதவுவேன்.';
  }
  if (lang === 'kannada') {
    return 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ವಾಯ್ಸ್‌ಹೈರ್ ಸಹಾಯಕಿ. ನಿಮ್ಮ ಹತ್ತಿರದ ಕೆಲಸಗಳನ್ನು ಹುಡುಕಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.';
  }
  return `Hey! I'm your VoiceHire assistant speaking in ${meta?.englishName ?? 'English'}. I can help you find nearby work or hire trusted local workers.`;
}
