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
import { PROFESSION_LABELS } from '../types/index.ts';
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
import { formatRupeesSpoken } from '../engine/conversationalFormatter.ts';

export interface CustomerDraftFields {
  name: string;
  phone: string;
  location: string;
}

export type CustomerMissingField = 'name' | 'phone' | 'location';

export type ActiveWorkflow =
  | {
      type: 'worker_registration';
      draft: WorkerDraftFields;
      activeField: WorkerFieldKey | null;
      awaitingConfirm: boolean;
      history: WorkerDraftFields[];
    }
  | {
      type: 'customer_registration';
      draft: CustomerDraftFields;
      activeField: CustomerMissingField | null;
      awaitingConfirm: boolean;
    }
  | {
      type: 'job_posting';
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

const WORKER_QUESTIONS: Record<WorkerFieldKey, string> = {
  name: 'What is your full name?',
  phone: 'What is your 10-digit mobile number?',
  trade: 'What work do you do, like painter, electrician, or plumber?',
  locality: 'Which city or area do you work in?',
  experience: 'How many years of experience do you have?',
  wage: 'What is your expected daily wage in rupees?',
  availability: 'Are you available now, or busy?',
};

const CUSTOMER_QUESTIONS: Record<CustomerMissingField, string> = {
  name: 'What is your name?',
  phone: 'What is your 10-digit mobile number?',
  location: 'Which city or area are you located in?',
};

export function createEmptyWorkerWorkflow(language: Language): ActiveWorkflow {
  void language;
  return {
    type: 'worker_registration',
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

export function createEmptyCustomerWorkflow(): ActiveWorkflow {
  return {
    type: 'customer_registration',
    draft: { name: '', phone: '', location: '' },
    activeField: 'name',
    awaitingConfirm: false,
  };
}

export function createEmptyJobWorkflow(): ActiveWorkflow {
  return {
    type: 'job_posting',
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

export function summarizeWorkerDraft(draft: WorkerDraftFields): string {
  const trade = draft.profession ? PROFESSION_LABELS[draft.profession as Profession] : 'Worker';
  const skillsText = draft.skills.length > 0 ? ` with skills in ${draft.skills.join(', ')}` : '';
  const wageText = draft.wage ? `, ${formatRupeesSpoken(Number(draft.wage))} per day` : '';
  return `Profile preview: ${draft.name}, ${trade}${skillsText} in ${draft.locality}, ${draft.experience} years experience${wageText}, phone ${draft.phone}, ${draft.availability}. Say confirm to save, or tell me what to change.`;
}

export function summarizeCustomerDraft(draft: CustomerDraftFields): string {
  return `Customer profile preview: ${draft.name}, phone ${draft.phone}, located in ${draft.location}. Say confirm to save, or tell me what to change.`;
}

export function summarizeJobDraft(draft: JobFormFields): string {
  const trade = draft.category ? PROFESSION_LABELS[draft.category as Profession] : 'Worker';
  const budgetText = draft.budget ? formatRupeesSpoken(Number(draft.budget)) : 'not set';
  const matText =
    draft.materialsStatus === 'yes'
      ? 'materials provided'
      : draft.materialsStatus === 'no'
        ? 'worker brings materials'
        : 'materials not specified';
  const reqText = draft.requirements ? `, requirements: ${draft.requirements}` : '';
  return `Job preview: "${draft.title || `${trade} needed`}" in ${draft.location} on ${draft.preferredDate}, budget ${budgetText}, ${matText}${reqText}. Say publish to post, or tell me what to change.`;
}

function getNextMissingCustomerField(draft: CustomerDraftFields): CustomerMissingField | null {
  if (!draft.name.trim() || draft.name.trim().length < 2) return 'name';
  if (draft.phone.replace(/\D/g, '').length < 10) return 'phone';
  if (!draft.location.trim() || draft.location.trim().length < 2) return 'location';
  return null;
}

export function advanceWorkflow(workflow: ActiveWorkflow, utterance: string): WorkflowStepResult {
  const trimmed = utterance.trim();
  const lower = trimmed.toLowerCase();
  const cmd = detectFormCommand(trimmed);

  if (cmd === 'cancel') {
    return {
      workflow: null,
      replyText: 'Okay, I cancelled that workflow. What would you like to do next?',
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
          ? `Went back. ${WORKER_QUESTIONS[nextMissing]}`
          : summarizeWorkerDraft(prev),
      };
    }

    if (cmd === 'repeat') {
      return {
        workflow,
        replyText: workflow.awaitingConfirm
          ? summarizeWorkerDraft(workflow.draft)
          : workflow.activeField
            ? WORKER_QUESTIONS[workflow.activeField]
            : summarizeWorkerDraft(workflow.draft),
      };
    }

    // Confirm & submit when previewing
    if (workflow.awaitingConfirm && (cmd === 'confirm' || cmd === 'submit' || parseConfirmIntent(lower) === 'confirm')) {
      return {
        workflow: null,
        replyText: '',
        completedAction: { type: 'submit_worker_profile', draft: workflow.draft },
      };
    }

    // Verbal edits during worker registration ("Add skill ...", "Remove skill ...", "Change name to ...")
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
        replyText: missing ? `Updated. ${WORKER_QUESTIONS[missing]}` : summarizeWorkerDraft(draftCopy),
      };
    }

    const isBareTrigger = /\b(?:create|register|make|setup|set up)\b.*\b(?:profile|account)\b/i.test(trimmed) && !/\bmy name is\b/i.test(lower);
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
        replyText: summarizeWorkerDraft(res.updated),
      };
    }

    const ack =
      res.newlyFilled.length > 0
        ? `Got it. ${WORKER_QUESTIONS[missing]}`
        : `I still need a few details. ${WORKER_QUESTIONS[missing]}`;

    return {
      workflow: {
        ...workflow,
        history: [...workflow.history, workflow.draft],
        draft: res.updated,
        activeField: missing,
        awaitingConfirm: false,
      },
      replyText: ack,
    };
  }

  // ---- 2. Customer Registration Workflow ----
  if (workflow.type === 'customer_registration') {
    if (cmd === 'repeat') {
      return {
        workflow,
        replyText: workflow.awaitingConfirm
          ? summarizeCustomerDraft(workflow.draft)
          : workflow.activeField
            ? CUSTOMER_QUESTIONS[workflow.activeField]
            : summarizeCustomerDraft(workflow.draft),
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
        replyText: summarizeCustomerDraft(nextDraft),
      };
    }

    return {
      workflow: { ...workflow, draft: nextDraft, activeField: missing, awaitingConfirm: false },
      replyText: CUSTOMER_QUESTIONS[missing],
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
      replyText: nextField ? `Went back. ${prevRes.nextQuestion ?? ''}` : summarizeJobDraft(prev),
    };
  }

  if (workflow.awaitingConfirm && (cmd === 'confirm' || cmd === 'submit' || /\bpublish\b/i.test(lower))) {
    return {
      workflow: null,
      replyText: '',
      completedAction: { type: 'submit_job_post', draft: workflow.draft },
    };
  }

  // Verbal edits to requirements or description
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
      replyText: summarizeJobDraft(finalDraft),
    };
  }

  return {
    workflow: {
      ...workflow,
      history: [...workflow.history, workflow.draft],
      draft: finalDraft,
      activeField: missingJob[0],
      awaitingConfirm: false,
    },
    replyText: `${jobRes.acknowledgement} ${jobRes.nextQuestion ?? ''}`.trim(),
  };
}
