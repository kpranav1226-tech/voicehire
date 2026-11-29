// ============================================================
// VoiceHire — Centralized Assistant Action Registry
// Maps validated user intents to marketplace actions with
// explicit permission, parameter, and confirmation rules.
// ============================================================

import type { CurrentUser } from '../store/index.ts';

export type AssistantActionId =
  | 'navigate'
  | 'create_worker_profile'
  | 'edit_worker_profile'
  | 'create_customer_profile'
  | 'edit_customer_profile'
  | 'search_jobs'
  | 'filter_jobs'
  | 'open_job'
  | 'apply_job'
  | 'search_workers'
  | 'open_worker_profile'
  | 'post_job'
  | 'edit_job'
  | 'cancel_job'
  | 'show_applications'
  | 'show_bookings'
  | 'manage_bookings'
  | 'change_language'
  | 'read_page_info'
  | 'manage_photo'
  | 'manage_portfolio'
  | 'view_analytics'
  | 'evaluate_worker'
  | 'compare_workers'
  | 'hire_worker'
  | 'share_work_location'
  | 'read_work_location';

export interface AssistantActionSpec {
  id: AssistantActionId;
  description: string;
  requiredParams: string[];
  requiresConfirmation: boolean;
  allowedRoles: ('worker' | 'customer' | 'guest')[];
}

export const ASSISTANT_ACTION_REGISTRY: Record<AssistantActionId, AssistantActionSpec> = {
  navigate: {
    id: 'navigate',
    description: 'Navigate to a VoiceHire route.',
    requiredParams: ['path'],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  create_worker_profile: {
    id: 'create_worker_profile',
    description: 'Register a new worker profile conversationally.',
    requiredParams: ['name', 'phone', 'profession', 'locality', 'experience'],
    requiresConfirmation: true,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  edit_worker_profile: {
    id: 'edit_worker_profile',
    description: 'Edit authenticated worker profile fields.',
    requiredParams: ['patch'],
    requiresConfirmation: false,
    allowedRoles: ['worker'],
  },
  create_customer_profile: {
    id: 'create_customer_profile',
    description: 'Register a new customer / job provider profile.',
    requiredParams: ['name', 'phone', 'location'],
    requiresConfirmation: true,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  edit_customer_profile: {
    id: 'edit_customer_profile',
    description: 'Edit authenticated customer profile fields.',
    requiredParams: ['patch'],
    requiresConfirmation: false,
    allowedRoles: ['customer'],
  },
  search_jobs: {
    id: 'search_jobs',
    description: 'Search open jobs by trade, location, or distance.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  filter_jobs: {
    id: 'filter_jobs',
    description: 'Filter current job results by wage, location, or date.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  open_job: {
    id: 'open_job',
    description: 'Open or read details for a selected job.',
    requiredParams: ['index'],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  apply_job: {
    id: 'apply_job',
    description: 'Apply for a selected job after explicit confirmation.',
    requiredParams: ['jobId'],
    requiresConfirmation: true,
    allowedRoles: ['worker', 'guest'],
  },
  search_workers: {
    id: 'search_workers',
    description: 'Search available local workers by trade, location, or availability.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['customer', 'worker', 'guest'],
  },
  open_worker_profile: {
    id: 'open_worker_profile',
    description: 'Read or open a selected worker profile.',
    requiredParams: ['index'],
    requiresConfirmation: false,
    allowedRoles: ['customer', 'worker', 'guest'],
  },
  post_job: {
    id: 'post_job',
    description: 'Create and publish a customer job after explicit confirmation.',
    requiredParams: ['category', 'description', 'location', 'preferredDate', 'budget'],
    requiresConfirmation: true,
    allowedRoles: ['customer', 'worker', 'guest'],
  },
  edit_job: {
    id: 'edit_job',
    description: 'Open an existing posted job for editing.',
    requiredParams: ['jobId'],
    requiresConfirmation: false,
    allowedRoles: ['customer'],
  },
  cancel_job: {
    id: 'cancel_job',
    description: 'Cancel an open posted job after confirmation.',
    requiredParams: ['jobId'],
    requiresConfirmation: true,
    allowedRoles: ['customer'],
  },
  show_applications: {
    id: 'show_applications',
    description: 'Show worker job applications.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  show_bookings: {
    id: 'show_bookings',
    description: 'List bookings for the active user.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  manage_bookings: {
    id: 'manage_bookings',
    description: 'Confirm or cancel an eligible booking after confirmation.',
    requiredParams: ['bookingId'],
    requiresConfirmation: true,
    allowedRoles: ['worker', 'customer'],
  },
  change_language: {
    id: 'change_language',
    description: 'Switch the VoiceHire interface and speech language.',
    requiredParams: ['language'],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  read_page_info: {
    id: 'read_page_info',
    description: 'Explain current page capabilities and marketplace info.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer', 'guest'],
  },
  manage_photo: {
    id: 'manage_photo',
    description: 'Upload, replace, or remove worker profile photo.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker'],
  },
  manage_portfolio: {
    id: 'manage_portfolio',
    description: 'Add, view, edit, or delete worker portfolio projects.',
    requiredParams: [],
    requiresConfirmation: true,
    allowedRoles: ['worker'],
  },
  view_analytics: {
    id: 'view_analytics',
    description: 'Read worker profile analytics, ratings, and recommendations.',
    requiredParams: [],
    requiresConfirmation: false,
    allowedRoles: ['worker'],
  },
  evaluate_worker: {
    id: 'evaluate_worker',
    description: 'Evaluate a selected worker based on real profile & portfolio data.',
    requiredParams: ['workerIndex'],
    requiresConfirmation: false,
    allowedRoles: ['customer', 'worker', 'guest'],
  },
  compare_workers: {
    id: 'compare_workers',
    description: 'Compare two workers objectively using actual profile metrics.',
    requiredParams: ['indexA', 'indexB'],
    requiresConfirmation: false,
    allowedRoles: ['customer', 'worker', 'guest'],
  },
  hire_worker: {
    id: 'hire_worker',
    description: 'Hire/select a worker for an open job after explicit confirmation.',
    requiredParams: ['workerId'],
    requiresConfirmation: true,
    allowedRoles: ['customer', 'guest'],
  },
  share_work_location: {
    id: 'share_work_location',
    description: 'Share exact private workplace location with the confirmed worker.',
    requiredParams: ['bookingId'],
    requiresConfirmation: true,
    allowedRoles: ['customer'],
  },
  read_work_location: {
    id: 'read_work_location',
    description: 'Read shared workplace address or open map for an authorized booking.',
    requiredParams: ['bookingId'],
    requiresConfirmation: false,
    allowedRoles: ['worker', 'customer'],
  },
};

export function canRoleExecuteAction(
  actionId: AssistantActionId,
  user: CurrentUser | null
): { allowed: boolean; reason?: string } {
  const spec = ASSISTANT_ACTION_REGISTRY[actionId];
  const role: 'worker' | 'customer' | 'guest' = user?.role ?? 'guest';
  if (spec.allowedRoles.includes(role)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `This action requires a ${spec.allowedRoles.join(' or ')} account.`,
  };
}
