// ============================================================
// VoiceHire — Centralized Assistant Knowledge & Intent Registry
// Unifies all 10 intent groups, multilingual + code-switched
// patterns, entity extraction, role permissions, confirmation
// rules, and data retrieval mappings without paid APIs.
// ============================================================

import { parseLocationFromSpeech } from '../data/indiaLocations.ts';
import type { Language, Profession } from '../types/index.ts';
import { resolveExtendedProfession } from './intentEngine.ts';
import { normalizeUtterance } from './textNormalizer.ts';

export type IntentGroup =
  | 'SEARCH'
  | 'PROFILE'
  | 'PORTFOLIO'
  | 'ANALYTICS'
  | 'JOB_MANAGEMENT'
  | 'APPLICATIONS'
  | 'HIRING'
  | 'LOCATION'
  | 'SETTINGS'
  | 'GENERAL';

export type RegistryIntentId =
  // SEARCH
  | 'FIND_JOBS'
  | 'FIND_NEARBY_JOBS'
  | 'FIND_JOBS_BY_PROFESSION'
  | 'FIND_JOBS_BY_LOCATION'
  | 'FIND_JOBS_BY_SKILL'
  | 'FIND_JOBS_BY_DATE'
  | 'FIND_JOBS_BY_BUDGET'
  | 'FIND_WORKERS'
  | 'FIND_WORKERS_BY_PROFESSION'
  | 'FIND_WORKERS_BY_LOCATION'
  | 'FIND_WORKERS_BY_SKILL'
  | 'FIND_WORKERS_BY_LANGUAGE'
  | 'FIND_WORKERS_BY_EXPERIENCE'
  | 'FIND_WORKERS_BY_PRICE'
  | 'FIND_WORKERS_BY_AVAILABILITY'
  | 'FIND_WORKERS_BY_RATING'
  // PROFILE
  | 'VIEW_PROFILE'
  | 'EDIT_PROFILE'
  | 'UPDATE_NAME'
  | 'UPDATE_LOCATION'
  | 'UPDATE_SKILLS'
  | 'UPDATE_EXPERIENCE'
  | 'UPDATE_MINIMUM_WAGE'
  | 'UPDATE_AVAILABILITY'
  | 'UPDATE_PROFILE_DESCRIPTION'
  | 'UPDATE_PROFILE_IMAGE'
  | 'PROFILE_COMPLETENESS'
  | 'PROFILE_PREVIEW'
  // PORTFOLIO
  | 'VIEW_PORTFOLIO'
  | 'ADD_PORTFOLIO'
  | 'EDIT_PORTFOLIO'
  | 'DELETE_PORTFOLIO'
  | 'UPLOAD_PORTFOLIO_IMAGE'
  | 'FILTER_PORTFOLIO'
  | 'COUNT_PORTFOLIO'
  // ANALYTICS
  | 'VIEW_ANALYTICS'
  | 'GET_PROFILE_VIEWS'
  | 'GET_APPLICATION_COUNT'
  | 'GET_APPLICATION_STATUS'
  | 'GET_BOOKING_COUNT'
  | 'GET_COMPLETED_JOB_COUNT'
  | 'GET_RATING'
  | 'GET_REVIEW_COUNT'
  | 'GET_PROFILE_ACTIVITY'
  | 'GET_PROFILE_TRENDS'
  | 'COMPARE_PERIODS'
  | 'ANALYSE_PROFILE'
  | 'SUGGEST_PROFILE_IMPROVEMENTS'
  // JOB_MANAGEMENT
  | 'CREATE_JOB'
  | 'EDIT_JOB'
  | 'VIEW_JOB'
  | 'VIEW_MY_JOBS'
  | 'CANCEL_JOB'
  | 'DELETE_JOB_WHERE_SUPPORTED'
  | 'JOB_STATUS'
  | 'JOB_REQUIREMENTS'
  | 'JOB_PRICE'
  | 'JOB_DATE'
  | 'JOB_LOCATION'
  // APPLICATIONS
  | 'APPLY_FOR_JOB'
  | 'VIEW_APPLICATIONS'
  | 'VIEW_PENDING_APPLICATIONS'
  | 'VIEW_ACCEPTED_APPLICATIONS'
  | 'VIEW_DECLINED_APPLICATIONS'
  | 'WITHDRAW_APPLICATION'
  | 'APPLICATION_STATUS'
  | 'APPLICATION_REASON_WHERE_AVAILABLE'
  // HIRING
  | 'VIEW_WORKER'
  | 'VIEW_WORKER_SKILLS'
  | 'VIEW_WORKER_EXPERIENCE'
  | 'VIEW_WORKER_PORTFOLIO'
  | 'VIEW_WORKER_RATING'
  | 'VIEW_WORKER_REVIEWS'
  | 'VIEW_WORKER_AVAILABILITY'
  | 'VIEW_WORKER_PRICE'
  | 'VIEW_WORKER_HISTORY'
  | 'COMPARE_WORKERS'
  | 'EVALUATE_WORKER'
  | 'HIRE_WORKER'
  | 'CONFIRM_HIRING'
  | 'VIEW_BOOKINGS'
  | 'CANCEL_BOOKING_WHERE_SUPPORTED'
  | 'UPDATE_BOOKING_WHERE_SUPPORTED'
  // LOCATION
  | 'VIEW_WORK_LOCATION'
  | 'SHARE_WORK_LOCATION'
  | 'UPDATE_WORK_LOCATION'
  | 'CONFIRM_WORK_LOCATION'
  | 'OPEN_MAP'
  | 'READ_ADDRESS'
  | 'LOCATION_STATUS'
  // SETTINGS
  | 'CHANGE_LANGUAGE'
  | 'CHANGE_VOICE'
  | 'CHANGE_AVAILABILITY'
  | 'CHANGE_SUPPORTED_SETTINGS'
  | 'VIEW_SETTINGS'
  // GENERAL
  | 'HELP'
  | 'NAVIGATE'
  | 'REPEAT'
  | 'STOP_SPEECH'
  | 'CANCEL_WORKFLOW'
  | 'CONFIRM_ACTION'
  | 'REJECT_ACTION'
  | 'CLARIFY'
  | 'UNKNOWN_INTENT';

export type RoleScope = 'worker' | 'customer' | 'any';

export interface IntentDefinition {
  intent: RegistryIntentId;
  group: IntentGroup;
  allowedRoles: RoleScope[];
  requiresConfirmation: boolean;
  retrievalTarget: string;
  synonyms: string[];
  patterns: RegExp[];
  weight: number;
}

export interface ExtractedEntities {
  profession?: Profession;
  skill?: string;
  city?: string;
  state?: string;
  isAllIndia?: boolean;
  languageFilter?: Language;
  minExperience?: number;
  minRating?: number;
  maxWage?: number;
  budget?: number;
  preferredDate?: string;
  ordinalIndex?: number;
  pronounTarget?: 'worker' | 'job' | 'booking' | 'application' | 'profile';
  applicationStatus?: 'pending' | 'accepted' | 'declined';
  portfolioFilter?: string;
  availableOnly?: boolean;
  useSavedCity?: boolean;
}

export interface IntentResolution {
  intent: RegistryIntentId;
  group: IntentGroup;
  confidence: number;
  entities: ExtractedEntities;
  definition: IntentDefinition;
}

const LANGUAGE_NAME_MAP: Array<{ rx: RegExp; lang: Language }> = [
  { rx: /\b(?:english|angrezi)\b|ఇంగ్లీష్|अंग्रेज़ी/i, lang: 'english' },
  { rx: /\b(?:telugu)\b|తెలుగు|तेलुगु/i, lang: 'telugu' },
  { rx: /\b(?:hindi)\b|హిందీ|हिन्दी|हिंदी/i, lang: 'hindi' },
  { rx: /\b(?:tamil)\b|తమిళం|தமிழ்|तमिल/i, lang: 'tamil' },
  { rx: /\b(?:kannada)\b|కన్నడ|ಕನ್ನಡ|कन्नड़/i, lang: 'kannada' },
  { rx: /\b(?:malayalam)\b|மலையாளம்|മലയാളം|मलयालम/i, lang: 'malayalam' },
  { rx: /\b(?:bengali|bangla)\b|বাংলা|बंगाली/i, lang: 'bengali' },
  { rx: /\b(?:marathi)\b|मराठी/i, lang: 'marathi' },
  { rx: /\b(?:gujarati)\b|ગુજરાતી|गुजराती/i, lang: 'gujarati' },
  { rx: /\b(?:punjabi)\b|ਪੰਜਾਬੀ|पंजाबी/i, lang: 'punjabi' },
  { rx: /\b(?:odia|oriya)\b|ଓଡ଼ିଆ|ओड़िया/i, lang: 'odia' },
  { rx: /\b(?:assamese|axomiya)\b|অসমীয়া|असमिया/i, lang: 'assamese' },
  { rx: /\b(?:urdu)\b|اردو|उर्दू/i, lang: 'urdu' },
];

export function extractEntities(rawText: string): ExtractedEntities {
  const norm = normalizeUtterance(rawText);
  const text = norm.normalized || rawText.trim();
  const lower = text.toLowerCase();
  const entities: ExtractedEntities = {};

  const ext = resolveExtendedProfession(lower);
  if (ext.profession) entities.profession = ext.profession;

  const skillMatch = lower.match(
    /\b(ac\s*repair|appliance\s*repair|pest\s*control|mechanic|welder|mason|tailor|gardener|house\s*clean(?:ing|er)?|construction|wiring|pipe\s*fitting|leak\s*repair|painting|carpentry)\b/i
  );
  if (skillMatch) {
    entities.skill = skillMatch[1].replace(/\s+/g, ' ').trim();
  }

  const loc = parseLocationFromSpeech(text);
  if (loc.city) entities.city = loc.city;
  if (loc.state) entities.state = loc.state;
  if (loc.isAllIndia) entities.isAllIndia = true;

  if (
    !loc.city &&
    !loc.isAllIndia &&
    (/\b(?:local|near me|nearby|in my city|my selected city|my area)\b/i.test(lower) ||
      /(?:దగ్గర|స్థానిక|आस-पास|पास|स्थानीय|mere paas|naa daggara)/i.test(text))
  ) {
    entities.useSavedCity = true;
    entities.state = undefined;
  }

  for (const entry of LANGUAGE_NAME_MAP) {
    if (entry.rx.test(text) && !/\b(?:change|switch|speak|use)\s+(?:language\s+to\s+)?/i.test(lower)) {
      entities.languageFilter = entry.lang;
      break;
    }
  }

  const expMatch = lower.match(
    /(?:more than|over|at least|minimum|min|>)\s*(\d+)\s*(?:years?|yrs?)|(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:experience|exp)/i
  );
  if (expMatch) entities.minExperience = Number(expMatch[1] ?? expMatch[2]);

  const ratingMatch = lower.match(
    /(?:rated?|rating)\s*(?:above|over|at least|>=?)?\s*(\d(?:\.\d)?)\s*(?:\+|stars?|★)?/i
  );
  if (ratingMatch) entities.minRating = Number(ratingMatch[1]);

  const budgetMatch = lower.match(
    /(?:under|below|less than|max(?:imum)?|within|upto|up to|budget\s*(?:of)?)\s*(?:rs\.?|₹)?\s*(\d{2,6})\s*(?:rs\.?|₹|rupees?)?/i
  );
  if (budgetMatch) {
    const val = Number(budgetMatch[1]);
    if (/\bjobs?\b|kaam|pani|velai/i.test(lower)) {
      entities.budget = val;
    } else {
      entities.maxWage = val;
    }
  }

  if (/\b(?:today|aaj|eroju|innaiku)\b/i.test(lower)) entities.preferredDate = 'today';
  else if (/\b(?:tomorrow|kal|repu|naalai)\b/i.test(lower)) entities.preferredDate = 'tomorrow';
  else if (/\b(?:this week|weekend)\b/i.test(lower)) entities.preferredDate = 'this week';

  if (/\b(first|1st|पहला|మొదటి)\b/i.test(lower)) entities.ordinalIndex = 0;
  else if (/\b(second|2nd|दूसरा|రెండో)\b/i.test(lower)) entities.ordinalIndex = 1;
  else if (/\b(third|3rd|तीसरा|మూడో)\b/i.test(lower)) entities.ordinalIndex = 2;
  else if (/\b(fourth|4th)\b/i.test(lower)) entities.ordinalIndex = 3;

  if (/\b(him|her|his|that worker|this worker|those workers)\b/i.test(lower)) entities.pronounTarget = 'worker';
  else if (/\b(this job|that job|it)\b/i.test(lower) && /\bjob|apply|budget|pay|date\b/i.test(lower)) entities.pronounTarget = 'job';
  else if (/\b(my booking|this booking|that booking)\b/i.test(lower)) entities.pronounTarget = 'booking';
  else if (/\b(this application|my application)\b/i.test(lower)) entities.pronounTarget = 'application';
  else if (/\b(selected profile|my profile)\b/i.test(lower)) entities.pronounTarget = 'profile';

  if (/\b(pending|waiting)\b/i.test(lower)) entities.applicationStatus = 'pending';
  else if (/\b(accepted|approved|confirmed)\b/i.test(lower)) entities.applicationStatus = 'accepted';
  else if (/\b(declined|rejected|cancelled)\b/i.test(lower)) entities.applicationStatus = 'declined';

  if (/\bavailable|today|now\b/i.test(lower)) entities.availableOnly = true;

  const portFilter = lower.match(/\bportfolio\s+(?:for|about|with|on)\s+([a-z0-9\s-]{2,30})/i);
  if (portFilter) entities.portfolioFilter = portFilter[1].trim();

  return entities;
}

export const INTENT_REGISTRY: IntentDefinition[] = [
  // ---- GENERAL ----
  {
    intent: 'STOP_SPEECH',
    group: 'GENERAL',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'speech.stop',
    synonyms: ['stop', 'quiet', 'mute', 'be quiet'],
    patterns: [/^(?:stop|stop speaking|stop talking|quiet|mute|ఆపు|रुक जाओ|நிறுத்து|ನಿಲ್ಲಿಸಿ)$/i],
    weight: 0.99,
  },
  {
    intent: 'REPEAT',
    group: 'GENERAL',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'assistant.lastReply',
    synonyms: ['repeat', 'say again', 'pardon'],
    patterns: [/\b(repeat|say again|what did you say|come again)\b|మళ్ళీ|फिर से|மீண்டும்/i],
    weight: 0.96,
  },
  {
    intent: 'CANCEL_WORKFLOW',
    group: 'GENERAL',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'workflow.cancel',
    synonyms: ['cancel', 'never mind', 'abort'],
    patterns: [/^(?:cancel|never mind|stop this|no thanks|రద్దు|रद्द)$/i],
    weight: 0.95,
  },
  {
    intent: 'CONFIRM_ACTION',
    group: 'GENERAL',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'confirmation.accept',
    synonyms: ['yes', 'confirm', 'proceed', 'ok'],
    patterns: [/^(?:yes|yeah|yep|confirm|ok|okay|sure|proceed|do it|అవును|हाँ|हां|ஆமாம்|ಹೌದು)$/i],
    weight: 0.94,
  },
  {
    intent: 'REJECT_ACTION',
    group: 'GENERAL',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'confirmation.reject',
    synonyms: ['no', 'reject', 'decline'],
    patterns: [/^(?:no|nope|nah|don't|do not|వద్దు|नहीं|வேண்டாம்|ಬೇಡ)$/i],
    weight: 0.94,
  },

  // ---- LOCATION ----
  {
    intent: 'OPEN_MAP',
    group: 'LOCATION',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.workLocation.mapUrl',
    synonyms: ['open map', 'directions', 'navigate to work'],
    patterns: [/\b(open (?:the )?(?:workplace )?map|open (?:the )?location in maps|directions to work|navigate to work)\b/i],
    weight: 0.95,
  },
  {
    intent: 'SHARE_WORK_LOCATION',
    group: 'LOCATION',
    allowedRoles: ['customer'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.workLocation.share',
    synonyms: ['share work location', 'send address'],
    patterns: [/\b(share (?:the )?work(?:place)? location|send (?:the )?location to (?:the )?worker|share (?:the )?exact address)\b/i],
    weight: 0.94,
  },
  {
    intent: 'UPDATE_WORK_LOCATION',
    group: 'LOCATION',
    allowedRoles: ['customer'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.workLocation.update',
    synonyms: ['update work location', 'change work address'],
    patterns: [/\b(update (?:the )?work(?:place)? location|change (?:the )?work address)\b/i],
    weight: 0.93,
  },
  {
    intent: 'VIEW_WORK_LOCATION',
    group: 'LOCATION',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.workLocation.read',
    synonyms: ['where is my work', 'work address', 'where should i go'],
    patterns: [
      /\b(where am i supposed to go|where is my work|where should i go|read (?:the )?work address|show my work location|location status)\b/i,
      /(?:నేను ఎక్కడికి వెళ్ళాలి|పని ఎక్కడ ఉంది|मुझे कहाँ जाना है|काम कहाँ है)/,
    ],
    weight: 0.94,
  },

  // ---- ANALYTICS ----
  {
    intent: 'GET_PROFILE_VIEWS',
    group: 'ANALYTICS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'analytics.views',
    synonyms: ['profile views', 'who viewed my profile'],
    patterns: [/\b(how many (?:people )?viewed|profile views|search appearances|who viewed my profile)\b|ఎంతమంది చూశారు|कितने लोगों ने देखा/i],
    weight: 0.95,
  },
  {
    intent: 'COMPARE_PERIODS',
    group: 'ANALYTICS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'analytics.periodComparison',
    synonyms: ['compare periods', 'this month vs last month', 'trends'],
    patterns: [/\b(compare (?:this month|periods|my performance)|month over month|profile trends|my trends)\b/i],
    weight: 0.96,
  },
  {
    intent: 'GET_RATING',
    group: 'ANALYTICS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'analytics.rating',
    synonyms: ['my rating', 'stars', 'reviews'],
    patterns: [/\b(my rating|how many stars|average rating|show my rating|my reviews|review count|how many reviews)\b|నా రేటింగ్|मेरी रेटिंग|என் மதிப்பீடு/i],
    weight: 0.94,
  },
  {
    intent: 'SUGGEST_PROFILE_IMPROVEMENTS',
    group: 'ANALYTICS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'analytics.improvements',
    synonyms: ['improve profile', 'tips'],
    patterns: [/\b(how can i improve|what should i improve|improve my profile|suggestions)\b|ప్రొఫైల్ మెరుగుపరచ|प्रोफ़ाइल कैसे सुधारें/i],
    weight: 0.93,
  },
  {
    intent: 'VIEW_ANALYTICS',
    group: 'ANALYTICS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'analytics.summary',
    synonyms: ['analytics', 'performance', 'how is my profile doing'],
    patterns: [/\b(how is my profile doing|show my analytics|my analytics|analyse my profile|analyze my profile|profile activity)\b|నా ప్రొఫైల్ ఎలా ఉంది|मेरी प्रोफ़ाइल कैसी चल रही है/i],
    weight: 0.92,
  },

  // ---- PORTFOLIO ----
  {
    intent: 'COUNT_PORTFOLIO',
    group: 'PORTFOLIO',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'worker.portfolio.count',
    synonyms: ['how many portfolio', 'count portfolio'],
    patterns: [/\b(how many (?:portfolio|projects|completed work)|portfolio count)\b/i],
    weight: 0.94,
  },
  {
    intent: 'FILTER_PORTFOLIO',
    group: 'PORTFOLIO',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'worker.portfolio.filter',
    synonyms: ['filter portfolio'],
    patterns: [/\bfilter\s+(?:my\s+)?portfolio\b/i],
    weight: 0.93,
  },
  {
    intent: 'VIEW_PORTFOLIO',
    group: 'PORTFOLIO',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'worker.portfolio.list',
    synonyms: ['show portfolio', 'my portfolio'],
    patterns: [/\b(show|view|read)\s+(?:my\s+|his\s+|her\s+)?portfolio\b|\bmy completed work\b/i],
    weight: 0.9,
  },

  // ---- PROFILE ----
  {
    intent: 'PROFILE_COMPLETENESS',
    group: 'PROFILE',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'worker.completeness',
    synonyms: ['profile completeness', 'how complete is my profile'],
    patterns: [/\b(how complete is my profile|profile completeness|is my profile complete|profile preview|preview my profile)\b/i],
    weight: 0.94,
  },

  // ---- APPLICATIONS ----
  {
    intent: 'WITHDRAW_APPLICATION',
    group: 'APPLICATIONS',
    allowedRoles: ['worker'],
    requiresConfirmation: true,
    retrievalTarget: 'bookings.withdraw',
    synonyms: ['withdraw application', 'cancel application'],
    patterns: [/\b(withdraw|cancel)\s+(?:my\s+|this\s+)?application\b/i],
    weight: 0.94,
  },
  {
    intent: 'VIEW_PENDING_APPLICATIONS',
    group: 'APPLICATIONS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.pending',
    synonyms: ['pending applications'],
    patterns: [/\b(pending|waiting)\s+(?:job\s+)?applications?\b/i],
    weight: 0.94,
  },
  {
    intent: 'VIEW_ACCEPTED_APPLICATIONS',
    group: 'APPLICATIONS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.accepted',
    synonyms: ['accepted applications'],
    patterns: [/\b(accepted|approved|confirmed)\s+(?:job\s+)?applications?\b/i],
    weight: 0.94,
  },
  {
    intent: 'VIEW_DECLINED_APPLICATIONS',
    group: 'APPLICATIONS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.declined',
    synonyms: ['declined applications'],
    patterns: [/\b(declined|rejected)\s+(?:job\s+)?applications?\b/i],
    weight: 0.94,
  },
  {
    intent: 'GET_APPLICATION_COUNT',
    group: 'APPLICATIONS',
    allowedRoles: ['worker'],
    requiresConfirmation: false,
    retrievalTarget: 'bookings.count',
    synonyms: ['how many applications', 'application status', 'view applications'],
    patterns: [/\b(how many (?:jobs (?:did i|have i) appl|applications)|my applications|application status|view applications)\b|దరఖాస్తులు|आवेदन/i],
    weight: 0.91,
  },

  // ---- SEARCH (JOBS & WORKERS) ----
  {
    intent: 'FIND_JOBS_BY_BUDGET',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchJobs.budget',
    synonyms: ['jobs under', 'jobs by budget'],
    patterns: [/\b(?:find|show|search|get)\b.*\bjobs?\b.*\b(?:under|below|less than|within|budget|rs|₹|rupees?)\b/i],
    weight: 0.92,
  },
  {
    intent: 'FIND_JOBS_BY_DATE',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchJobs.date',
    synonyms: ['jobs today', 'jobs tomorrow'],
    patterns: [/\b(?:find|show|search|get)\b.*\bjobs?\b.*\b(?:today|tomorrow|this week|aaj|repu|eroju)\b/i],
    weight: 0.91,
  },
  {
    intent: 'FIND_WORKERS_BY_LANGUAGE',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchWorkers.language',
    synonyms: ['workers speaking'],
    patterns: [/\b(?:find|show|search|get)\b.*\b(?:telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu)\s*(?:speaking)?\b/i],
    weight: 0.91,
  },
  {
    intent: 'FIND_WORKERS_BY_RATING',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchWorkers.rating',
    synonyms: ['rated above', 'highest rated'],
    patterns: [/\b(?:find|show|search|get)\b.*\b(?:workers?|electricians?|plumbers?|painters?|carpenters?)\b.*\b(?:rated?|rating|stars?|★)\b/i],
    weight: 0.91,
  },
  {
    intent: 'FIND_WORKERS_BY_PRICE',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchWorkers.price',
    synonyms: ['workers under', 'cheapest'],
    patterns: [/\b(?:find|show|search|get)\b.*\b(?:workers?|electricians?|plumbers?|painters?|carpenters?)\b.*\b(?:under|below|cheapest|rupees?|₹|rs)\b/i],
    weight: 0.91,
  },
  {
    intent: 'FIND_WORKERS',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchWorkers',
    synonyms: ['find workers', 'dikhao', 'chupinchu'],
    patterns: [
      /\b(?:find|show|search|get|dikhao|chupinchu|kaattu|torisi|need|want)\b.*\b(?:workers?|electricians?|plumbers?|painters?|carpenters?|decorators?|helpers?|mechanics?|technicians?|welders?|tailors?|gardeners?)\b/i,
      /\b(?:workers?|electricians?|plumbers?|painters?|carpenters?|decorators?|helpers?|mechanics?|technicians?|welders?|tailors?|gardeners?)\b.*\b(?:dikhao|chupinchu|kaattu|torisi|chahiye|kaavali|kavali|venum|beku|hava|chai|joie|chahida)\b/i,
      /(?:పనివారు|పనివారిని|कामगार|தொழிலாளர்கள்|ಕಾರ್ಮಿಕರು|തൊഴിലാളികൾ|কর্মী|कामगार|કારીગરો|ਕਾਮੇ|कାରିଗର|কৰ্মী|کاریگر|కావాలి|चाहिए|வேண்டும்|ಬೇಕು|വേണം|चाय|हवा|જોઈએ|ਚਾਹੀਦਾ)/,
    ],
    weight: 0.85,
  },
  {
    intent: 'FIND_JOBS',
    group: 'SEARCH',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'store.searchJobs',
    synonyms: ['find jobs', 'kaam dikhao', 'pani chupinchu'],
    patterns: [
      /\b(?:find|show|search|get|dikhao|chupinchu|kaattu|torisi)\b.*\b(?:jobs?|work|kaam|pani|velai|kelasa)\b/i,
      /\b(?:jobs?|work|kaam|pani|velai|kelasa)\b.*\b(?:dikhao|chupinchu|kaattu|chahiye|kaavali|kavali|venum|beku|undi|unda|hai|irukku|ide)\b/i,
      /(?:పనులు|ఉద్యోగాలు|काम|வேலை|ಕೆಲಸ|ജോലി|কাজ|कामे|કામ|ਕੰਮ|କାମ|কাম|کام)/,
    ],
    weight: 0.85,
  },

  // ---- HIRING ----
  {
    intent: 'COMPARE_WORKERS',
    group: 'HIRING',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'engine.compareTwoWorkers',
    synonyms: ['compare workers', 'which one is better'],
    patterns: [/\b(compare|which one is (?:better|more suitable|cheaper|higher rated)|difference between)\b/i],
    weight: 0.94,
  },
  {
    intent: 'HIRE_WORKER',
    group: 'HIRING',
    allowedRoles: ['customer'],
    requiresConfirmation: true,
    retrievalTarget: 'engine.createBooking',
    synonyms: ['hire', 'book worker'],
    patterns: [/\b(hire|book)\s+(?:him|her|this worker|the first|the second)\b/i],
    weight: 0.92,
  },

  // ---- SETTINGS ----
  {
    intent: 'CHANGE_LANGUAGE',
    group: 'SETTINGS',
    allowedRoles: ['any'],
    requiresConfirmation: false,
    retrievalTarget: 'i18n.setLanguage',
    synonyms: ['change language', 'speak in'],
    patterns: [/\b(change|switch|speak|use)\b.*?\b(language|telugu|hindi|tamil|kannada|malayalam|bengali|marathi|gujarati|punjabi|odia|assamese|urdu|english)\b/i],
    weight: 0.93,
  },
];

const FALLBACK_UNKNOWN: IntentDefinition = {
  intent: 'UNKNOWN_INTENT',
  group: 'GENERAL',
  allowedRoles: ['any'],
  requiresConfirmation: false,
  retrievalTarget: 'none',
  synonyms: [],
  patterns: [],
  weight: 0,
};

export function resolveIntentFromRegistry(rawText: string): IntentResolution {
  const entities = extractEntities(rawText);
  const text = rawText.trim();
  if (!text) {
    return {
      intent: 'UNKNOWN_INTENT',
      group: 'GENERAL',
      confidence: 0,
      entities,
      definition: FALLBACK_UNKNOWN,
    };
  }

  let best: IntentDefinition = FALLBACK_UNKNOWN;
  let bestScore = 0;

  for (const def of INTENT_REGISTRY) {
    for (const rx of def.patterns) {
      if (rx.test(text) && def.weight > bestScore) {
        best = def;
        bestScore = def.weight;
        break;
      }
    }
  }

  return {
    intent: best.intent,
    group: best.group,
    confidence: bestScore,
    entities,
    definition: best,
  };
}
