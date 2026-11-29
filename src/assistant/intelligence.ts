// ============================================================
// VoiceHire — Modular Context-Aware AI Intelligence Layer
// Uses local capability registry & NLU rules by default (zero
// API keys), while allowing an external AI provider later.
// ============================================================

import type { Availability, Booking, Job, Language, Profession, Worker } from '../types/index.ts';
import { LANGUAGE_LABELS, PROFESSION_LABELS } from '../types/index.ts';
import { getLocalizedFaqAnswer, getPageHelpAnswer, WEBSITE_KNOWLEDGE_BASE } from './capabilities.ts';
import { parseLanguageCommand } from '../engine/languageCommands.ts';
import { parseCustomerJobSpeech, parseWorkerJobSearchSpeech, parseWorkerProfileSpeech, parseSpokenNumber } from '../engine/speechParser.ts';
import { parseAvailabilityChoice, parseConfirmIntent, parseNameAnswer } from '../engine/onboarding.ts';
import { formatRupeesSpoken } from '../engine/conversationalFormatter.ts';
import type { CurrentUser } from '../store/index.ts';
import type { ActiveWorkflow } from './workflows.ts';
import { normalizeUtterance } from './textNormalizer.ts';
import { resolveExtendedProfession } from './intentEngine.ts';
import { formatAssistantTemplate, formatRupeesForLang, getAssistantPhrase } from './i18nReplies.ts';
import { localizeBookingStatus, localizeAvailability, localizeJob, localizeLocation, localizeProfession, localizeSkill, localizeWorker, transliterateText } from '../engine/contentLocalizer.ts';
import { analyzeMultilingualQuery } from './multilingualNlu.ts';
import { formatQaTemplate } from './qaTemplates.ts';
import { matchWorkersToJob } from '../engine/matching.ts';
import { parseLocationFromSpeech } from '../data/indiaLocations.ts';
import { compareTwoWorkers, evaluateWorkerProfile } from '../engine/workerEvaluation.ts';
import { classifyConversationalQuestion } from './questionClassifier.ts';
import {
  retrieveAnalyticsAnswer,
  retrieveApplicationsSummary,
  retrievePeriodComparison,
  retrievePortfolioSummary,
  retrieveProfileCompleteness,
  retrieveSelectedWorkerAspect,
} from './dataRetriever.ts';
import { resolveIntentFromRegistry } from './intentRegistry.ts';
import { validateAssistantReply } from './responseValidator.ts';

export type PendingProposal =
  | { type: 'navigate'; path: string; label: string };

export type PendingConfirmation =
  | { type: 'apply_job'; job: Job }
  | { type: 'hire_worker'; worker: Worker }
  | { type: 'confirm_booking'; booking: Booking }
  | { type: 'cancel_job'; job: Job }
  | { type: 'cancel_booking'; booking: Booking }
  | { type: 'update_profile_name'; newName: string }
  | { type: 'update_availability'; availability: Availability }
  | { type: 'submit_active_form' };

export interface AssistantSearchContext {
  profession?: Profession | '';
  location?: string;
  nearbyOnly?: boolean;
}

export interface AssistantDecisionContext {
  route: string;
  currentLanguage: Language;
  currentUser: CurrentUser | null;
  hasActiveFormBridge: boolean;
  activeJobs: Job[];
  availableWorkers?: Worker[];
  activeWorkers?: Worker[];
  focusedJobIndex: number;
  focusedWorkerIndex?: number;
  userBookings: Booking[];
  searchContext: AssistantSearchContext;
  pendingProposal: PendingProposal | null;
  pendingConfirmation: PendingConfirmation | null;
  activeWorkflow?: ActiveWorkflow | null;
  previousAssistantReply?: string;
}

export interface ProfilePatch {
  name?: string;
  phone?: string;
  location?: string;
  profession?: Profession;
  dailyWage?: number;
  experienceYears?: number;
  availability?: Availability;
  skills?: string[];
  bio?: string;
}

export type AssistantAction =
  | { type: 'none' }
  | { type: 'stop_speaking' }
  | { type: 'repeat' }
  | { type: 'cancel_pending' }
  | { type: 'confirm_pending' }
  | { type: 'accept_proposal' }
  | { type: 'navigate'; path: string }
  | { type: 'go_back' }
  | { type: 'switch_language'; language: Language }
  | { type: 'search_jobs'; profession?: Profession | ''; location?: string; city?: string; state?: string; scope?: 'local' | 'state' | 'india'; nearbyOnly?: boolean; maxBudget?: number; useSavedCity?: boolean }
  | { type: 'search_nearby_gps'; profession?: Profession | '' }
  | { type: 'focus_job'; index: number }
  | { type: 'read_job_details'; index: number }
  | { type: 'read_job_salary'; index: number }
  | { type: 'propose_apply_job'; job: Job }
  | { type: 'show_posted_jobs' }
  | { type: 'edit_posted_job'; index: number }
  | { type: 'propose_cancel_job'; job: Job }
  | { type: 'show_bookings' }
  | { type: 'propose_cancel_booking'; booking: Booking }
  | { type: 'update_location_direct'; location: string; city?: string; state?: string; scope?: 'local' | 'state' | 'india' }
  | { type: 'update_profile_fields'; patch: ProfilePatch }
  | { type: 'read_profile' }
  | { type: 'propose_update_name'; newName: string }
  | { type: 'propose_update_availability'; availability: Availability }
  | { type: 'start_worker_registration'; utterance: string }
  | { type: 'start_customer_registration'; utterance: string }
  | { type: 'start_job_posting'; utterance: string }
  | { type: 'advance_workflow'; utterance: string }
  | {
      type: 'search_workers';
      profession?: Profession | '';
      skill?: string;
      location?: string;
      city?: string;
      state?: string;
      scope?: 'local' | 'state' | 'india';
      availableOnly?: boolean;
      minExperience?: number;
      minRating?: number;
      maxWage?: number;
      languageFilter?: Language;
      sortBy?: 'cheapest' | 'highest_rated';
      limit?: number;
      useSavedCity?: boolean;
    }
  | { type: 'focus_worker'; index: number }
  | { type: 'read_worker_details'; index: number }
  | { type: 'propose_confirm_booking'; booking: Booking }
  | { type: 'show_completed_jobs' }
  | { type: 'propose_hire_worker'; worker: Worker }
  | { type: 'read_analytics'; focus?: 'views' | 'rating' | 'improve' | 'all' }
  | { type: 'share_work_location' }
  | { type: 'read_work_location' }
  | { type: 'forward_to_form'; utterance: string };

export interface AssistantPlan {
  replyText: string;
  action: AssistantAction;
  nextProposal?: PendingProposal | null;
  nextConfirmation?: PendingConfirmation | null;
  updatedSearchContext?: AssistantSearchContext;
}

function extractOrdinalIndex(lower: string): number | null {
  if (/\b(second|2nd)\b/.test(lower)) return 1;
  if (/\b(third|3rd)\b/.test(lower)) return 2;
  if (/\b(fourth|4th)\b/.test(lower)) return 3;
  if (/\b(first|1st)\b/.test(lower)) return 0;
  if (/\b(two)\b/.test(lower)) return 1;
  if (/\b(three)\b/.test(lower)) return 2;
  if (/\b(four)\b/.test(lower)) return 3;
  if (/\b(one)\b/.test(lower)) return 0;
  return null;
}

/**
 * Pure local intelligence planner interpreting natural user speech
 * against real VoiceHire routes, jobs, bookings, and user permissions.
 */
export function planAssistantResponse(
  rawUtterance: string,
  ctx: AssistantDecisionContext
): AssistantPlan {
  const lang = ctx.currentLanguage;
  const norm = normalizeUtterance(rawUtterance);
  const text = norm.normalized;
  if (!text) {
    return { replyText: getAssistantPhrase(lang, 'didNotHear'), action: { type: 'none' } };
  }
  const lower = norm.lower;

  // 1. Immediate playback / cancel controls
  if (/^(?:stop|stop speaking|stop talking|quiet|mute|ఆపు|रुक जाओ)$/i.test(lower)) {
    return { replyText: '', action: { type: 'stop_speaking' } };
  }
  if (/\b(repeat|say that again|repeat what you said)\b|మళ్ళీ చెప్పు|फिर से/i.test(lower)) {
    return { replyText: '', action: { type: 'repeat' } };
  }
  if (/^(?:cancel|never mind|stop this|no thanks|రద్దు|रद्द)$/i.test(lower)) {
    return {
      replyText: getAssistantPhrase(lang, 'cancelled'),
      action: { type: 'cancel_pending' },
      nextProposal: null,
      nextConfirmation: null,
    };
  }

  // 1a. Language switching preserves active workflow
  if (
    !/\b(?:workers?|who|anyone)\s+speaks?\b/i.test(text) &&
    /\b(change|switch|speak|use)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b|మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ|बोला|બોલો|ਬੋਲੋ|اردو/i.test(
      text
    )
  ) {
    const langRes = parseLanguageCommand(text);
    if (langRes.status === 'matched') {
      return {
        replyText: formatAssistantTemplate(langRes.language, 'switchingToLang', { lang: langRes.language }),
        action: { type: 'switch_language', language: langRes.language },
      };
    }
    if (langRes.status === 'ambiguous') {
      return {
        replyText: getAssistantPhrase(lang, 'multiLangHeard'),
        action: { type: 'none' },
      };
    }
  }

  // 1b. Active multi-turn workflow (registration or job posting)
  if (ctx.activeWorkflow) {
    return {
      replyText: '',
      action: { type: 'advance_workflow', utterance: text },
    };
  }

  // 2. Pending confirmation or pending navigation proposal ("Yes" / "No")
  const confirmIntent = parseConfirmIntent(lower);
  if (ctx.pendingConfirmation) {
    if (confirmIntent === 'confirm') {
      return { replyText: '', action: { type: 'confirm_pending' } };
    }
    if (confirmIntent === 'edit' || /\bno\b/i.test(lower)) {
      return {
        replyText: getAssistantPhrase(lang, 'didNotMakeChange'),
        action: { type: 'cancel_pending' },
        nextConfirmation: null,
      };
    }
  }
  if (ctx.pendingProposal && confirmIntent === 'confirm') {
    return {
      replyText: formatAssistantTemplate(lang, 'openingPage', { page: transliterateText(ctx.pendingProposal.label, lang) }),
      action: { type: 'accept_proposal' },
      nextProposal: null,
    };
  }

  // 3. Language switching anywhere
  if (
    !/\b(?:workers?|who|anyone)\s+speaks?\b/i.test(text) &&
    /\b(change|switch|speak|use)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b|మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ|बोला|બોલો|ਬੋਲੋ|اردو/i.test(
      text
    )
  ) {
    const langRes = parseLanguageCommand(text);
    if (langRes.status === 'matched') {
      return {
        replyText: formatAssistantTemplate(langRes.language, 'switchingToLang', { lang: langRes.language }),
        action: { type: 'switch_language', language: langRes.language },
      };
    }
    if (langRes.status === 'ambiguous') {
      return {
        replyText: getAssistantPhrase(lang, 'multiLangHeard'),
        action: { type: 'none' },
      };
    }
  }

  // 4. Website knowledge & FAQ questions (localized in all 13 languages)
  for (const entry of WEBSITE_KNOWLEDGE_BASE) {
    if (entry.patterns.some((rx) => rx.test(lower))) {
      return {
        replyText: getLocalizedFaqAnswer(entry, lang),
        action: { type: 'none' },
        nextProposal:
          entry.suggestedRoute && entry.suggestedActionLabel
            ? { type: 'navigate', path: entry.suggestedRoute, label: entry.suggestedActionLabel }
            : null,
      };
    }
  }

  // 5. Context-aware form updates when user is on a form route (e.g. /hire/post-job)
  if (
    ctx.hasActiveFormBridge &&
    (/\b(change|set|update)\s+(?:the\s+)?(?:budget|date|location|title|description)\b/i.test(lower) ||
      /\bsubmit(?:\s+it)?\b/i.test(lower) ||
      (ctx.route.startsWith('/hire/post-job') && parseSpokenNumber(lower) !== undefined && /\bbudget|rupees|rs\b/i.test(lower)))
  ) {
    return {
      replyText: '',
      action: { type: 'forward_to_form', utterance: text },
    };
  }

  // 5b. Conversational Registration & Job Posting Triggers
  if (
    /\b(?:create|register|make|setup|set up)\s+(?:my\s+|a\s+)?(?:customer|job provider|employer)\s+(?:profile|account)\b|\bregister as a (?:customer|job provider|employer)\b/i.test(
      lower
    )
  ) {
    return {
      replyText: '',
      action: { type: 'start_customer_registration', utterance: text },
    };
  }

  if (
    /\b(?:create|register|make|setup|set up)\s+(?:my\s+|a\s+)?(?:worker\s+)?profile\b|\bi want to register as\b|\bregister as an?\b/i.test(
      lower
    ) &&
    !/\b(customer|job provider|employer)\b/i.test(lower)
  ) {
    return {
      replyText: '',
      action: { type: 'start_worker_registration', utterance: text },
    };
  }

  if (
    /\b(?:post a job|create a job|i want to post a job)\b/i.test(lower) ||
    /\b(?:i need|need)\s+an?\s+(?:electrician|plumber|painter|carpenter|decorator|helper|household helper)\b/i.test(lower)
  ) {
    return {
      replyText: '',
      action: { type: 'start_job_posting', utterance: text },
    };
  }

  // 5c. Voice Worker Discovery ("Find three plumbers near me", "Show the next worker", "Tell me about this worker")
  if (/\b(next worker|show the next worker)\b/i.test(lower) && (ctx.activeWorkers?.length ?? 0) > 0) {
    const nextIdx = Math.min((ctx.focusedWorkerIndex ?? 0) + 1, (ctx.activeWorkers?.length ?? 1) - 1);
    return { replyText: '', action: { type: 'focus_worker', index: nextIdx } };
  }
  if (/\b(previous worker|last worker)\b/i.test(lower) && (ctx.activeWorkers?.length ?? 0) > 0) {
    const prevIdx = Math.max((ctx.focusedWorkerIndex ?? 0) - 1, 0);
    return { replyText: '', action: { type: 'focus_worker', index: prevIdx } };
  }
  if (/\b(tell me about (?:this|that) worker|worker details|open worker profile)\b/i.test(lower) && (ctx.activeWorkers?.length ?? 0) > 0) {
    return { replyText: '', action: { type: 'read_worker_details', index: ctx.focusedWorkerIndex ?? 0 } };
  }

  // 5d. Answer-First Question Classifier (Analytics, Worker Evaluation, Hiring, Workplace Location)
  const regEarly = resolveIntentFromRegistry(text);
  if (regEarly.intent === 'COMPARE_PERIODS') {
    const cw = ctx.currentUser?.role === 'worker'
      ? (ctx.availableWorkers ?? []).find((w) => w.id === ctx.currentUser?.id)
      : undefined;
    const res = retrievePeriodComparison(cw, ctx.userBookings, lang);
    return {
      replyText: validateAssistantReply(res.reply, { language: lang, previousAssistantReply: ctx.previousAssistantReply }),
      action: { type: 'none' },
    };
  }

  const qClass = classifyConversationalQuestion(text);
  if (qClass.category === 'GET_WORK_LOCATION') {
    return { replyText: '', action: { type: 'read_work_location' } };
  }
  if (
    qClass.category === 'GET_ANALYTICS_SUMMARY' ||
    qClass.category === 'GET_RATING' ||
    qClass.category === 'GET_APPLICATION_COUNT' ||
    qClass.category === 'GET_PROFILE_VIEWS' ||
    qClass.category === 'GET_IMPROVEMENT_TIPS' ||
    qClass.category === 'GET_SKILL_PERFORMANCE'
  ) {
    const kindMap = {
      GET_ANALYTICS_SUMMARY: 'summary',
      GET_RATING: 'rating',
      GET_APPLICATION_COUNT: 'applications',
      GET_PROFILE_VIEWS: 'views',
      GET_IMPROVEMENT_TIPS: 'improve',
      GET_SKILL_PERFORMANCE: 'skills',
    } as const;
    const retrieved = retrieveAnalyticsAnswer(
      kindMap[qClass.category],
      ctx.currentUser,
      ctx.availableWorkers ?? [],
      ctx.userBookings,
      ctx.activeJobs,
      lang
    );
    return {
      replyText: validateAssistantReply(retrieved.reply, {
        language: lang,
        previousAssistantReply: ctx.previousAssistantReply,
      }),
      action: retrieved.navigateTo ? { type: 'navigate', path: retrieved.navigateTo } : { type: 'none' },
    };
  }

  if (qClass.category === 'COMPARE_WORKERS') {
    const pool = ctx.activeWorkers ?? [];
    if (pool.length >= 2) {
      return {
        replyText: validateAssistantReply(compareTwoWorkers(pool[0], pool[1], lang), {
          language: lang,
          previousAssistantReply: ctx.previousAssistantReply,
        }),
        action: { type: 'none' },
      };
    }
    return {
      replyText: 'Please search for workers first so I have at least two workers to compare.',
      action: { type: 'none' },
    };
  }

  if (qClass.category === 'HIRE_SELECTED_WORKER') {
    const pool = ctx.activeWorkers ?? [];
    const ord = qClass.ordinalIndex ?? ctx.focusedWorkerIndex ?? 0;
    const targetW = pool[ord];
    if (!targetW) {
      return {
        replyText: 'Which worker would you like to hire? Please search for workers first.',
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
    const wName = transliterateText(targetW.name, lang);
    return {
      replyText: `Should I send a hiring request to ${wName} (${localizeProfession(targetW.profession, lang)}, ${formatRupeesForLang(targetW.minimumWage, lang)}/day)? Say confirm to proceed.`,
      action: { type: 'propose_hire_worker', worker: targetW },
      nextConfirmation: { type: 'hire_worker', worker: targetW },
    };
  }

  if (qClass.category === 'GET_SELECTED_WORKER_FIELD') {
    const pool = ctx.activeWorkers ?? [];
    const idx = qClass.ordinalIndex ?? ctx.focusedWorkerIndex ?? 0;
    const targetW = pool[idx];
    if (!targetW) {
      return {
        replyText: 'Please search for workers first so I know which worker you are asking about.',
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
    if (qClass.ordinalIndex !== null && qClass.ordinalIndex !== undefined && qClass.workerAspect === 'summary') {
      return { replyText: '', action: { type: 'focus_worker', index: idx } };
    }
    const answer = retrieveSelectedWorkerAspect(targetW, qClass.workerAspect ?? 'summary', lang);
    return {
      replyText: validateAssistantReply(answer, {
        language: lang,
        previousAssistantReply: ctx.previousAssistantReply,
      }),
      action: { type: 'none' },
    };
  }

  // 5d-bis. Centralized Intent Registry dispatch (Portfolio, Applications, Completeness, Period Comparison, Map, Language/Rating/Price/Budget Search)
  const reg = resolveIntentFromRegistry(text);
  const currentWorkerRecord = ctx.currentUser?.role === 'worker'
    ? (ctx.availableWorkers ?? []).find((w) => w.id === ctx.currentUser?.id)
    : undefined;

  if (reg.intent === 'COMPARE_PERIODS') {
    const res = retrievePeriodComparison(currentWorkerRecord, ctx.userBookings, lang);
    return {
      replyText: validateAssistantReply(res.reply, { language: lang, previousAssistantReply: ctx.previousAssistantReply }),
      action: { type: 'none' },
    };
  }

  if (reg.intent === 'PROFILE_COMPLETENESS') {
    const res = retrieveProfileCompleteness(currentWorkerRecord, ctx.userBookings, ctx.activeJobs, lang);
    return {
      replyText: validateAssistantReply(res.reply, { language: lang, previousAssistantReply: ctx.previousAssistantReply }),
      action: { type: 'navigate', path: res.navigateTo },
    };
  }

  if (reg.intent === 'COUNT_PORTFOLIO' || reg.intent === 'FILTER_PORTFOLIO') {
    const res = retrievePortfolioSummary(currentWorkerRecord, reg.entities.portfolioFilter, lang);
    return {
      replyText: validateAssistantReply(res.reply, { language: lang, previousAssistantReply: ctx.previousAssistantReply }),
      action: res.navigateTo ? { type: 'navigate', path: res.navigateTo } : { type: 'none' },
    };
  }

  if (
    reg.intent === 'VIEW_PENDING_APPLICATIONS' ||
    reg.intent === 'VIEW_ACCEPTED_APPLICATIONS' ||
    reg.intent === 'VIEW_DECLINED_APPLICATIONS'
  ) {
    const statusMap = {
      VIEW_PENDING_APPLICATIONS: 'pending',
      VIEW_ACCEPTED_APPLICATIONS: 'accepted',
      VIEW_DECLINED_APPLICATIONS: 'declined',
    } as const;
    const res = retrieveApplicationsSummary(ctx.userBookings, statusMap[reg.intent], lang);
    return {
      replyText: validateAssistantReply(res.reply, { language: lang, previousAssistantReply: ctx.previousAssistantReply }),
      action: { type: 'navigate', path: res.navigateTo },
    };
  }

  if (reg.intent === 'WITHDRAW_APPLICATION') {
    const pendingBooking = ctx.userBookings.find(
      (b) => b.status === 'posted' || b.status === 'worker_selected'
    );
    if (!pendingBooking) {
      return {
        replyText: 'You do not have any pending job applications to withdraw right now.',
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/bookings', label: 'Bookings' },
      };
    }
    return {
      replyText: `Do you want me to withdraw/cancel your application ${pendingBooking.id}? Say "yes" or "confirm".`,
      action: { type: 'propose_cancel_booking', booking: pendingBooking },
      nextConfirmation: { type: 'cancel_booking', booking: pendingBooking },
    };
  }

  if (reg.intent === 'OPEN_MAP') {
    return { replyText: '', action: { type: 'read_work_location' } };
  }

  const isCodeSwitchedOrNative =
    /\b(?:kavali|kaavali|chahiye|venum|beku|dikhao|chupinchu|kaattu|torisi|hava|chai|joie|chahida|kaam|pani|velai|kelasa)\b/i.test(lower) ||
    /[\u0600-\u0DFF]/.test(text);

  if (
    (reg.intent === 'FIND_WORKERS_BY_LANGUAGE' ||
      reg.intent === 'FIND_WORKERS_BY_RATING' ||
      reg.intent === 'FIND_WORKERS_BY_PRICE' ||
      (isCodeSwitchedOrNative && reg.intent === 'FIND_WORKERS' && !/\bjobs?\b/i.test(lower)))
  ) {
    return {
      replyText: '',
      action: {
        type: 'search_workers',
        profession: reg.entities.skill ? '' : (reg.entities.profession || ''),
        skill: reg.entities.skill,
        city: reg.entities.city,
        state: reg.entities.state,
        scope: reg.entities.isAllIndia ? 'india' : reg.entities.city ? 'local' : reg.entities.state ? 'state' : undefined,
        availableOnly: reg.entities.availableOnly,
        minExperience: reg.entities.minExperience,
        minRating: reg.entities.minRating,
        maxWage: reg.entities.maxWage,
        languageFilter: reg.entities.languageFilter,
        useSavedCity: reg.entities.useSavedCity,
      },
    };
  }

  if (
    reg.intent === 'FIND_JOBS_BY_BUDGET' ||
    reg.intent === 'FIND_JOBS_BY_DATE' ||
    (isCodeSwitchedOrNative && reg.intent === 'FIND_JOBS' && !/\bcompleted\b/i.test(lower))
  ) {
    return {
      replyText: '',
      action: {
        type: 'search_jobs',
        profession: reg.entities.profession || '',
        location: reg.entities.city ?? reg.entities.state,
        city: reg.entities.city,
        state: reg.entities.state,
        scope: reg.entities.isAllIndia ? 'india' : reg.entities.city ? 'local' : reg.entities.state ? 'state' : undefined,
        maxBudget: reg.entities.budget,
        useSavedCity: reg.entities.useSavedCity,
      },
    };
  }

  // 5e. Legacy Worker Follow-Ups & Profile/Portfolio/Location Commands
  if (
    /\b(?:tell me about|what about)\s+(?:the\s+)?(?:first|second|third|1st|2nd|3rd|him|her|this one)\b/i.test(lower) &&
    (ctx.activeWorkers?.length ?? 0) > 0
  ) {
    const ord = extractOrdinalIndex(lower) ?? (ctx.focusedWorkerIndex ?? 0);
    const targetW = ctx.activeWorkers?.[ord];
    if (targetW) {
      return { replyText: '', action: { type: 'focus_worker', index: ord } };
    }
  }

  if (
    /\b(compare (?:them|the first and second|these workers)|which (?:one|worker) (?:is better|has more experience|is cheaper))\b/i.test(
      lower
    )
  ) {
    const pool = ctx.activeWorkers ?? [];
    if (pool.length >= 2) {
      return {
        replyText: compareTwoWorkers(pool[0], pool[1], lang),
        action: { type: 'none' },
      };
    }
    return {
      replyText: 'Please search for workers first so I have at least two workers to compare.',
      action: { type: 'none' },
    };
  }

  if (
    /\b(is (?:he|she|this person|this worker) experienced|how much does (?:he|she|this worker) charge|does (?:he|she|this worker) have (?:relevant )?portfolio|what (?:information )?is missing from (?:his|her|this worker'?s?) profile|is (?:he|she|this person) suitable)\b/i.test(
      lower
    ) &&
    (ctx.activeWorkers?.length ?? 0) > 0
  ) {
    const targetW = ctx.activeWorkers![ctx.focusedWorkerIndex ?? 0];
    if (targetW) {
      const ev = evaluateWorkerProfile(targetW, lang);
      const replyText = /\bmissing\b/i.test(lower)
        ? ev.missingFields.length > 0
          ? `${transliterateText(targetW.name, lang)} is missing: ${ev.missingFields.join(', ')}.`
          : `${transliterateText(targetW.name, lang)} has a complete profile.`
        : ev.suitabilityNote;
      return { replyText, action: { type: 'none' } };
    }
  }

  if (/\b(?:hire|book)\s+(?:him|her|this worker|the (?:first|second|third) worker)\b/i.test(lower)) {
    const pool = ctx.activeWorkers ?? [];
    const ord = extractOrdinalIndex(lower) ?? ctx.focusedWorkerIndex ?? 0;
    const targetW = pool[ord];
    if (!targetW) {
      return {
        replyText: 'Which worker would you like to hire? Please search for workers first.',
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
    const wName = transliterateText(targetW.name, lang);
    return {
      replyText: `Should I send a hiring request to ${wName} (${localizeProfession(targetW.profession, lang)}, ${formatRupeesForLang(targetW.minimumWage, lang)}/day)? Say confirm to proceed.`,
      action: { type: 'propose_hire_worker', worker: targetW },
      nextConfirmation: { type: 'hire_worker', worker: targetW },
    };
  }

  // 5e. Worker Profile Analytics, Portfolio, Photo & Workplace Location
  if (
    /\b(show my analytics|how is my profile performing|profile performance|how many people viewed my profile|am i getting more views|how can i improve|show my rating|what is my average rating|show my reviews)\b/i.test(
      lower
    )
  ) {
    const focus: 'views' | 'rating' | 'improve' | 'all' = /\bview/i.test(lower)
      ? 'views'
      : /\b(rating|review)/i.test(lower)
        ? 'rating'
        : /\bimprove/i.test(lower)
          ? 'improve'
          : 'all';
    return { replyText: '', action: { type: 'read_analytics', focus } };
  }

  if (/\b(upload|change|remove)\s+(?:my\s+)?(?:profile\s+)?(?:photo|picture)\b/i.test(lower)) {
    return {
      replyText: 'Opening your Profile so you can upload, replace, or remove your profile photo.',
      action: { type: 'navigate', path: '/profile' },
    };
  }

  if (/\b(show my portfolio|my portfolio|add (?:my )?recent .* work|add .* to my portfolio|delete the last project)\b/i.test(lower)) {
    return {
      replyText: 'Opening your Profile Work Portfolio where you can add, edit, or delete completed work projects.',
      action: { type: 'navigate', path: '/profile' },
    };
  }

  if (/\b(share (?:the )?work(?:place)? location|send (?:the )?location to (?:the )?worker|update (?:the )?work(?:place)? location|share (?:the )?exact address)\b/i.test(lower)) {
    return { replyText: '', action: { type: 'share_work_location' } };
  }

  if (/\b(where is my work|read (?:the )?work address|show (?:me )?(?:the )?workplace map|open (?:the )?location in maps|show my work location)\b/i.test(lower)) {
    return { replyText: '', action: { type: 'read_work_location' } };
  }
  const hasWorkerSearchVerb = /\b(?:find|show|search|get)\b/i.test(lower);
  const extProf = resolveExtendedProfession(lower);
  const hasWorkerSearchTarget =
    /\b(?:electricians?|plumbers?|painters?|carpenters?|decorators?|helpers?|workers?|masons?|drivers?|cleaners?|mechanics?|cooks?|technicians?|welders?|tailors?|gardeners?|pest\s*control|ac\s*repair|appliance\s*repair)\b/i.test(
      lower
    ) || Boolean(extProf.profession);
  if (
    (
      (hasWorkerSearchVerb && hasWorkerSearchTarget) ||
      (/\b(?:workers?|electricians?|plumbers?|painters?|carpenters?)\b/i.test(lower) && /\b(?:near me|nearby|local|in my city|my selected city)\b/i.test(lower)) ||
      (/(?:పనివారు|పనివారిని|कामगार)/.test(text) && /(?:దగ్గర|స్థానిక|आस-पास|पास|स्थानीय)/.test(text))
    ) &&
    !/\bjobs?\b/i.test(lower)
  ) {
    const parsedW = parseWorkerJobSearchSpeech(text);
    const locParsed = parseLocationFromSpeech(text);
    const ext = extProf;
    const expMatch = lower.match(/(?:more than|over|at least|minimum|min|>)\s*(\d+)\s*(?:years?|yrs?)|(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)/i);
    const minExperience = expMatch ? Number(expMatch[1] ?? expMatch[2]) : undefined;
    const ratingMatch = lower.match(/(?:rating\s*(?:above|over|at least|>=?)|at least)\s*(\d(?:\.\d)?)\s*(?:stars?|★)?/i);
    const minRating = ratingMatch ? Number(ratingMatch[1]) : undefined;
    const numMatch = lower.match(/\b(\d+|one|two|three|four|five)\b(?!\s*(?:years?|yrs?|stars?|★|rs\b|rupees?))/i);
    const wordToNum: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    const limit = numMatch ? (wordToNum[numMatch[1]] ?? Number(numMatch[1])) : undefined;
    const skillMatch = lower.match(/\b(ac\s*repair|appliance\s*repair|pest\s*control|mechanic|welder|mason|tailor|gardener|house\s*clean(?:ing|er)?|construction)\b/i);
    const skill = skillMatch ? skillMatch[1].replace(/\s+/g, ' ').trim() : undefined;
    const sortBy: 'cheapest' | 'highest_rated' | undefined = /\b(?:highest[- ]rated|top[- ]rated|best)\b/i.test(lower)
      ? 'highest_rated'
      : /\b(?:cheapest|lowest[- ]rate|lowest[- ]price|most affordable)\b/i.test(lower)
        ? 'cheapest'
        : undefined;
    const explicitLocalPhrase =
      /\b(?:local|near me|nearby|in my city|my selected city|my area)\b/i.test(lower) ||
      /(?:దగ్గర|స్థానిక|आस-पास|पास|स्थानीय)/.test(text);
    const wantsLocal =
      !locParsed.city &&
      !locParsed.isAllIndia &&
      explicitLocalPhrase;
    return {
      replyText: '',
      action: {
        type: 'search_workers',
        profession: skill ? '' : (parsedW.profession || ext.profession || ''),
        skill,
        location: wantsLocal ? undefined : (locParsed.city ?? locParsed.state ?? parsedW.location),
        city: locParsed.city,
        state: wantsLocal ? undefined : locParsed.state,
        scope: locParsed.isAllIndia ? 'india' : locParsed.city ? 'local' : locParsed.state ? 'state' : undefined,
        availableOnly: /\bavailable|today|tomorrow|now\b/i.test(lower),
        minExperience,
        minRating,
        sortBy,
        limit,
        useSavedCity: wantsLocal,
      },
    };
  }

  if (/\b(?:show|view)\s+(?:my\s+)?(?:\d+\s+)?completed\s+(?:jobs?|bookings?|work)\b/i.test(lower)) {
    return { replyText: '', action: { type: 'show_completed_jobs' } };
  }

  if (/\b(?:confirm|accept)\s+(?:my\s+|the\s+)?booking\b/i.test(lower) && ctx.userBookings.length > 0) {
    const targetBooking =
      ctx.userBookings.find((b) => b.status === 'worker_selected' || b.status === 'scope_confirmed') ??
      ctx.userBookings[0];
    return {
      replyText: formatAssistantTemplate(lang, 'confirmBookingPrompt', { id: targetBooking.id }),
      action: { type: 'propose_confirm_booking', booking: targetBooking },
      nextConfirmation: { type: 'confirm_booking', booking: targetBooking },
    };
  }

  // 6. Profile reading & updates for BOTH workers and job providers (customers)
  if (
    /\b(what is my profile|show my profile details|read my profile|my profile details|who am i signed in as|what is my (?:wage|rate|phone|mobile|experience|trade|role))\b/i.test(
      lower
    )
  ) {
    if (!ctx.currentUser) {
      return {
        replyText: getAssistantPhrase(lang, 'notSignedIn'),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }
    return {
      replyText: '',
      action: { type: 'read_profile' },
    };
  }

  // Natural profile field extraction (phone, wage, experience, trade, skills, bio, availability, location)
  const phoneMatch = text.match(/\b(?:phone|mobile|number)\s*(?:to|is|as)?\s*([+\d\s-]{8,16})/i);
  const wageMatch = text.match(/\b(?:daily\s+)?(?:wage|rate|pay|salary)\s*(?:to|is|as)?\s*₹?\s*(\d{3,5})/i);
  const expMatch = text.match(/\b(?:experience\s*(?:to|is|as)?\s*(\d{1,2})|(\d{1,2})\s*(?:\+?\s*)?years?\s+(?:of\s+)?experience)\b/i);
  const bioMatch = text.match(/\b(?:change|update|set)\s+(?:my\s+)?bio\s+(?:to|as)\s+(.+)/i);
  const skillsMatch = text.match(/\b(?:add|set|update|change)\s+(?:my\s+)?skills?\s+(?:to|as)?\s+(.+)/i);
  const tradeMatch = /\b(?:change|update|set)\s+(?:my\s+)?(?:trade|profession|work|role)\s+(?:to|as)\s+/i.test(lower);
  const availDirect =
    /\b(?:mark|set)\s+(?:me|myself|my\s+status|my\s+availability)\s+(?:as|to)\s+(available|busy|offline)\b/i.test(lower) ||
    /\bi am (available|busy|offline)\b/i.test(lower);

  const changeLocMatch = text.match(
    /(?:\b(?:change|update|set)\s+(?:my\s+)?location|\band\s+(?:my\s+)?location)\s+(?:to|as)\s+(.+)/i
  );
  if (
    phoneMatch ||
    wageMatch ||
    expMatch ||
    bioMatch ||
    skillsMatch ||
    tradeMatch ||
    availDirect ||
    changeLocMatch ||
    /\bi want to work in\s+([a-z\s]+)/i.test(lower)
  ) {
    if (!ctx.currentUser) {
      return {
        replyText: getAssistantPhrase(lang, 'notSignedIn'),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }

    const patch: ProfilePatch = {};
    const summaryParts: string[] = [];

    if (changeLocMatch || /\bi want to work in\s+([a-z\s]+)/i.test(lower)) {
      const locSource = changeLocMatch ? changeLocMatch[1].split(/\band\b/i)[0] : text;
      const parsedLoc = parseWorkerProfileSpeech(`in ${locSource}`).location || locSource.replace(/[.!?]+$/, '').trim();
      if (parsedLoc) {
        patch.location = parsedLoc;
        summaryParts.push(localizeLocation(parsedLoc, lang));
      }
    }

    if (phoneMatch) {
      const digits = phoneMatch[1].replace(/\D/g, '').slice(-10);
      if (digits.length < 10) {
        return {
          replyText: getAssistantPhrase(lang, 'askTenDigitPhone'),
          action: { type: 'none' },
        };
      }
      patch.phone = digits;
      summaryParts.push(digits);
    }

    if (ctx.currentUser.role === 'worker') {
      if (wageMatch) {
        const wage = Number(wageMatch[1]);
        if (wage >= 100 && wage <= 25000) {
          patch.dailyWage = wage;
          summaryParts.push(formatRupeesForLang(wage, lang));
        }
      }
      if (expMatch) {
        const yrs = Number(expMatch[1] || expMatch[2]);
        if (yrs >= 0 && yrs <= 60) {
          patch.experienceYears = yrs;
          summaryParts.push(String(yrs));
        }
      }
      if (tradeMatch) {
        const parsedTrade = parseWorkerProfileSpeech(text).profession;
        if (parsedTrade) {
          patch.profession = parsedTrade;
          summaryParts.push(localizeProfession(parsedTrade, lang));
        }
      }
      if (skillsMatch) {
        const parsedSkills = skillsMatch[1]
          .split(/,|and/i)
          .map((s) => s.trim().replace(/[.!?]+$/, ''))
          .filter((s) => s.length >= 2);
        if (parsedSkills.length > 0) {
          patch.skills = parsedSkills;
          summaryParts.push(parsedSkills.join(', '));
        }
      }
      if (bioMatch) {
        const bioText = bioMatch[1].trim();
        if (bioText) {
          patch.bio = bioText;
          summaryParts.push(transliterateText(bioText, lang));
        }
      }
      if (availDirect) {
        const avail = parseAvailabilityChoice(lower) ?? 'available';
        patch.availability = avail;
        summaryParts.push(localizeAvailability(avail, lang));
      }
    } else if (wageMatch || expMatch || tradeMatch || skillsMatch || availDirect) {
      return {
        replyText:
          lang === 'english'
            ? 'Daily wage, trade, experience, and availability belong to worker profiles. As a job provider, you can update your name, phone, location, or ask me to post or edit a job.'
            : getAssistantPhrase(lang, 'workerProfileNeededForAvail'),
        action: { type: 'none' },
      };
    }

    if (summaryParts.length > 0) {
      if (Object.keys(patch).length === 1 && patch.location) {
        const locParsed = parseLocationFromSpeech(patch.location);
        return {
          replyText: formatAssistantTemplate(lang, 'updatedLocation', { location: localizeLocation(patch.location, lang) }),
          action: {
            type: 'update_location_direct',
            location: patch.location,
            city: locParsed.city,
            state: locParsed.state,
            scope: locParsed.isAllIndia ? 'india' : locParsed.city ? 'local' : locParsed.state ? 'state' : undefined,
          },
        };
      }
      return {
        replyText: formatAssistantTemplate(lang, 'updatedFields', { fields: summaryParts.join(', ') }),
        action: { type: 'update_profile_fields', patch },
      };
    }
  }

  const changeNameMatch = text.match(/\b(?:change|update)\s+(?:my\s+)?name\s+(?:to|as)\s+(.+)/i);
  if (changeNameMatch || /\bchange my name\b/i.test(lower)) {
    if (!ctx.currentUser) {
      return {
        replyText: getAssistantPhrase(lang, 'activeProfileNeededForName'),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }
    const newName = changeNameMatch ? parseNameAnswer(changeNameMatch[1]) : '';
    if (!newName || newName.length < 2) {
      return {
        replyText: getAssistantPhrase(lang, 'askNewName'),
        action: { type: 'none' },
      };
    }
    return {
      replyText: formatAssistantTemplate(lang, 'confirmNamePrompt', { name: transliterateText(newName, lang) }),
      action: { type: 'propose_update_name', newName },
      nextConfirmation: { type: 'update_profile_name', newName },
    };
  }

  if (/\b(?:change|update|set)\s+(?:my\s+)?availability\b/i.test(lower)) {
    if (!ctx.currentUser || ctx.currentUser.role !== 'worker') {
      return {
        replyText: getAssistantPhrase(lang, 'workerProfileNeededForAvail'),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }
    const avail = parseAvailabilityChoice(lower) ?? 'available';
    return {
      replyText: formatAssistantTemplate(lang, 'confirmAvailabilityPrompt', {
        availability: localizeAvailability(avail, lang),
      }),
      action: { type: 'propose_update_availability', availability: avail },
      nextConfirmation: { type: 'update_availability', availability: avail },
    };
  }

  // 7. Job list navigation & follow-ups ("Next job", "Tell me about this job", "Apply for this job", "Edit my second job")
  if (/\b(next job|next one|show the next job)\b/i.test(lower) && ctx.activeJobs.length > 0) {
    const nextIdx = Math.min(ctx.focusedJobIndex + 1, ctx.activeJobs.length - 1);
    return { replyText: '', action: { type: 'focus_job', index: nextIdx } };
  }
  if (/\b(previous job|last job|earlier job)\b/i.test(lower) && ctx.activeJobs.length > 0) {
    const prevIdx = Math.max(ctx.focusedJobIndex - 1, 0);
    return { replyText: '', action: { type: 'focus_job', index: prevIdx } };
  }
  if (/\b(tell me (?:more )?about this job|job details|more details)\b/i.test(lower) && ctx.activeJobs.length > 0) {
    return { replyText: '', action: { type: 'read_job_details', index: ctx.focusedJobIndex } };
  }
  if (
    /\b(tell me the salary|what is the salary|payment|wage|how much)\b/i.test(lower) &&
    !/\b(do|earn|average|usually)\b/i.test(lower) &&
    ctx.activeJobs.length > 0
  ) {
    return { replyText: '', action: { type: 'read_job_salary', index: ctx.focusedJobIndex } };
  }
  if (/\b(apply for this job|apply now|accept this job|apply)\b/i.test(lower) && ctx.activeJobs.length > 0) {
    const job = ctx.activeJobs[ctx.focusedJobIndex];
    if (job) {
      return {
        replyText:
          lang === 'english'
            ? `Before I submit your application, confirm you want to apply for ${job.title} in ${job.location}.`
            : formatAssistantTemplate(lang, 'confirmBookingPrompt', { id: transliterateText(job.title, lang) }),
        action: { type: 'propose_apply_job', job },
        nextConfirmation: { type: 'apply_job', job },
      };
    }
  }

  // Edit / Cancel posted jobs
  if (/\b(show|view|open)\s+(?:my\s+)?posted jobs\b/i.test(lower)) {
    return { replyText: getAssistantPhrase(lang, 'openingHire'), action: { type: 'show_posted_jobs' } };
  }
  if (/\bedit\b.*\b(job|one)\b/i.test(lower)) {
    const ord = extractOrdinalIndex(lower) ?? 0;
    return { replyText: '', action: { type: 'edit_posted_job', index: ord } };
  }
  if (/\bcancel\b.*\bjob\b/i.test(lower)) {
    const ord = extractOrdinalIndex(lower) ?? ctx.focusedJobIndex;
    const job = ctx.activeJobs[ord];
    if (!job) {
      return { replyText: getAssistantPhrase(lang, 'openingHire'), action: { type: 'navigate', path: '/hire' } };
    }
    return {
      replyText:
        lang === 'english'
          ? `Are you sure you want to cancel "${job.title}"? Say confirm to cancel it.`
          : formatAssistantTemplate(lang, 'confirmBookingPrompt', { id: transliterateText(job.title, lang) }),
      action: { type: 'propose_cancel_job', job },
      nextConfirmation: { type: 'cancel_job', job },
    };
  }

  // Bookings & applications
  if (/\b(what happened to my application|my applications|show my applications|open my bookings|show my bookings|my bookings)\b/i.test(lower)) {
    return { replyText: '', action: { type: 'show_bookings' } };
  }
  if (/\bcancel\b.*\bbooking\b/i.test(lower)) {
    const activeBooking = ctx.userBookings.find((b) => b.status !== 'completion_confirmed');
    if (!activeBooking) {
      return { replyText: getAssistantPhrase(lang, 'noBookings'), action: { type: 'none' } };
    }
    if (activeBooking.status !== 'worker_selected') {
      return {
        replyText: getAssistantPhrase(lang, 'openingBookings'),
        action: { type: 'navigate', path: '/bookings' },
      };
    }
    return {
      replyText: formatAssistantTemplate(lang, 'confirmBookingPrompt', { id: activeBooking.id }),
      action: { type: 'propose_cancel_booking', booking: activeBooking },
      nextConfirmation: { type: 'cancel_booking', booking: activeBooking },
    };
  }

  // 8. Nearby / Pan-India / City / State Location & Job Search
  if (
    /\b(?:change|set|update)\s+(?:my\s+)?location\s+to\s+(.+)/i.test(lower) ||
    /\b(?:i live in|my location is|i am from)\s+(.+)/i.test(lower) ||
    /^(?:search|all)\s+(?:across\s+)?india$/i.test(lower)
  ) {
    const locParsed = parseLocationFromSpeech(text);
    if (locParsed.isAllIndia) {
      return {
        replyText: formatAssistantTemplate(lang, 'updatedLocation', { location: 'All India' }),
        action: { type: 'update_location_direct', location: 'All India', scope: 'india' },
      };
    }
    const targetLabel = locParsed.city ?? locParsed.state;
    if (targetLabel) {
      return {
        replyText: formatAssistantTemplate(lang, 'updatedLocation', {
          location: localizeLocation(targetLabel, lang),
        }),
        action: {
          type: 'update_location_direct',
          location: targetLabel,
          city: locParsed.city,
          state: locParsed.state,
          scope: locParsed.city ? 'local' : 'state',
        },
      };
    }
  }

  if (/\b(jobs? near me|work near me|find (?:available )?jobs? near me)\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    return {
      replyText: getAssistantPhrase(lang, 'openingFindWork'),
      action: { type: 'search_nearby_gps', profession: parsed.profession },
      updatedSearchContext: { profession: parsed.profession, nearbyOnly: true },
    };
  }
  if (/\b(only nearby|nearby only|near me)\b/i.test(lower) && ctx.searchContext.profession) {
    return {
      replyText: getAssistantPhrase(lang, 'openingFindWork'),
      action: { type: 'search_nearby_gps', profession: ctx.searchContext.profession },
      updatedSearchContext: { ...ctx.searchContext, nearbyOnly: true },
    };
  }
  if (
    /\b(show|find|search|i want to work|looking for)\b.*\b(jobs?|work|painter|electrician|plumber|carpenter|decorator|helper|india)\b/i.test(lower) ||
    /\b(jobs? in my city|across india)\b/i.test(lower)
  ) {
    const parsed = parseWorkerJobSearchSpeech(text);
    const locParsed = parseLocationFromSpeech(text);
    const useSavedCity = /\b(my city|my area|my location)\b/i.test(lower);
    return {
      replyText: '',
      action: {
        type: 'search_jobs',
        profession: parsed.profession,
        location: locParsed.city ?? locParsed.state ?? parsed.location,
        city: locParsed.city,
        state: locParsed.state,
        scope: locParsed.isAllIndia ? 'india' : locParsed.city ? 'local' : locParsed.state ? 'state' : undefined,
        nearbyOnly: false,
        useSavedCity,
      },
      updatedSearchContext: {
        profession: parsed.profession,
        location: locParsed.city ?? locParsed.state ?? parsed.location,
      },
    };
  }

  // 9. Customer intent to post a job or hire
  if (/\b(i want to post a job|post a job|i need to hire|need a painter|need an electrician|need a plumber|need a carpenter)\b/i.test(lower)) {
    const jobParsed = parseCustomerJobSpeech(text);
    if (jobParsed.category || jobParsed.location) {
      return {
        replyText: formatAssistantTemplate(lang, 'openingPage', {
          page: jobParsed.category ? localizeProfession(jobParsed.category, lang) : 'Post Job',
        }),
        action: { type: 'navigate', path: '/hire/post-job' },
      };
    }
    return { replyText: getAssistantPhrase(lang, 'openingHire'), action: { type: 'navigate', path: '/hire/post-job' } };
  }

  // 10. Direct navigation commands
  if (/^(?:go\s+back|back)$/i.test(lower)) {
    return { replyText: getAssistantPhrase(lang, 'cancelled'), action: { type: 'go_back' } };
  }
  if (/\b(open (?:my )?profile|go to (?:my )?profile|go to (?:my )?dashboard|my dashboard)\b/i.test(lower)) {
    return { replyText: getAssistantPhrase(lang, 'openingProfile'), action: { type: 'navigate', path: '/profile' } };
  }
  if (/\b(open|go to)\s+(?:home|landing)\b/i.test(lower)) {
    return { replyText: formatAssistantTemplate(lang, 'openingPage', { page: 'VoiceHire' }), action: { type: 'navigate', path: '/' } };
  }
  if (/\b(open|go to)\s+(?:language|settings)\b/i.test(lower)) {
    return { replyText: getAssistantPhrase(lang, 'openingLanguage'), action: { type: 'navigate', path: '/language' } };
  }
  if (/\b(i want to find a job|open find work|open jobs)\b/i.test(lower)) {
    return { replyText: getAssistantPhrase(lang, 'openingFindWork'), action: { type: 'navigate', path: '/find-work' } };
  }

  // 11. Multilingual NLU & Data-Grounded Q&A (All 13 Languages)
  const nlu = analyzeMultilingualQuery(text);
  const allWorkers = ctx.availableWorkers ?? [];
  const activeProf = nlu.profession ?? parseWorkerJobSearchSpeech(text).profession;

  // 11a. Page-aware context help ("What can I do on this page?", "Explain this page")
  if (nlu.concepts.has('EXPLAIN_PAGE') || (nlu.concepts.has('HELP') && !activeProf && !nlu.concepts.has('WORKERS') && !nlu.concepts.has('JOBS'))) {
    return {
      replyText: getPageHelpAnswer(ctx.route, lang),
      action: { type: 'none' },
    };
  }

  // 11b. Switch account / demo reset FAQ
  if (nlu.concepts.has('SWITCH_ACCOUNT')) {
    const entry = WEBSITE_KNOWLEDGE_BASE.find((e) => e.id === 'switch_account_demo');
    if (entry) {
      return {
        replyText: getLocalizedFaqAnswer(entry, lang),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }
  }

  // 11c. Match explanation Q&A ("Why was this worker/job matched?")
  if (nlu.concepts.has('WHY_MATCHED')) {
    const targetJob = ctx.activeJobs[ctx.focusedJobIndex] ?? ctx.activeJobs[0];
    if (targetJob && allWorkers.length > 0) {
      const matches = matchWorkersToJob(targetJob, allWorkers);
      const topMatch = matches[0];
      const matchedWorker = topMatch ? allWorkers.find((w) => w.id === topMatch.workerId) : undefined;
      if (topMatch && matchedWorker) {
        const localizedW = localizeWorker(matchedWorker, lang);
        const factorSummary = topMatch.reasons
          .slice(0, 3)
          .map((r) => `${r.label} ${r.score}%`)
          .join(', ');
        return {
          replyText: formatQaTemplate(lang, 'matchReasonResult', {
            name: localizedW.name,
            score: topMatch.score,
            factors: factorSummary,
          }),
          action: { type: 'none' },
        };
      }
    }
    const matchingFaq = WEBSITE_KNOWLEDGE_BASE.find((e) => e.id === 'how_matching');
    if (matchingFaq) {
      return { replyText: getLocalizedFaqAnswer(matchingFaq, lang), action: { type: 'none' } };
    }
  }

  // 11d. Booking & Application detailed Q&A ("Who applied?", "Agreed price / next step?")
  if (nlu.concepts.has('WHO_APPLIED')) {
    if (ctx.userBookings.length === 0) {
      return { replyText: getAssistantPhrase(lang, 'noBookings'), action: { type: 'none' } };
    }
    const names = ctx.userBookings
      .slice(0, 3)
      .map((b) => {
        const w = allWorkers.find((x) => x.id === b.workerId);
        return w ? transliterateText(w.name, lang) : b.workerId;
      })
      .join(', ');
    return {
      replyText: formatQaTemplate(lang, 'applicantsCountResult', {
        count: ctx.userBookings.length,
        names,
      }),
      action: { type: 'none' },
      nextProposal: { type: 'navigate', path: '/bookings', label: 'Bookings' },
    };
  }

  if (nlu.concepts.has('BOOKING_DETAILS')) {
    if (ctx.userBookings.length === 0) {
      const bookingFaq = WEBSITE_KNOWLEDGE_BASE.find((e) => e.id === 'how_booking');
      return {
        replyText: bookingFaq ? getLocalizedFaqAnswer(bookingFaq, lang) : getAssistantPhrase(lang, 'noBookings'),
        action: { type: 'none' },
      };
    }
    const latest = ctx.userBookings[0];
    const job = ctx.activeJobs.find((j) => j.id === latest.jobId);
    const title = job ? localizeJob(job, lang).title : latest.jobId;
    const price = latest.agreedPrice ?? job?.budget ?? 0;
    return {
      replyText: formatQaTemplate(lang, 'bookingDetailResult', {
        id: latest.id,
        title,
        status: localizeBookingStatus(latest.status, lang),
        price: formatRupeesForLang(price, lang),
      }),
      action: { type: 'none' },
      nextProposal: { type: 'navigate', path: '/bookings', label: 'Bookings' },
    };
  }

  // 11e. Language-filtered worker search ("Which workers speak Telugu?")
  if (nlu.spokenLanguageFilter) {
    const targetLang = nlu.spokenLanguageFilter;
    const matching = allWorkers.filter(
      (w) => w.languages.includes(targetLang) && (!activeProf || w.profession === activeProf)
    );
    if (matching.length > 0) {
      const names = matching.slice(0, 3).map((w) => transliterateText(w.name, lang)).join(', ');
      return {
        replyText: formatQaTemplate(lang, 'workersByLangResult', {
          langName: LANGUAGE_LABELS[targetLang],
          count: matching.length,
          names,
        }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
    return { replyText: getAssistantPhrase(lang, 'noWorkersFound'), action: { type: 'none' } };
  }

  // 11f. Skill-specific Q&A ("Who can do wall putty?")
  if (nlu.skillQuery) {
    const skillLower = nlu.skillQuery.toLowerCase();
    const matching = allWorkers.filter((w) =>
      w.skills.some((s) => s.toLowerCase().includes(skillLower) || skillLower.includes(s.toLowerCase()))
    );
    if (matching.length > 0) {
      const names = matching.slice(0, 3).map((w) => transliterateText(w.name, lang)).join(', ');
      return {
        replyText: formatQaTemplate(lang, 'workersBySkillResult', {
          skill: localizeSkill(nlu.skillQuery, lang),
          count: matching.length,
          names,
        }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
  }

  // 11g. Superlatives & counting ("Highest rated electrician?", "Cheapest plumber?", "Highest paying job?", "How many painters?")
  if (nlu.concepts.has('HIGHEST_RATED') && allWorkers.length > 0) {
    const pool = activeProf ? allWorkers.filter((w) => w.profession === activeProf) : allWorkers;
    const sorted = [...pool].sort((a, b) => b.rating - a.rating || b.yearsExperience - a.yearsExperience);
    if (sorted[0]) {
      const w = localizeWorker(sorted[0], lang);
      return {
        replyText: formatQaTemplate(lang, 'bestWorkerResult', {
          trade: localizeProfession(w.profession, lang),
          name: w.name,
          location: w.location,
          rating: w.rating.toFixed(1),
          wage: formatRupeesForLang(w.minimumWage, lang),
        }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
  }

  if (nlu.concepts.has('CHEAPEST') && allWorkers.length > 0) {
    const pool = activeProf ? allWorkers.filter((w) => w.profession === activeProf) : allWorkers;
    const sorted = [...pool].sort((a, b) => a.minimumWage - b.minimumWage);
    if (sorted[0]) {
      const w = localizeWorker(sorted[0], lang);
      return {
        replyText: formatQaTemplate(lang, 'cheapestWorkerResult', {
          trade: localizeProfession(w.profession, lang),
          name: w.name,
          location: w.location,
          wage: formatRupeesForLang(w.minimumWage, lang),
        }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
  }

  if (nlu.concepts.has('HIGHEST_PAY') && ctx.activeJobs.length > 0) {
    const pool = activeProf ? ctx.activeJobs.filter((j) => j.category === activeProf) : ctx.activeJobs;
    const sorted = [...pool].sort((a, b) => b.budget - a.budget);
    if (sorted[0]) {
      const j = localizeJob(sorted[0], lang);
      return {
        replyText: formatQaTemplate(lang, 'highestPayJobResult', {
          title: j.title,
          location: j.location,
          budget: formatRupeesForLang(j.budget, lang),
        }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
      };
    }
  }

  if (nlu.concepts.has('HOW_MANY')) {
    if (nlu.concepts.has('JOBS') && !nlu.concepts.has('WORKERS')) {
      const pool = activeProf ? ctx.activeJobs.filter((j) => j.category === activeProf) : ctx.activeJobs;
      if (pool.length === 0) {
        return { replyText: getAssistantPhrase(lang, 'noJobsFound'), action: { type: 'none' } };
      }
      const summary = pool.slice(0, 2).map((j) => localizeJob(j, lang).title).join(', ');
      return {
        replyText: formatAssistantTemplate(lang, 'jobsFound', { count: pool.length, summary }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
      };
    }
    const locFilter = parseLocationFromSpeech(text);
    const pool = allWorkers.filter((w) => {
      if (activeProf && w.profession !== activeProf) return false;
      if (nlu.concepts.has('AVAILABLE') && w.availability !== 'available') return false;
      if (locFilter.city && (w.city || '').toLowerCase() !== locFilter.city.toLowerCase() && !w.location.toLowerCase().includes(locFilter.city.toLowerCase())) return false;
      if (locFilter.state && (w.state || '').toLowerCase() !== locFilter.state.toLowerCase()) return false;
      return true;
    });
    if (pool.length === 0) {
      return { replyText: getAssistantPhrase(lang, 'noWorkersFound'), action: { type: 'none' } };
    }
    const names = pool.slice(0, 3).map((w) => transliterateText(w.name, lang)).join(', ');
    return {
      replyText: formatQaTemplate(lang, 'workerCountResult', {
        count: pool.length,
        trade: activeProf ? localizeProfession(activeProf, lang) : '',
        names,
      }),
      action: { type: 'none' },
      nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
    };
  }

  // 11h. Conversational greetings, worker/wage Q&A, and data-grounded reasoning
  if (/^(?:hi|hello|hey|namaste|good\s*(?:morning|afternoon|evening)|who are you)\b/i.test(lower)) {
    if (lang === 'english' && ctx.currentUser) {
      return {
        replyText: `Hi ${ctx.currentUser.name}! I am your VoiceHire assistant. You can ask me about open jobs, available workers, wages, or tell me where you want to go.`,
        action: { type: 'none' },
      };
    }
    return {
      replyText: getAssistantPhrase(lang, 'welcome'),
      action: { type: 'none' },
    };
  }
  if (/^(?:thanks|thank you|bye|goodbye|that's all)\b/i.test(lower)) {
    return {
      replyText: getAssistantPhrase(lang, 'welcome'),
      action: { type: 'none' },
    };
  }
  if (/\b(i'm new|new here|where do i start|what should i do)\b/i.test(lower)) {
    return {
      replyText: getAssistantPhrase(lang, 'welcome'),
      action: { type: 'none' },
    };
  }

  // Questions about wages/earnings in ANY of the 13 languages
  if (nlu.concepts.has('HOW_MUCH') || /\b(how much|earn|rate|wage|pay|cost)\b/i.test(lower)) {
    const matchedWorkers = activeProf ? allWorkers.filter((w) => w.profession === activeProf) : allWorkers;
    const matchedJobs = activeProf ? ctx.activeJobs.filter((j) => j.category === activeProf) : ctx.activeJobs;

    if (matchedWorkers.length > 0 || matchedJobs.length > 0) {
      if (lang !== 'english') {
        const avgDaily = matchedWorkers.length > 0
          ? Math.round(matchedWorkers.reduce((s, w) => s + w.minimumWage, 0) / matchedWorkers.length)
          : matchedJobs[0]?.budget ?? 800;
        return {
          replyText: formatQaTemplate(lang, 'wageSummaryResult', {
            trade: activeProf ? localizeProfession(activeProf, lang) : localizeProfession('household_helper', lang),
            avgWage: formatRupeesForLang(avgDaily, lang),
          }),
          action: { type: 'none' },
          nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
        };
      }
      const tradeLabel = activeProf ? PROFESSION_LABELS[activeProf].toLowerCase() : 'local';
      const parts: string[] = [];
      if (matchedWorkers.length > 0) {
        const avgDaily = Math.round(
          matchedWorkers.reduce((s, w) => s + w.minimumWage, 0) / matchedWorkers.length
        );
        parts.push(`${tradeLabel} workers charge around ${formatRupeesSpoken(avgDaily)} per day`);
      }
      if (matchedJobs.length > 0) {
        parts.push(`open ${tradeLabel} jobs currently offer around ${formatRupeesSpoken(matchedJobs[0].budget)}`);
      }
      return {
        replyText: `Based on our current listings, ${parts.join(', and ')}. Want me to open Find Work or Hire Workers?`,
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
      };
    }
  }

  // Questions about available workers in ANY of the 13 languages
  if (
    (nlu.concepts.has('WORKERS') && (nlu.concepts.has('AVAILABLE') || activeProf)) ||
    /\b(who is available|any .* available|available workers|find an? (?:electrician|plumber|painter|carpenter|decorator|helper))\b/i.test(lower)
  ) {
    const workers = allWorkers.filter(
      (w) => w.availability === 'available' && (!activeProf || w.profession === activeProf)
    );
    if (workers.length > 0) {
      const top = workers
        .slice(0, 2)
        .map((w) => `${transliterateText(w.name, lang)} (${localizeLocation(w.location, lang)}, ${formatRupeesForLang(w.minimumWage, lang)})`)
        .join(', ');
      return {
        replyText: formatAssistantTemplate(lang, 'workersFound', { count: workers.length, summary: top }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
  }

  // General job availability questions in ANY of the 13 languages
  if (nlu.concepts.has('JOBS') || /\b(what jobs|any jobs|available jobs|jobs in)\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    let jobs = ctx.activeJobs;
    if (activeProf) jobs = jobs.filter((j) => j.category === activeProf);
    if (parsed.location) {
      const l = parsed.location.toLowerCase();
      jobs = jobs.filter((j) => j.location.toLowerCase().includes(l) || l.includes(j.location.toLowerCase()));
    }
    if (jobs.length > 0) {
      const sample = jobs.slice(0, 2).map((j) => `${transliterateText(j.title, lang)} (${localizeLocation(j.location, lang)})`).join(', ');
      return {
        replyText: formatAssistantTemplate(lang, 'jobsFound', { count: jobs.length, summary: sample }),
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
      };
    }
    return {
      replyText: getAssistantPhrase(lang, 'noJobsFound'),
      action: { type: 'none' },
      nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
    };
  }

  // 12. Smart Clarification Fallback (never repeat generic welcome)
  const clarifyByLang: Partial<Record<Language, string>> = {
    english: "I didn't understand that clearly. You can ask about jobs, workers, your analytics, bookings, or say help.",
    telugu: 'నాకు స్పష్టంగా అర్థం కాలేదు. మీరు ఉద్యోగాలు, పనివారు, మీ ప్రొఫైల్ వివరాలు లేదా బుకింగ్‌ల గురించి అడగవచ్చు.',
    hindi: 'मुझे यह स्पष्ट रूप से समझ नहीं आया। आप काम, कामगारों, अपनी प्रोफ़ाइल या बुकिंग के बारे में पूछ सकते हैं।',
  };
  return {
    replyText: validateAssistantReply(
      clarifyByLang[lang] ?? getAssistantPhrase(lang, 'didNotHear'),
      { language: lang, previousAssistantReply: ctx.previousAssistantReply }
    ),
    action: { type: 'none' },
  };
}
