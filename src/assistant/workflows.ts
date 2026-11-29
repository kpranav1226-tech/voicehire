// ============================================================
// VoiceHire — Conversational Marketplace Workflows
// Handles multi-turn & single-turn voice extraction, preview,
// verbal edits, validation, and confirmation for:
//   1. Worker Registration
//   2. Customer (Job Provider) Registration
//   3. Customer Job Posting
// Reuses fastFormExtractor & onboarding parsers (zero APIs).
// ============================================================

import type { Language, Profession } from '../types/index.ts';
import {
  detectFormCommand,
  extractJobFormUpdate,
  extractWorkerFieldsFromUtterance,
  getNextMissingWorkerField,
  type JobFormFields,
  type JobMissingField,
  type WorkerDraftFields,
  type WorkerFieldKey,
} from '../engine/fastFormExtractor.ts';
import {
  parseConfirmIntent,
  parseNameAnswer,
  parsePhoneNumber,
} from '../engine/onboarding.ts';
import { parseWorkerProfileSpeech } from '../engine/speechParser.ts';
import {
  formatAssistantTemplate,
  formatDateForLang,
  formatRupeesForLang,
  getAssistantPhrase,
  type AssistantPhraseKey,
} from './i18nReplies.ts';
import {
  localizeAvailability,
  localizeLocation,
  localizeProfession,
  localizeSkill,
  localizeText,
  transliterateText,
} from '../engine/contentLocalizer.ts';

export interface CustomerDraftFields {
  name: string;
  phone: string;
  location: string;
}

export type CustomerMissingField = 'name' | 'phone' | 'location';

export type ActiveWorkflow =
  | {
      type: 'worker_registration';
      language: Language;
      draft: WorkerDraftFields;
      activeField: WorkerFieldKey | null;
      awaitingConfirm: boolean;
      history: WorkerDraftFields[];
    }
  | {
      type: 'customer_registration';
      language: Language;
      draft: CustomerDraftFields;
      activeField: CustomerMissingField | null;
      awaitingConfirm: boolean;
    }
  | {
      type: 'job_posting';
      language: Language;
      draft: JobFormFields;
      activeField: JobMissingField | null;
      awaitingConfirm: boolean;
      history: JobFormFields[];
    };

export interface WorkflowStepResult {
  workflow: ActiveWorkflow | null;
  replyText: string;
  completedAction?:
    | { type: 'submit_worker_profile'; draft: WorkerDraftFields }
    | { type: 'submit_customer_profile'; draft: CustomerDraftFields }
    | { type: 'submit_job_post'; draft: JobFormFields };
}

const WORKER_FIELD_PHRASE: Record<WorkerFieldKey, AssistantPhraseKey> = {
  name: 'askName',
  phone: 'askPhone',
  trade: 'askTrade',
  locality: 'askArea',
  experience: 'askExperience',
  wage: 'askWage',
  availability: 'askAvailability',
};

const CUSTOMER_FIELD_PHRASE: Record<CustomerMissingField, AssistantPhraseKey> = {
  name: 'askName',
  phone: 'askPhone',
  location: 'askCustomerLocation',
};

const JOB_FIELD_PHRASE: Record<JobMissingField, AssistantPhraseKey> = {
  category: 'askJobCategory',
  description: 'askJobDesc',
  location: 'askJobLocation',
  preferredDate: 'askJobDate',
  budget: 'askJobBudget',
};

function getWorkerQuestion(field: WorkerFieldKey, lang: Language): string {
  return getAssistantPhrase(lang, WORKER_FIELD_PHRASE[field]);
}

function getCustomerQuestion(field: CustomerMissingField, lang: Language): string {
  return getAssistantPhrase(lang, CUSTOMER_FIELD_PHRASE[field]);
}

function getJobQuestion(field: JobMissingField, lang: Language): string {
  return getAssistantPhrase(lang, JOB_FIELD_PHRASE[field]);
}

export function createEmptyWorkerWorkflow(language: Language): ActiveWorkflow {
  return {
    type: 'worker_registration',
    language,
    draft: {
      name: '',
      phone: '',
      profession: '',
      skills: [],
      locality: '',
      experience: '',
      wage: '800',
      availability: 'available',
    },
    activeField: 'name',
    awaitingConfirm: false,
    history: [],
  };
}

export function createEmptyCustomerWorkflow(language: Language = 'english'): ActiveWorkflow {
  return {
    type: 'customer_registration',
    language,
    draft: { name: '', phone: '', location: '' },
    activeField: 'name',
    awaitingConfirm: false,
  };
}

export function createEmptyJobWorkflow(language: Language = 'english'): ActiveWorkflow {
  return {
    type: 'job_posting',
    language,
    draft: {
      title: '',
      category: '',
      description: '',
      location: '',
      preferredDate: '',
      budget: '',
      materialsStatus: '',
      requirements: '',
    },
    activeField: 'category',
    awaitingConfirm: false,
    history: [],
  };
}

export function summarizeWorkerDraft(draft: WorkerDraftFields, lang: Language = 'english'): string {
  const trade = draft.profession
    ? localizeProfession(draft.profession as Profession, lang)
    : localizeProfession('household_helper', lang);
  const localizedSkills = draft.skills.map((s) => localizeSkill(s, lang));
  const skillsText = localizedSkills.length > 0 ? ` (${localizedSkills.join(', ')})` : '';
  const wageText = draft.wage ? formatRupeesForLang(Number(draft.wage), lang) : formatRupeesForLang(800, lang);
  return formatAssistantTemplate(lang, 'workerPreview', {
    name: transliterateText(draft.name, lang),
    trade,
    skills: skillsText,
    locality: localizeLocation(draft.locality, lang),
    experience: draft.experience || '0',
    wage: wageText,
    phone: draft.phone,
    availability: localizeAvailability(draft.availability, lang),
  });
}

export function summarizeCustomerDraft(draft: CustomerDraftFields, lang: Language = 'english'): string {
  return formatAssistantTemplate(lang, 'customerPreview', {
    name: transliterateText(draft.name, lang),
    phone: draft.phone,
    location: localizeLocation(draft.location, lang),
  });
}

export function summarizeJobDraft(draft: JobFormFields, lang: Language = 'english'): string {
  const trade = draft.category
    ? localizeProfession(draft.category as Profession, lang)
    : localizeProfession('household_helper', lang);
  const budgetText = draft.budget ? formatRupeesForLang(Number(draft.budget), lang) : '0';
  const titleText = draft.title ? localizeText(draft.title, lang) : trade;
  return formatAssistantTemplate(lang, 'jobPreview', {
    title: titleText,
    location: localizeLocation(draft.location, lang),
    date: formatDateForLang(draft.preferredDate, lang),
    budget: budgetText,
  });
}

function getNextMissingCustomerField(draft: CustomerDraftFields): CustomerMissingField | null {
  if (!draft.name.trim() || draft.name.trim().length < 2) return 'name';
  if (draft.phone.replace(/\D/g, '').length < 10) return 'phone';
  if (!draft.location.trim() || draft.location.trim().length < 2) return 'location';
  return null;
}

export function advanceWorkflow(workflow: ActiveWorkflow, utterance: string): WorkflowStepResult {
  const lang = workflow.language;
  const trimmed = utterance.trim();
  const lower = trimmed.toLowerCase();
  const cmd = detectFormCommand(trimmed);

  if (cmd === 'cancel') {
    return {
      workflow: null,
      replyText: getAssistantPhrase(lang, 'workflowCancelled'),
    };
  }

  // ---- 1. Worker Registration Workflow ----
  if (workflow.type === 'worker_registration') {
    if (cmd === 'go_back' && workflow.history.length > 0) {
      const prev = workflow.history[workflow.history.length - 1];
      const nextMissing = getNextMissingWorkerField(prev);
      return {
        workflow: {
          ...workflow,
          draft: prev,
          activeField: nextMissing,
          awaitingConfirm: false,
          history: workflow.history.slice(0, -1),
        },
        replyText: nextMissing
          ? formatAssistantTemplate(lang, 'wentBack', { question: getWorkerQuestion(nextMissing, lang) })
          : summarizeWorkerDraft(prev, lang),
      };
    }

    if (cmd === 'repeat') {
      return {
        workflow,
        replyText: workflow.awaitingConfirm
          ? summarizeWorkerDraft(workflow.draft, lang)
          : workflow.activeField
            ? getWorkerQuestion(workflow.activeField, lang)
            : summarizeWorkerDraft(workflow.draft, lang),
      };
    }

    if (workflow.awaitingConfirm && (cmd === 'confirm' || cmd === 'submit' || parseConfirmIntent(lower) === 'confirm')) {
      return {
        workflow: null,
        replyText: '',
        completedAction: { type: 'submit_worker_profile', draft: workflow.draft },
      };
    }

    const draftCopy: WorkerDraftFields = { ...workflow.draft, skills: [...workflow.draft.skills] };
    let edited = false;

    const addSkill = trimmed.match(/\badd\s+(?:another\s+)?skill\s+(.+)/i);
    if (addSkill) {
      const skill = addSkill[1].trim().replace(/[.!?]+$/, '');
      if (skill && !draftCopy.skills.includes(skill)) {
        draftCopy.skills.push(skill);
        edited = true;
      }
    }
    const removeSkill = trimmed.match(/\bremove\s+(?:the\s+)?skill\s+(.+)/i);
    if (removeSkill) {
      const target = removeSkill[1].trim().toLowerCase().replace(/[.!?]+$/, '');
      draftCopy.skills = draftCopy.skills.filter((s) => s.toLowerCase() !== target);
      edited = true;
    }
    const changeName = trimmed.match(/\b(?:change|update|set)\s+(?:my\s+)?name\s+(?:to|as)\s+(.+)/i);
    if (changeName) {
      const clean = parseNameAnswer(changeName[1]);
      if (clean.length >= 2) {
        draftCopy.name = clean;
        edited = true;
      }
    }
    const changeExp = trimmed.match(/\b(?:change|update|set)\s+(?:my\s+)?experience\s+(?:to|as)\s+(\d+)/i);
    if (changeExp) {
      draftCopy.experience = changeExp[1];
      edited = true;
    }

    if (edited) {
      const missing = getNextMissingWorkerField(draftCopy);
      return {
        workflow: {
          ...workflow,
          history: [...workflow.history, workflow.draft],
          draft: draftCopy,
          activeField: missing,
          awaitingConfirm: missing === null,
        },
        replyText: missing
          ? formatAssistantTemplate(lang, 'updatedNext', { question: getWorkerQuestion(missing, lang) })
          : summarizeWorkerDraft(draftCopy, lang),
      };
    }

    const isBareTrigger =
      /\b(?:create|register|make|setup|set up)\b.*\b(?:profile|account)\b/i.test(trimmed) &&
      !/\bmy name is\b/i.test(lower);
    const res = extractWorkerFieldsFromUtterance(
      trimmed,
      draftCopy,
      isBareTrigger ? undefined : (workflow.activeField ?? undefined)
    );
    const missing = res.nextMissingField;

    if (missing === null) {
      return {
        workflow: {
          ...workflow,
          history: [...workflow.history, workflow.draft],
          draft: res.updated,
          activeField: null,
          awaitingConfirm: true,
        },
        replyText: summarizeWorkerDraft(res.updated, lang),
      };
    }

    const replyText =
      res.newlyFilled.length > 0
        ? formatAssistantTemplate(lang, 'gotItNext', { question: getWorkerQuestion(missing, lang) })
        : formatAssistantTemplate(lang, 'needDetailsNext', { question: getWorkerQuestion(missing, lang) });

    return {
      workflow: {
        ...workflow,
        history: [...workflow.history, workflow.draft],
        draft: res.updated,
        activeField: missing,
        awaitingConfirm: false,
      },
      replyText,
    };
  }

  // ---- 2. Customer Registration Workflow ----
  if (workflow.type === 'customer_registration') {
    if (cmd === 'repeat') {
      return {
        workflow,
        replyText: workflow.awaitingConfirm
          ? summarizeCustomerDraft(workflow.draft, lang)
          : workflow.activeField
            ? getCustomerQuestion(workflow.activeField, lang)
            : summarizeCustomerDraft(workflow.draft, lang),
      };
    }

    if (workflow.awaitingConfirm && (cmd === 'confirm' || cmd === 'submit' || parseConfirmIntent(lower) === 'confirm')) {
      return {
        workflow: null,
        replyText: '',
        completedAction: { type: 'submit_customer_profile', draft: workflow.draft },
      };
    }

    const nextDraft = { ...workflow.draft };
    const parsedLoc = parseWorkerProfileSpeech(trimmed).location;
    const phoneDigits = parsePhoneNumber(trimmed);
    const parsedName = parseWorkerProfileSpeech(trimmed).name;

    if (parsedName) nextDraft.name = parsedName;
    else if (workflow.activeField === 'name' && !phoneDigits && !parsedLoc) {
      const clean = parseNameAnswer(trimmed);
      if (clean.length >= 2) nextDraft.name = clean;
    }

    if (phoneDigits.length >= 10) {
      nextDraft.phone = phoneDigits.slice(-10);
    }

    if (parsedLoc) {
      nextDraft.location = parsedLoc;
    } else if (workflow.activeField === 'location' && trimmed.length >= 2) {
      nextDraft.location = trimmed.replace(/[.!?]+$/, '');
    }

    const missing = getNextMissingCustomerField(nextDraft);
    if (missing === null) {
      return {
        workflow: { ...workflow, draft: nextDraft, activeField: null, awaitingConfirm: true },
        replyText: summarizeCustomerDraft(nextDraft, lang),
      };
    }

    return {
      workflow: { ...workflow, draft: nextDraft, activeField: missing, awaitingConfirm: false },
      replyText: getCustomerQuestion(missing, lang),
    };
  }

  // ---- 3. Customer Job Posting Workflow ----
  if (cmd === 'go_back' && workflow.history.length > 0) {
    const prev = workflow.history[workflow.history.length - 1];
    const prevRes = extractJobFormUpdate('', prev, null);
    const nextField = prevRes.missingRequired[0] ?? null;
    return {
      workflow: {
        ...workflow,
        draft: prev,
        activeField: nextField,
        awaitingConfirm: nextField === null,
        history: workflow.history.slice(0, -1),
      },
      replyText: nextField
        ? formatAssistantTemplate(lang, 'wentBack', { question: getJobQuestion(nextField, lang) })
        : summarizeJobDraft(prev, lang),
    };
  }

  if (workflow.awaitingConfirm && (cmd === 'confirm' || cmd === 'submit' || /\bpublish\b/i.test(lower))) {
    return {
      workflow: null,
      replyText: '',
      completedAction: { type: 'submit_job_post', draft: workflow.draft },
    };
  }

  const jobDraft = { ...workflow.draft };
  let jobEdited = false;

  const addReq = trimmed.match(/\badd\s+(?:a\s+)?requirements?\s+(.+)/i);
  if (addReq) {
    const req = addReq[1].trim().replace(/[.!?]+$/, '');
    jobDraft.requirements = jobDraft.requirements ? `${jobDraft.requirements}, ${req}` : req;
    jobEdited = true;
  }
  if (/\bremove\s+(?:the\s+)?requirements?\b/i.test(lower)) {
    jobDraft.requirements = '';
    jobEdited = true;
  }
  const changeDesc = trimmed.match(/\b(?:change|update|edit)\s+(?:the\s+)?description\s+(?:to|as)\s+(.+)/i);
  if (changeDesc) {
    jobDraft.description = changeDesc[1].trim();
    jobEdited = true;
  }

  const jobRes = extractJobFormUpdate(jobEdited ? '' : trimmed, jobDraft, workflow.activeField);
  const finalDraft = jobRes.updatedForm;
  const missingJob = jobRes.missingRequired;

  if (missingJob.length === 0) {
    return {
      workflow: {
        ...workflow,
        history: [...workflow.history, workflow.draft],
        draft: finalDraft,
        activeField: null,
        awaitingConfirm: true,
      },
      replyText: summarizeJobDraft(finalDraft, lang),
    };
  }

  const nextQ = getJobQuestion(missingJob[0], lang);
  const replyText =
    jobRes.acknowledgement.trim().length > 0
      ? formatAssistantTemplate(lang, 'gotItNext', { question: nextQ })
      : nextQ;

  return {
    workflow: {
      ...workflow,
      history: [...workflow.history, workflow.draft],
      draft: finalDraft,
      activeField: missingJob[0],
      awaitingConfirm: false,
    },
    replyText,
  };
}
