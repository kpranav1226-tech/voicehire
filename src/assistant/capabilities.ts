// ============================================================
// VoiceHire — Website Capability Registry & Honest FAQ Base
// Grounded strictly in actual implemented routes & features.
// ============================================================

export interface WebsiteRouteCapability {
  path: string;
  name: string;
  description: string;
  roles: ('worker' | 'customer' | 'guest')[];
  voiceTriggers: string[];
}

export const WEBSITE_CAPABILITIES: WebsiteRouteCapability[] = [
  {
    path: '/',
    name: 'Home & Onboarding',
    description: 'Language-first onboarding, quick worker lookup, and voice-driven intent composer.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['home', 'start', 'landing'],
  },
  {
    path: '/find-work',
    name: 'Find Work',
    description: 'Search open jobs by voice or filter, check match breakdowns, read job details, and apply.',
    roles: ['worker', 'guest'],
    voiceTriggers: ['find work', 'jobs', 'find a job', 'nearby jobs'],
  },
  {
    path: '/hire',
    name: 'Hire Workers & Posted Jobs',
    description: 'Browse Chittoor workers by trade/wage/availability, view posted jobs, cancel open jobs, or pick matched workers.',
    roles: ['customer', 'guest'],
    voiceTriggers: ['hire', 'workers', 'posted jobs', 'browse workers'],
  },
  {
    path: '/hire/post-job',
    name: 'Post a Job',
    description: 'Create or edit a job request by voice or form, preview details, and publish to local workers.',
    roles: ['customer', 'guest'],
    voiceTriggers: ['post job', 'create job', 'hire someone'],
  },
  {
    path: '/bookings',
    name: 'Bookings & Applications',
    description: 'Track active applications and bookings across the 8-stage workflow from selection to completion rating.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['bookings', 'applications', 'my work'],
  },
  {
    path: '/profile',
    name: 'Profile & Dashboard',
    description: 'Register or edit worker/customer profile, switch accounts, set availability, or reset demo data.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['profile', 'dashboard', 'account', 'availability'],
  },
  {
    path: '/language',
    name: 'Language & Voice Settings',
    description: 'Choose from 12 Indian languages plus English, switch by voice, and preview assistant voices.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['language', 'voice settings', 'translation'],
  },
];

export interface KnowledgeEntry {
  id: string;
  patterns: RegExp[];
  answer: string;
  suggestedRoute?: string;
  suggestedActionLabel?: string;
}

export const WEBSITE_KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: 'what_is_voicehire',
    patterns: [/\b(what is this website|about voicehire|what is voicehire)\b/i],
    answer:
      'VoiceHire is a voice-first local jobs marketplace for skilled workers and households around Chittoor, Andhra Pradesh. You can find work, post jobs, and manage bookings in 12 Indian languages or English.',
  },
  {
    id: 'what_can_you_do',
    patterns: [/\b(what can you do|help me|commands|features)\b/i],
    answer:
      'I can navigate anywhere on VoiceHire, search jobs by trade or location, read job details and pay, help you apply or post a job, update your profile location or availability, check your bookings, and switch languages.',
  },
  {
    id: 'how_it_works',
    patterns: [/\b(how does (?:this|voicehire) work|how it works)\b/i],
    answer:
      'Workers create a voice profile or search open jobs, and customers post work by voice or text. VoiceHire matches them by trade skills, locality, daily rate, and availability, then tracks scope and completion in Bookings.',
  },
  {
    id: 'how_find_work',
    patterns: [/\b(how (?:do i|to|can i) find (?:work|jobs?))\b/i],
    answer:
      'You can find jobs in the Find Work section by speaking your trade and area. I can open Find Work for you. Would you like me to?',
    suggestedRoute: '/find-work',
    suggestedActionLabel: 'open Find Work',
  },
  {
    id: 'how_apply',
    patterns: [/\b(how (?:do i|to|can i) apply)\b/i],
    answer:
      'Open any job in Find Work, review its pay and requirements, and tap Accept Job — or tell me "Apply for this job" after selecting one.',
    suggestedRoute: '/find-work',
    suggestedActionLabel: 'open Find Work',
  },
  {
    id: 'how_post_job',
    patterns: [/\b(how (?:do i|to|can i) post a job)\b/i],
    answer:
      'You can post a job in the Post Job page by speaking the trade, locality, date, and budget. Would you like me to open Post Job?',
    suggestedRoute: '/hire/post-job',
    suggestedActionLabel: 'open Post Job',
  },
  {
    id: 'how_hire',
    patterns: [/\b(how (?:do i|to|can i) hire)\b/i],
    answer:
      'Browse skilled workers in Hire Workers or post a job to see ranked local matches. Would you like me to open Hire Workers?',
    suggestedRoute: '/hire',
    suggestedActionLabel: 'open Hire Workers',
  },
  {
    id: 'how_booking',
    patterns: [/\b(how (?:does )?booking work|how (?:do i|to) book)\b/i],
    answer:
      'Bookings follow 8 steps in the Bookings page: worker selection, worker acceptance, agreeing on scope and price, final confirmation, starting work, completing work, and rating.',
    suggestedRoute: '/bookings',
    suggestedActionLabel: 'open Bookings',
  },
  {
    id: 'how_profile',
    patterns: [/\b(how (?:do i|to|can i) (?:change|edit|update) (?:my )?profile)\b/i],
    answer:
      'You can edit your name, location, skills, daily rate, or availability in Profile, or just tell me something like "Change my location to Tirupati."',
    suggestedRoute: '/profile',
    suggestedActionLabel: 'open Profile',
  },
  {
    id: 'how_language',
    patterns: [/\b(how (?:do i|to|can i) change (?:the )?language)\b/i],
    answer:
      'Just say a language like "Speak Telugu" or "Change language to Hindi", or open Language Settings to pick from 12 Indian languages and English.',
    suggestedRoute: '/language',
    suggestedActionLabel: 'open Language Settings',
  },
  {
    id: 'verification',
    patterns: [/\b(what does verification mean|verified|is this verified)\b/i],
    answer:
      'In this prototype, sample listings are labeled Demo and new profiles are saved locally in your browser. VoiceHire does not claim third-party government ID or background verification.',
  },
  {
    id: 'report_problem',
    patterns: [/\b(report a problem|report issue|support|help desk)\b/i],
    answer:
      'This prototype does not have a live support ticket backend yet. You can cancel open jobs in Hire Workers, decline a booking in Bookings, or reset demo data in Profile.',
  },
];
