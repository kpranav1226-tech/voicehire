import { createContext, useContext } from 'react';
import type { Job, Booking, Worker } from '../types/index.ts';
import type { UserLocationState } from '../engine/location.ts';
import type { PendingConfirmation, PendingProposal } from './intelligence.ts';
import type { ActiveWorkflow } from './workflows.ts';

export type AssistantUIState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'waiting_confirmation'
  | 'error';

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
}

export type FormBridgeHandler = (utterance: string) => string | void;

export interface AssistantContextValue {
  isOpen: boolean;
  openAssistant: () => void;
  closeAssistant: () => void;
  state: AssistantUIState;
  messages: AssistantMessage[];
  transcript: string;
  interimTranscript: string;
  error: string | null;
  speechSupported: boolean;
  speechServiceUnavailable: boolean;
  permissionDenied: boolean;
  autoListen: boolean;
  setAutoListen: (enabled: boolean) => void;
  pendingConfirmation: PendingConfirmation | null;
  pendingProposal: PendingProposal | null;
  activeWorkflow: ActiveWorkflow | null;
  activeJobs: Job[];
  activeWorkers: Worker[];
  focusedJobIndex: number;
  focusedWorkerIndex: number;
  userBookings: Booking[];
  userLocation: UserLocationState;
  startMic: () => void;
  stopMic: () => void;
  submitUtterance: (text: string) => Promise<void>;
  isPaused: boolean;
  pauseSpeakingNow: () => void;
  resumeSpeakingNow: () => void;
  stopSpeakingNow: () => void;
  repeatLast: () => void;
  cancelPending: () => void;
  confirmPending: () => void;
  rejectPending: () => void;
  confirmWorkflow: () => void;
  cancelWorkflow: () => void;
  registerFormBridge: (handler: FormBridgeHandler | null) => void;
}

export const AssistantContext = createContext<AssistantContextValue | null>(null);

export function useAssistant(): AssistantContextValue {
  const ctx = useContext(AssistantContext);
  if (!ctx) {
    throw new Error('useAssistant must be used inside AssistantProvider');
  }
  return ctx;
}
