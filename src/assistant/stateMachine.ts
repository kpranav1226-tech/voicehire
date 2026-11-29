// ============================================================
// VoiceHire — Conversation State Machine
// Enforces valid assistant lifecycle transitions and prevents
// duplicate actions, overlapping recognition, or unsafe writes.
// ============================================================

export type ConversationState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'NAVIGATING'
  | 'COLLECTING_INFORMATION'
  | 'FORM_FILLING'
  | 'SEARCHING'
  | 'RESULTS_DISPLAYED'
  | 'SELECTING_RESULT'
  | 'PREVIEWING'
  | 'CONFIRMATION_REQUIRED'
  | 'EXECUTING_ACTION'
  | 'SPEAKING'
  | 'ERROR'
  | 'CANCELLED'
  | 'COMPLETED';

const VALID_STATE_TRANSITIONS: Record<ConversationState, readonly ConversationState[]> = {
  IDLE: ['LISTENING', 'PROCESSING', 'COLLECTING_INFORMATION', 'SPEAKING', 'ERROR'],
  LISTENING: ['PROCESSING', 'IDLE', 'CANCELLED', 'ERROR'],
  PROCESSING: [
    'NAVIGATING',
    'COLLECTING_INFORMATION',
    'FORM_FILLING',
    'SEARCHING',
    'RESULTS_DISPLAYED',
    'SELECTING_RESULT',
    'PREVIEWING',
    'CONFIRMATION_REQUIRED',
    'EXECUTING_ACTION',
    'SPEAKING',
    'ERROR',
    'CANCELLED',
    'COMPLETED',
    'IDLE',
  ],
  NAVIGATING: ['SPEAKING', 'IDLE', 'COMPLETED'],
  COLLECTING_INFORMATION: ['PROCESSING', 'LISTENING', 'PREVIEWING', 'CANCELLED', 'IDLE', 'SPEAKING'],
  FORM_FILLING: ['COLLECTING_INFORMATION', 'PREVIEWING', 'CONFIRMATION_REQUIRED', 'CANCELLED', 'SPEAKING'],
  SEARCHING: ['RESULTS_DISPLAYED', 'SPEAKING', 'ERROR', 'IDLE'],
  RESULTS_DISPLAYED: ['SELECTING_RESULT', 'CONFIRMATION_REQUIRED', 'LISTENING', 'PROCESSING', 'SPEAKING', 'IDLE'],
  SELECTING_RESULT: ['RESULTS_DISPLAYED', 'CONFIRMATION_REQUIRED', 'SPEAKING', 'IDLE'],
  PREVIEWING: ['CONFIRMATION_REQUIRED', 'COLLECTING_INFORMATION', 'CANCELLED', 'SPEAKING', 'IDLE'],
  CONFIRMATION_REQUIRED: ['EXECUTING_ACTION', 'CANCELLED', 'PREVIEWING', 'SPEAKING', 'IDLE', 'LISTENING'],
  EXECUTING_ACTION: ['COMPLETED', 'SPEAKING', 'ERROR', 'IDLE'],
  SPEAKING: ['IDLE', 'LISTENING', 'CONFIRMATION_REQUIRED', 'PREVIEWING', 'COLLECTING_INFORMATION', 'RESULTS_DISPLAYED', 'COMPLETED'],
  ERROR: ['IDLE', 'LISTENING', 'PROCESSING'],
  CANCELLED: ['IDLE', 'SPEAKING', 'LISTENING'],
  COMPLETED: ['IDLE', 'LISTENING', 'SPEAKING'],
};

export function canTransitionState(from: ConversationState, to: ConversationState): boolean {
  if (from === to) return true;
  return VALID_STATE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionConversationState(
  current: ConversationState,
  next: ConversationState
): ConversationState {
  return canTransitionState(current, next) ? next : current;
}
