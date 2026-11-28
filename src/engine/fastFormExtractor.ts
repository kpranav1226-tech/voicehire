// ============================================================
// VoiceHire — Central Fast Tap-to-Talk Form Extraction Engine
// Extracts multiple fields from a single spoken utterance,
// applies active-question context, and detects form commands.
// Zero external API calls. Never fabricates missing values.
// ============================================================

import type { Availability, Profession } from '../types/index.ts';
import { PROFESSION_LABELS } from '../types/index.ts';
import {
  PROFESSION_KEYWORDS,
  parseCustomerJobSpeech,
  parseSpokenNumber,
  parseWorkerJobSearchSpeech,
  parseWorkerProfileSpeech,
} from './speechParser.ts';
import {
  parseAvailabilityChoice,
  parseConfirmIntent,
  parseExperienceYears,
  parseExpectedWage,
  parseNameAnswer,
  parsePhoneNumber,
} from './onboarding.ts';

export type FormCommand =
  | 'none'
  | 'go_back'
  | 'repeat'
  | 'skip'
  | 'cancel'
  | 'submit'
  | 'confirm'
  | 'edit_description';

export function detectFormCommand(raw: string): FormCommand {
  const lower = raw.trim().toLowerCase();
  if (!lower) return 'none';

  if (/\b(go back|previous|back)\b|వెనుకకు|वापस/i.test(lower)) return 'go_back';
  if (/\b(repeat|say again|repeat the question|what did you say)\b|మళ్ళీ|फिर से/i.test(lower)) return 'repeat';
  if (/\b(skip|skip this|next question)\b|దాటవేయ|छोड़ें/i.test(lower)) return 'skip';
  if (/\b(cancel|never mind|stop this)\b|రద్దు|रद्द/i.test(lower)) return 'cancel';
  if (/\b(edit my description|change description|edit description)\b/i.test(lower)) return 'edit_description';
  if (/\b(submit|publish|submit the form|publish job|post it)\b/i.test(lower)) return 'submit';
  if (parseConfirmIntent(lower) === 'confirm' && lower.split(/\s+/).length <= 4) return 'confirm';

  return 'none';
}

export interface JobFormFields {
  title: string;
  category: string;
  description: string;
  location: string;
  preferredDate: string;
  budget: string;
  materialsStatus: '' | 'yes' | 'no';
  requirements: string;
}

export type JobMissingField = 'category' | 'description' | 'location' | 'preferredDate' | 'budget';

export interface JobExtractionResult {
  command: FormCommand;
  updatedForm: JobFormFields;
  newlyFilled: (keyof JobFormFields)[];
  missingRequired: JobMissingField[];
  acknowledgement: string;
  nextQuestion: string | null;
}

const JOB_FIELD_QUESTIONS: Record<JobMissingField, string> = {
  category: 'What kind of worker do you need, like an electrician, plumber, or painter?',
  description: 'Briefly describe the work you need done.',
  location: 'Where is the work located?',
  preferredDate: 'When do you need the work done?',
  budget: 'What is your budget in rupees?',
};

/**
 * Extracts multiple job posting fields from a single spoken utterance,
 * respects activeField context (e.g. "Three thousand" when budget is asked),
 * and skips already-populated questions.
 */
export function extractJobFormUpdate(
  utterance: string,
  current: JobFormFields,
  activeField?: JobMissingField | null
): JobExtractionResult {
  const trimmed = utterance.trim();
  const command = detectFormCommand(trimmed);

  if (command !== 'none' && command !== 'submit' && command !== 'confirm') {
    return {
      command,
      updatedForm: current,
      newlyFilled: [],
      missingRequired: getMissingJobFields(current),
      acknowledgement: command === 'repeat' ? 'Sure, let me repeat that.' : 'Okay.',
      nextQuestion: null,
    };
  }

  const next: JobFormFields = { ...current };
  const newlyFilled: (keyof JobFormFields)[] = [];

  const parsed = parseCustomerJobSpeech(trimmed);

  // Explicit correction command: "Change the location to Tirupati"
  const changeLoc = trimmed.match(/\b(?:change|set|update)\s+(?:the\s+)?location\s+(?:to|as)\s+(.+)/i);
  if (changeLoc) {
    const loc = parseCustomerJobSpeech(`in ${changeLoc[1].trim()}`).location || changeLoc[1].trim();
    if (loc) {
      next.location = loc;
      newlyFilled.push('location');
    }
  }

  if (parsed.category) {
    next.category = parsed.category;
    if (!newlyFilled.includes('category')) newlyFilled.push('category');
  }
  if (parsed.location && !changeLoc) {
    next.location = parsed.location;
    if (!newlyFilled.includes('location')) newlyFilled.push('location');
  }
  if (parsed.preferredDate) {
    next.preferredDate = parsed.preferredDate;
    newlyFilled.push('preferredDate');
  }
  if (parsed.budget) {
    next.budget = parsed.budget;
    newlyFilled.push('budget');
  } else if (activeField === 'budget') {
    const bareNumber = parseSpokenNumber(trimmed);
    if (bareNumber && bareNumber > 0) {
      next.budget = String(bareNumber);
      newlyFilled.push('budget');
    }
  }

  if (activeField === 'location' && !next.location && trimmed.length >= 2) {
    next.location = trimmed.replace(/[.!?]+$/, '');
    newlyFilled.push('location');
  }

  if (parsed.materialsProvided !== null) {
    next.materialsStatus = parsed.materialsProvided ? 'yes' : 'no';
    newlyFilled.push('materialsStatus');
  }
  if (parsed.requirements && !next.requirements) {
    next.requirements = parsed.requirements;
    newlyFilled.push('requirements');
  }

  // Populate description & title cleanly when substantive work scope is spoken
  const isPureShortAnswer =
    activeField === 'budget' ||
    activeField === 'location' ||
    activeField === 'preferredDate' ||
    Boolean(changeLoc);

  if (!isPureShortAnswer && trimmed.length >= 6 && command === 'none') {
    if (!next.description) {
      next.description = trimmed;
      newlyFilled.push('description');
    }
    if (!next.title) {
      next.title = parsed.title || (next.category ? `${PROFESSION_LABELS[next.category as Profession]} Needed` : trimmed.slice(0, 50));
      newlyFilled.push('title');
    }
  } else if (next.category && !next.title) {
    next.title = `${PROFESSION_LABELS[next.category as Profession]} Needed${next.location ? ` in ${next.location}` : ''}`;
  }

  const missingRequired = getMissingJobFields(next);
  const nextField = missingRequired[0] ?? null;

  let acknowledgement = 'Okay, got it.';
  if (newlyFilled.length === 0 && command === 'none') {
    acknowledgement = "I didn't quite catch that. Could you say it again?";
  } else if (newlyFilled.length > 1) {
    acknowledgement = 'Got it, I filled those details in.';
  } else if (newlyFilled.length === 1) {
    acknowledgement = 'I have filled that in.';
  }

  return {
    command,
    updatedForm: next,
    newlyFilled,
    missingRequired,
    acknowledgement,
    nextQuestion: nextField ? JOB_FIELD_QUESTIONS[nextField] : null,
  };
}

export function getMissingJobFields(form: JobFormFields): JobMissingField[] {
  const missing: JobMissingField[] = [];
  if (!form.category) missing.push('category');
  if (!form.description.trim()) missing.push('description');
  if (!form.location.trim()) missing.push('location');
  if (!form.preferredDate) missing.push('preferredDate');
  if (!form.budget || Number(form.budget) <= 0) missing.push('budget');
  return missing;
}

export interface WorkerDraftFields {
  name: string;
  phone: string;
  profession: Profession | '';
  skills: string[];
  locality: string;
  experience: string;
  wage: string;
  availability: Availability;
}

export type WorkerFieldKey = 'name' | 'phone' | 'trade' | 'locality' | 'experience' | 'wage' | 'availability';

/**
 * Extracts multiple worker profile fields from one natural sentence
 * (e.g. "I am Ramesh, a painter and electrician in Chittoor").
 */
export function extractWorkerFieldsFromUtterance(
  utterance: string,
  current: WorkerDraftFields,
  activeField?: WorkerFieldKey
): {
  command: FormCommand;
  updated: WorkerDraftFields;
  newlyFilled: WorkerFieldKey[];
  nextMissingField: WorkerFieldKey | null;
} {
  const trimmed = utterance.trim();
  const command = detectFormCommand(trimmed);
  const updated: WorkerDraftFields = { ...current, skills: [...current.skills] };
  const newlyFilled: WorkerFieldKey[] = [];

  if (command !== 'none') {
    return {
      command,
      updated,
      newlyFilled,
      nextMissingField: getNextMissingWorkerField(updated),
    };
  }

  const parsed = parseWorkerProfileSpeech(trimmed);
  const lower = trimmed.toLowerCase();

  // Detect multiple professions mentioned ("painter and electrician")
  const mentionedProfessions: Profession[] = [];
  for (const [prof, kws] of Object.entries(PROFESSION_KEYWORDS) as [Profession, string[]][]) {
    if (kws.some((kw) => new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'i').test(lower))) {
      mentionedProfessions.push(prof);
    }
  }

  if (mentionedProfessions.length > 0) {
    if (!updated.profession) {
      updated.profession = mentionedProfessions[0];
    }
    for (const p of mentionedProfessions) {
      const label = PROFESSION_LABELS[p];
      if (!updated.skills.includes(label)) {
        updated.skills.push(label);
      }
    }
    newlyFilled.push('trade');
  } else if (parsed.profession) {
    updated.profession = parsed.profession;
    newlyFilled.push('trade');
  }

  if (parsed.skills.length > 0) {
    for (const s of parsed.skills) {
      if (!updated.skills.includes(s)) updated.skills.push(s);
    }
    if (!newlyFilled.includes('trade')) newlyFilled.push('trade');
  }

  if (parsed.name && !updated.name) {
    updated.name = parsed.name;
    newlyFilled.push('name');
  } else if (activeField === 'name') {
    const cleanName = parseNameAnswer(trimmed);
    if (cleanName.length >= 2) {
      updated.name = cleanName;
      newlyFilled.push('name');
    }
  }

  const phoneDigits = parsePhoneNumber(trimmed);
  if (phoneDigits.length >= 10) {
    updated.phone = phoneDigits.slice(-10);
    newlyFilled.push('phone');
  }

  if (parsed.location) {
    updated.locality = parsed.location;
    newlyFilled.push('locality');
  } else if (activeField === 'locality' && trimmed.length >= 2) {
    updated.locality = trimmed.replace(/[.!?]+$/, '');
    newlyFilled.push('locality');
  }

  if (parsed.yearsExperience !== undefined) {
    updated.experience = String(parsed.yearsExperience);
    newlyFilled.push('experience');
  } else if (activeField === 'experience') {
    const yrs = parseExperienceYears(trimmed);
    if (yrs !== undefined) {
      updated.experience = String(yrs);
      newlyFilled.push('experience');
    }
  }

  if (parsed.minimumWage !== undefined) {
    updated.wage = String(parsed.minimumWage);
    newlyFilled.push('wage');
  } else if (activeField === 'wage') {
    const w = parseExpectedWage(trimmed);
    if (w !== undefined) {
      updated.wage = String(w);
      newlyFilled.push('wage');
    }
  }

  const avail = parseAvailabilityChoice(trimmed);
  if (avail && (activeField === 'availability' || /\b(available|busy|unavailable)\b/i.test(lower))) {
    updated.availability = avail;
    newlyFilled.push('availability');
  }

  return {
    command: 'none',
    updated,
    newlyFilled,
    nextMissingField: getNextMissingWorkerField(updated),
  };
}

export function getNextMissingWorkerField(draft: WorkerDraftFields): WorkerFieldKey | null {
  if (!draft.name.trim()) return 'name';
  if (!draft.phone.trim() || draft.phone.length < 10) return 'phone';
  if (!draft.profession) return 'trade';
  if (!draft.locality.trim()) return 'locality';
  if (draft.experience === '') return 'experience';
  return null;
}

/**
 * Context-aware quick extraction for worker job search.
 */
export function extractFastJobSearchUpdate(
  utterance: string,
  current: {
    profession: Profession | '';
    skillsText: string;
    location: string;
    availabilityHint: '' | 'available_now' | 'available_tomorrow' | 'weekend';
    minimumWage: string;
  }
) {
  const trimmed = utterance.trim();
  const parsed = parseWorkerJobSearchSpeech(trimmed);
  const isCorrection = /\b(no|instead|change|only|actually)\b/i.test(trimmed);

  return {
    profession: parsed.profession || (isCorrection ? current.profession : ''),
    skillsText: parsed.skills.length > 0 ? parsed.skills.join(', ') : (isCorrection ? current.skillsText : ''),
    location: parsed.location || (isCorrection ? current.location : ''),
    availabilityHint: parsed.availabilityHint || (isCorrection ? current.availabilityHint : ''),
    minimumWage: parsed.minimumWage || (isCorrection ? current.minimumWage : ''),
    uncertain: parsed.uncertain,
  };
}
