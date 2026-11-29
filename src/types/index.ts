// ============================================================
// VoiceHire — Core Type Definitions
// ============================================================

export type Profession =
  | 'electrician'
  | 'plumber'
  | 'painter'
  | 'carpenter'
  | 'decorator'
  | 'household_helper';

export const PROFESSION_LABELS: Record<Profession, string> = {
  electrician: 'Electrician',
  plumber: 'Plumber',
  painter: 'Painter',
  carpenter: 'Carpenter',
  decorator: 'Decorator',
  household_helper: 'Household Helper',
};

export type Language =
  | 'telugu'
  | 'hindi'
  | 'tamil'
  | 'kannada'
  | 'malayalam'
  | 'bengali'
  | 'marathi'
  | 'gujarati'
  | 'punjabi'
  | 'odia'
  | 'assamese'
  | 'urdu'
  | 'english';

export const LANGUAGE_LABELS: Record<Language, string> = {
  telugu: 'తెలుగు (Telugu)',
  hindi: 'हिन्दी (Hindi)',
  tamil: 'தமிழ் (Tamil)',
  kannada: 'ಕನ್ನಡ (Kannada)',
  malayalam: 'മലയാളം (Malayalam)',
  bengali: 'বাংলা (Bengali)',
  marathi: 'मराठी (Marathi)',
  gujarati: 'ગુજરાતી (Gujarati)',
  punjabi: 'ਪੰਜਾਬੀ (Punjabi)',
  odia: 'ଓଡ଼ିଆ (Odia)',
  assamese: 'অসমীয়া (Assamese)',
  urdu: 'اردو (Urdu)',
  english: 'English',
};

export type Availability = 'available' | 'busy' | 'unavailable';

export interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  category: Profession;
  photoUrls: string[];
  completionPeriod?: string;
  location?: string;
  skills: string[];
  projectSize?: string;
  createdAt: string;
  isDemo: boolean;
}

export interface WorkLocation {
  address: string;
  city: string;
  state: string;
  area?: string;
  landmark?: string;
  postalCode?: string;
  lat?: number;
  lng?: number;
  sharedAt: string;
  updatedAt?: string;
  sharedByCustomerId: string;
}

export interface Worker {
  id: string;
  name: string;
  phone: string;
  profession: Profession;
  skills: string[];
  yearsExperience: number;
  location: string;
  city?: string;
  state?: string;
  serviceRadius: number; // in km
  minimumWage: number; // daily rate in INR
  availability: Availability;
  languages: Language[];
  introduction: string;
  profilePhotoUrl?: string;
  portfolio?: PortfolioItem[];
  voiceIntroUrl?: string; // base64 or blob url for demo
  rating: number;
  totalJobs: number;
  joinedDate: string;
  sourceLanguage?: Language;
  isDemo: boolean;
}

export type BookingStatus =
  | 'posted'
  | 'worker_selected'
  | 'worker_accepted'
  | 'scope_confirmed'
  | 'booking_confirmed'
  | 'work_started'
  | 'work_completed'
  | 'completion_confirmed';

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  posted: 'Job Posted',
  worker_selected: 'Worker Selected',
  worker_accepted: 'Worker Accepted',
  scope_confirmed: 'Scope & Price Confirmed',
  booking_confirmed: 'Booking Confirmed',
  work_started: 'Work Started',
  work_completed: 'Work Completed',
  completion_confirmed: 'Completed & Confirmed',
};

export const BOOKING_STATUS_ORDER: BookingStatus[] = [
  'posted',
  'worker_selected',
  'worker_accepted',
  'scope_confirmed',
  'booking_confirmed',
  'work_started',
  'work_completed',
  'completion_confirmed',
];

export interface Job {
  id: string;
  customerId: string;
  title: string;
  category: Profession;
  description: string;
  location: string;
  city?: string;
  state?: string;
  preferredDate: string;
  budget: number;
  paymentType?: 'per_job' | 'per_day' | 'hourly';
  materialsProvided: boolean;
  requirements: string;
  status: 'open' | 'assigned' | 'completed' | 'cancelled';
  createdAt: string;
  sourceLanguage?: Language;
  isDemo: boolean;
}

export interface Booking {
  id: string;
  jobId: string;
  workerId: string;
  customerId: string;
  status: BookingStatus;
  agreedPrice?: number;
  agreedScope?: string;
  confirmedDate?: string;
  startedAt?: string;
  completedAt?: string;
  workLocation?: WorkLocation;
  feedback?: {
    rating: number;
    comment: string;
  };
  createdAt: string;
  sourceLanguage?: Language;
  isDemo: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  location: string;
  city?: string;
  state?: string;
  sourceLanguage?: Language;
  isDemo: boolean;
}

export interface MatchResult {
  workerId: string;
  score: number;
  reasons: MatchReason[];
}

export interface MatchReason {
  factor: string;
  label: string;
  score: number;
  detail: string;
}

// Valid state transitions for booking
export const VALID_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  posted: ['worker_selected'],
  worker_selected: ['worker_accepted', 'posted'], // can go back if worker declines
  worker_accepted: ['scope_confirmed'],
  scope_confirmed: ['booking_confirmed'],
  booking_confirmed: ['work_started'],
  work_started: ['work_completed'],
  work_completed: ['completion_confirmed'],
  completion_confirmed: [],
};
