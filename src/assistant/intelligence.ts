// ============================================================
// VoiceHire — Modular Context-Aware AI Intelligence Layer
// Uses local capability registry & NLU rules by default (zero
// API keys), while allowing an external AI provider later.
// ============================================================

import type { Availability, Booking, Job, Language, Profession, Worker } from '../types/index.ts';
import { BOOKING_STATUS_LABELS, PROFESSION_LABELS } from '../types/index.ts';
import { WEBSITE_KNOWLEDGE_BASE } from './capabilities.ts';
import { parseLanguageCommand } from '../engine/languageCommands.ts';
import { parseCustomerJobSpeech, parseWorkerJobSearchSpeech, parseWorkerProfileSpeech, parseSpokenNumber } from '../engine/speechParser.ts';
import { parseAvailabilityChoice, parseConfirmIntent, parseNameAnswer } from '../engine/onboarding.ts';
import { formatRupeesSpoken } from '../engine/conversationalFormatter.ts';
import type { CurrentUser } from '../store/index.ts';
import type { ActiveWorkflow } from './workflows.ts';
import { normalizeUtterance } from './textNormalizer.ts';
import { resolveExtendedProfession } from './intentEngine.ts';

export type PendingProposal =
  | { type: 'navigate'; path: string; label: string };

export type PendingConfirmation =
  | { type: 'apply_job'; job: Job }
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
  | { type: 'search_jobs'; profession?: Profession | ''; location?: string; nearbyOnly?: boolean }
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
  | { type: 'update_location_direct'; location: string }
  | { type: 'update_profile_fields'; patch: ProfilePatch }
  | { type: 'read_profile' }
  | { type: 'propose_update_name'; newName: string }
  | { type: 'propose_update_availability'; availability: Availability }
  | { type: 'start_worker_registration'; utterance: string }
  | { type: 'start_customer_registration'; utterance: string }
  | { type: 'start_job_posting'; utterance: string }
  | { type: 'advance_workflow'; utterance: string }
  | { type: 'search_workers'; profession?: Profession | ''; location?: string; availableOnly?: boolean; limit?: number }
  | { type: 'focus_worker'; index: number }
  | { type: 'read_worker_details'; index: number }
  | { type: 'propose_confirm_booking'; booking: Booking }
  | { type: 'show_completed_jobs' }
  | { type: 'forward_to_form'; utterance: string };

export interface AssistantPlan {
  replyText: string;
  action: AssistantAction;
  nextProposal?: PendingProposal | null;
  nextConfirmation?: PendingConfirmation | null;
  updatedSearchContext?: AssistantSearchContext;
}

function extractOrdinalIndex(lower: string): number | null {
  if (/\b(first|1st|one)\b/.test(lower)) return 0;
  if (/\b(second|2nd|two)\b/.test(lower)) return 1;
  if (/\b(third|3rd|three)\b/.test(lower)) return 2;
  if (/\b(fourth|4th|four)\b/.test(lower)) return 3;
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
  const norm = normalizeUtterance(rawUtterance);
  const text = norm.normalized;
  if (!text) {
    return { replyText: "I didn't hear anything. Tap the mic and try again.", action: { type: 'none' } };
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
      replyText: 'Okay, cancelled.',
      action: { type: 'cancel_pending' },
      nextProposal: null,
      nextConfirmation: null,
    };
  }

  // 1a. Language switching preserves active workflow
  if (
    /\b(change|switch|speak|use)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b|మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ|बोला|બોલો|ਬੋਲੋ|اردو/i.test(
      text
    )
  ) {
    const langRes = parseLanguageCommand(text);
    if (langRes.status === 'matched') {
      return {
        replyText: `Switching to ${langRes.language}.`,
        action: { type: 'switch_language', language: langRes.language },
      };
    }
    if (langRes.status === 'ambiguous') {
      return {
        replyText: 'I heard more than one language. Which language would you like?',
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
        replyText: 'Okay, I did not make that change.',
        action: { type: 'cancel_pending' },
        nextConfirmation: null,
      };
    }
  }
  if (ctx.pendingProposal && confirmIntent === 'confirm') {
    return {
      replyText: `Opening ${ctx.pendingProposal.label}.`,
      action: { type: 'accept_proposal' },
      nextProposal: null,
    };
  }

  // 3. Language switching anywhere
  if (
    /\b(change|switch|speak|use)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b|మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ|बोला|બોલો|ਬੋਲੋ|اردو/i.test(
      text
    )
  ) {
    const langRes = parseLanguageCommand(text);
    if (langRes.status === 'matched') {
      return {
        replyText: `Switching to ${langRes.language}.`,
        action: { type: 'switch_language', language: langRes.language },
      };
    }
    if (langRes.status === 'ambiguous') {
      return {
        replyText: 'I heard more than one language. Which language would you like?',
        action: { type: 'none' },
      };
    }
  }

  // 4. Website knowledge & FAQ questions
  for (const entry of WEBSITE_KNOWLEDGE_BASE) {
    if (entry.patterns.some((rx) => rx.test(lower))) {
      return {
        replyText: entry.answer,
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
  if (
    /\b(?:find|show|search)\s+(?:(?:\d+|one|two|three|four|five)\s+)?(?:electricians?|plumbers?|painters?|carpenters?|decorators?|helpers?|workers?|masons?|drivers?|cleaners?|mechanics?|cooks?)\b/i.test(
      lower
    ) &&
    !/\bjobs?\b/i.test(lower)
  ) {
    const parsedW = parseWorkerJobSearchSpeech(text);
    const ext = resolveExtendedProfession(lower);
    const numMatch = lower.match(/\b(\d+|one|two|three|four|five)\b/);
    const wordToNum: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    const limit = numMatch ? (wordToNum[numMatch[1]] ?? Number(numMatch[1])) : undefined;
    return {
      replyText: '',
      action: {
        type: 'search_workers',
        profession: parsedW.profession || ext.profession || '',
        location: parsedW.location,
        availableOnly: /\bavailable|today|tomorrow|now\b/i.test(lower),
        limit,
      },
    };
  }

  if (/\b(?:show|view)\s+(?:my\s+)?completed\s+(?:jobs?|bookings?|work)\b/i.test(lower)) {
    return { replyText: '', action: { type: 'show_completed_jobs' } };
  }

  if (/\b(?:confirm|accept)\s+(?:my\s+|the\s+)?booking\b/i.test(lower) && ctx.userBookings.length > 0) {
    const targetBooking =
      ctx.userBookings.find((b) => b.status === 'worker_selected' || b.status === 'scope_confirmed') ??
      ctx.userBookings[0];
    return {
      replyText: `Should I confirm booking ${targetBooking.id}? Say confirm to proceed.`,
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
        replyText: 'You are not signed in yet. Want me to open Profile so you can sign in as a worker or job provider?',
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
        replyText: 'Please sign in or create a worker or job provider profile first. Want me to open Profile?',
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
        summaryParts.push(`location to ${parsedLoc}`);
      }
    }

    if (phoneMatch) {
      const digits = phoneMatch[1].replace(/\D/g, '').slice(-10);
      if (digits.length < 10) {
        return {
          replyText: 'Please say a full 10-digit phone number, like "Change my phone to 9876543210."',
          action: { type: 'none' },
        };
      }
      patch.phone = digits;
      summaryParts.push(`phone to ${digits}`);
    }

    if (ctx.currentUser.role === 'worker') {
      if (wageMatch) {
        const wage = Number(wageMatch[1]);
        if (wage >= 100 && wage <= 25000) {
          patch.dailyWage = wage;
          summaryParts.push(`daily wage to ${formatRupeesSpoken(wage)}`);
        }
      }
      if (expMatch) {
        const yrs = Number(expMatch[1] || expMatch[2]);
        if (yrs >= 0 && yrs <= 60) {
          patch.experienceYears = yrs;
          summaryParts.push(`experience to ${yrs} years`);
        }
      }
      if (tradeMatch) {
        const parsedTrade = parseWorkerProfileSpeech(text).profession;
        if (parsedTrade) {
          patch.profession = parsedTrade;
          summaryParts.push(`trade to ${PROFESSION_LABELS[parsedTrade]}`);
        }
      }
      if (skillsMatch) {
        const parsedSkills = skillsMatch[1]
          .split(/,|and/i)
          .map((s) => s.trim().replace(/[.!?]+$/, ''))
          .filter((s) => s.length >= 2);
        if (parsedSkills.length > 0) {
          patch.skills = parsedSkills;
          summaryParts.push(`skills to ${parsedSkills.join(', ')}`);
        }
      }
      if (bioMatch) {
        const bioText = bioMatch[1].trim();
        if (bioText) {
          patch.bio = bioText;
          summaryParts.push('bio');
        }
      }
      if (availDirect) {
        const avail = parseAvailabilityChoice(lower) ?? 'available';
        patch.availability = avail;
        summaryParts.push(`availability to ${avail}`);
      }
    } else if (wageMatch || expMatch || tradeMatch || skillsMatch || availDirect) {
      return {
        replyText:
          'Daily wage, trade, experience, and availability belong to worker profiles. As a job provider, you can update your name, phone, location, or ask me to post or edit a job.',
        action: { type: 'none' },
      };
    }

    if (summaryParts.length > 0) {
      if (Object.keys(patch).length === 1 && patch.location) {
        return {
          replyText: `Got it. I updated your profile location to ${patch.location}.`,
          action: { type: 'update_location_direct', location: patch.location },
        };
      }
      return {
        replyText: `Done. I updated your ${summaryParts.join(' and ')}.`,
        action: { type: 'update_profile_fields', patch },
      };
    }
  }

  const changeNameMatch = text.match(/\b(?:change|update)\s+(?:my\s+)?name\s+(?:to|as)\s+(.+)/i);
  if (changeNameMatch || /\bchange my name\b/i.test(lower)) {
    if (!ctx.currentUser) {
      return {
        replyText: 'You need an active profile to change your name. Want me to open Profile?',
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }
    const newName = changeNameMatch ? parseNameAnswer(changeNameMatch[1]) : '';
    if (!newName || newName.length < 2) {
      return {
        replyText: 'Sure — tell me the new name you want to use, like "Change my name to Pranav."',
        action: { type: 'none' },
      };
    }
    return {
      replyText: `Should I update your profile name to ${newName}? Say confirm to save it.`,
      action: { type: 'propose_update_name', newName },
      nextConfirmation: { type: 'update_profile_name', newName },
    };
  }

  if (/\b(?:change|update|set)\s+(?:my\s+)?availability\b/i.test(lower)) {
    if (!ctx.currentUser || ctx.currentUser.role !== 'worker') {
      return {
        replyText: 'Availability is for worker profiles. Want me to open Profile so you can sign in as a worker?',
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/profile', label: 'Profile' },
      };
    }
    const avail = parseAvailabilityChoice(lower) ?? 'available';
    return {
      replyText: `Should I set your work availability to ${avail}? Say confirm to save.`,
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
        replyText: `Before I submit your application, confirm you want to apply for ${job.title} in ${job.location}.`,
        action: { type: 'propose_apply_job', job },
        nextConfirmation: { type: 'apply_job', job },
      };
    }
  }

  // Edit / Cancel posted jobs
  if (/\b(show|view|open)\s+(?:my\s+)?posted jobs\b/i.test(lower)) {
    return { replyText: 'Showing posted jobs in Hire Workers.', action: { type: 'show_posted_jobs' } };
  }
  if (/\bedit\b.*\b(job|one)\b/i.test(lower)) {
    const ord = extractOrdinalIndex(lower) ?? 0;
    return { replyText: '', action: { type: 'edit_posted_job', index: ord } };
  }
  if (/\bcancel\b.*\bjob\b/i.test(lower)) {
    const ord = extractOrdinalIndex(lower) ?? ctx.focusedJobIndex;
    const job = ctx.activeJobs[ord];
    if (!job) {
      return { replyText: 'Open Hire Workers to pick which posted job you want to cancel.', action: { type: 'navigate', path: '/hire' } };
    }
    return {
      replyText: `Are you sure you want to cancel "${job.title}"? Say confirm to cancel it.`,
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
      return { replyText: "You don't have an active booking to cancel right now.", action: { type: 'none' } };
    }
    if (activeBooking.status !== 'worker_selected') {
      return {
        replyText: `Your current booking is in "${BOOKING_STATUS_LABELS[activeBooking.status]}" stage. Let me open Bookings so you can manage it.`,
        action: { type: 'navigate', path: '/bookings' },
      };
    }
    return {
      replyText: 'Should I decline and reopen that booking? Say confirm to continue.',
      action: { type: 'propose_cancel_booking', booking: activeBooking },
      nextConfirmation: { type: 'cancel_booking', booking: activeBooking },
    };
  }

  // 8. Nearby / Job search & multi-turn search refinement
  if (/\b(jobs? near me|work near me|find (?:available )?jobs? near me)\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    return {
      replyText: 'Let me check your location and find nearby open jobs.',
      action: { type: 'search_nearby_gps', profession: parsed.profession },
      updatedSearchContext: { profession: parsed.profession, nearbyOnly: true },
    };
  }
  if (/\b(only nearby|nearby only|near me)\b/i.test(lower) && ctx.searchContext.profession) {
    return {
      replyText: `Refining your ${PROFESSION_LABELS[ctx.searchContext.profession]} search to nearby jobs.`,
      action: { type: 'search_nearby_gps', profession: ctx.searchContext.profession },
      updatedSearchContext: { ...ctx.searchContext, nearbyOnly: true },
    };
  }
  if (/\b(show|find|i want to work|looking for)\b.*\b(jobs?|work|painter|electrician|plumber|carpenter|decorator|helper)\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    return {
      replyText: '',
      action: {
        type: 'search_jobs',
        profession: parsed.profession,
        location: parsed.location,
        nearbyOnly: false,
      },
      updatedSearchContext: { profession: parsed.profession, location: parsed.location },
    };
  }

  // 9. Customer intent to post a job or hire
  if (/\b(i want to post a job|post a job|i need to hire|need a painter|need an electrician|need a plumber|need a carpenter)\b/i.test(lower)) {
    const jobParsed = parseCustomerJobSpeech(text);
    if (jobParsed.category || jobParsed.location) {
      return {
        replyText: `Opening Post Job for ${jobParsed.category ? PROFESSION_LABELS[jobParsed.category] : 'your request'}.`,
        action: { type: 'navigate', path: '/hire/post-job' },
      };
    }
    return { replyText: 'Opening Post Job for you.', action: { type: 'navigate', path: '/hire/post-job' } };
  }

  // 10. Direct navigation commands
  if (/^(?:go\s+back|back)$/i.test(lower)) {
    return { replyText: 'Going back.', action: { type: 'go_back' } };
  }
  if (/\b(open (?:my )?profile|go to (?:my )?profile|go to (?:my )?dashboard|my dashboard)\b/i.test(lower)) {
    return { replyText: 'Opening your profile and dashboard.', action: { type: 'navigate', path: '/profile' } };
  }
  if (/\b(open|go to)\s+(?:home|landing)\b/i.test(lower)) {
    return { replyText: 'Going to Home.', action: { type: 'navigate', path: '/' } };
  }
  if (/\b(open|go to)\s+(?:language|settings)\b/i.test(lower)) {
    return { replyText: 'Opening Language Settings.', action: { type: 'navigate', path: '/language' } };
  }
  if (/\b(i want to find a job|open find work|open jobs)\b/i.test(lower)) {
    return { replyText: 'Opening Find Work.', action: { type: 'navigate', path: '/find-work' } };
  }

  // 11. Conversational greetings, worker/wage Q&A, and data-grounded reasoning
  if (/^(?:hi|hello|hey|namaste|good\s*(?:morning|afternoon|evening)|who are you)\b/i.test(lower)) {
    const userNote = ctx.currentUser ? ` ${ctx.currentUser.name}` : '';
    return {
      replyText: `Hi${userNote}! I am your VoiceHire assistant. You can ask me about open jobs, available workers, wages, or tell me where you want to go.`,
      action: { type: 'none' },
    };
  }
  if (/^(?:thanks|thank you|bye|goodbye|that's all)\b/i.test(lower)) {
    return {
      replyText: "You're welcome! Tap the microphone anytime you need help.",
      action: { type: 'none' },
    };
  }
  if (/\b(i'm new|new here|where do i start|what should i do)\b/i.test(lower)) {
    return {
      replyText: ctx.currentUser
        ? `You're signed in as ${ctx.currentUser.name}. You can say "Show me jobs", "Post a job", or "Open my bookings".`
        : 'Welcome! Start by choosing your role in Profile, or tell me whether you are looking for work or hiring a worker.',
      action: { type: 'none' },
    };
  }

  // Questions about wages/earnings for a trade from real directory/jobs
  if (/\b(how much|earn|rate|wage|pay|cost)\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    const workers = ctx.availableWorkers ?? [];
    const matchedWorkers = parsed.profession
      ? workers.filter((w) => w.profession === parsed.profession)
      : workers;
    const matchedJobs = parsed.profession
      ? ctx.activeJobs.filter((j) => j.category === parsed.profession)
      : ctx.activeJobs;

    if (matchedWorkers.length > 0 || matchedJobs.length > 0) {
      const tradeLabel = parsed.profession ? PROFESSION_LABELS[parsed.profession].toLowerCase() : 'local';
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

  // Questions about available workers ("Who is available?", "Any electricians available?")
  if (/\b(who is available|any .* available|available workers|find an? (?:electrician|plumber|painter|carpenter|decorator|helper))\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    const workers = (ctx.availableWorkers ?? []).filter(
      (w) => w.availability === 'available' && (!parsed.profession || w.profession === parsed.profession)
    );
    if (workers.length > 0) {
      const top = workers
        .slice(0, 2)
        .map((w) => `${w.name} in ${w.location} at ${formatRupeesSpoken(w.minimumWage)} per day`)
        .join(', and ');
      return {
        replyText: `I found ${workers.length} available worker${workers.length > 1 ? 's' : ''}, including ${top}. Want me to open Hire Workers?`,
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/hire', label: 'Hire Workers' },
      };
    }
  }

  // General job availability questions ("Are there any jobs in Chittoor?", "What jobs are available?")
  if (/\b(what jobs|any jobs|available jobs|jobs in)\b/i.test(lower)) {
    const parsed = parseWorkerJobSearchSpeech(text);
    let jobs = ctx.activeJobs;
    if (parsed.profession) jobs = jobs.filter((j) => j.category === parsed.profession);
    if (parsed.location) {
      const l = parsed.location.toLowerCase();
      jobs = jobs.filter((j) => j.location.toLowerCase().includes(l) || l.includes(j.location.toLowerCase()));
    }
    if (jobs.length > 0) {
      const sample = jobs.slice(0, 2).map((j) => `${j.title} in ${j.location}`).join(' and ');
      return {
        replyText: `Yes, there ${jobs.length === 1 ? 'is 1 open job' : `are ${jobs.length} open jobs`}: ${sample}. Should I open Find Work to show them?`,
        action: { type: 'none' },
        nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
      };
    }
    return {
      replyText: 'I could not find open jobs matching that right now. Want to see all open jobs in Find Work?',
      action: { type: 'none' },
      nextProposal: { type: 'navigate', path: '/find-work', label: 'Find Work' },
    };
  }

  // 12. Smart Fallback
  return {
    replyText:
      `I heard "${text}". I can help you find jobs, check available workers or pay rates, post a job, update your profile, or open any page. What would you like to do?`,
    action: { type: 'none' },
  };
}
