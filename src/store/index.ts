// ============================================================
// VoiceHire — localStorage Persistence Store
// ============================================================

import type { Worker, Job, Booking, Customer, Language } from '../types/index.ts';
import { DEMO_WORKERS, DEMO_JOBS, DEMO_BOOKINGS, DEMO_CUSTOMERS } from '../data/demo.ts';
import type { SavedUserLocation } from '../engine/location.ts';
import { findStateForCity } from '../data/indiaLocations.ts';

const STORAGE_KEYS = {
  workers: 'voicehire_workers',
  jobs: 'voicehire_jobs',
  bookings: 'voicehire_bookings',
  customers: 'voicehire_customers',
  currentUser: 'voicehire_current_user',
  onboardingSkipped: 'voicehire_onboarding_skipped',
  userLocation: 'voicehire_user_location',
} as const;

function loadFromStorage<T>(key: string, fallback: T[]): T[] {
  if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T[];
    }
  } catch {
    // corrupted data — reset
    if (typeof localStorage.removeItem === 'function') {
      localStorage.removeItem(key);
    }
  }
  return fallback;
}

function saveToStorage<T>(key: string, data: T[]): void {
  if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') {
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    console.warn('VoiceHire: Failed to save to localStorage');
  }
}

// ---- Workers ----

export function getWorkers(): Worker[] {
  const stored = loadFromStorage<Worker>(STORAGE_KEYS.workers, DEMO_WORKERS);
  if (stored === DEMO_WORKERS) return DEMO_WORKERS;

  const realWorkers = stored.filter((w) => !w.isDemo);
  const storedDemoById = new Map(stored.filter((w) => w.isDemo).map((w) => [w.id, w]));
  const needsSync =
    storedDemoById.size !== DEMO_WORKERS.length ||
    DEMO_WORKERS.some((dw) => !storedDemoById.has(dw.id) || !(storedDemoById.get(dw.id)?.portfolio?.length));

  if (!needsSync) return stored;

  const syncedDemos = DEMO_WORKERS.map((dw) => {
    const existing = storedDemoById.get(dw.id);
    if (!existing) return dw;
    return {
      ...dw,
      ...existing,
      city: dw.city,
      state: dw.state,
      portfolio: existing.portfolio && existing.portfolio.length > 0 ? existing.portfolio : dw.portfolio,
    };
  });

  const merged = [...realWorkers, ...syncedDemos];
  saveToStorage(STORAGE_KEYS.workers, merged);
  return merged;
}

export function getWorkerById(id: string): Worker | undefined {
  return getWorkers().find((w) => w.id === id);
}

export function saveWorker(worker: Worker): void {
  const workers = getWorkers();
  const idx = workers.findIndex((w) => w.id === worker.id);
  if (idx >= 0) {
    workers[idx] = worker;
  } else {
    workers.push(worker);
  }
  saveToStorage(STORAGE_KEYS.workers, workers);
}

export function searchWorkers(query: string, filters?: {
  profession?: string;
  skill?: string;
  location?: string;
  city?: string;
  state?: string;
  scope?: 'local' | 'state' | 'india';
  availability?: string;
  language?: Language;
  minRating?: number;
  minExperience?: number;
  maxWage?: number;
}): Worker[] {
  let results = getWorkers();
  const q = query.toLowerCase().trim();

  if (q) {
    results = results.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.profession.toLowerCase().includes(q) ||
        w.skills.some((s) => s.toLowerCase().includes(q)) ||
        w.location.toLowerCase().includes(q) ||
        (w.city?.toLowerCase().includes(q) ?? false) ||
        (w.state?.toLowerCase().includes(q) ?? false)
    );
  }

  if (filters?.profession) {
    results = results.filter((w) => w.profession === filters.profession);
  }

  if (filters?.skill) {
    const sk = filters.skill.toLowerCase();
    results = results.filter((w) =>
      w.skills.some((s) => s.toLowerCase().includes(sk) || sk.includes(s.toLowerCase()))
    );
  }

  if (filters?.scope !== 'india') {
    if (filters?.city) {
      const c = filters.city.toLowerCase();
      results = results.filter(
        (w) =>
          (w.city?.toLowerCase().includes(c) ?? false) ||
          w.location.toLowerCase().includes(c)
      );
    } else if (filters?.state) {
      const s = filters.state.toLowerCase();
      results = results.filter((w) => {
        const wState = w.state ?? findStateForCity(w.city ?? w.location);
        return wState?.toLowerCase().includes(s) ?? false;
      });
    } else if (filters?.location) {
      const l = filters.location.toLowerCase();
      results = results.filter(
        (w) =>
          w.location.toLowerCase().includes(l) ||
          (w.city?.toLowerCase().includes(l) ?? false) ||
          (w.state?.toLowerCase().includes(l) ?? false)
      );
    }
  }

  if (filters?.availability) {
    results = results.filter((w) => w.availability === filters.availability);
  }
  if (filters?.language) {
    results = results.filter((w) => w.languages.includes(filters.language!));
  }
  if (filters?.minRating) {
    results = results.filter((w) => w.rating >= filters.minRating!);
  }
  if (filters?.minExperience) {
    results = results.filter((w) => w.yearsExperience >= filters.minExperience!);
  }
  if (filters?.maxWage) {
    results = results.filter((w) => w.minimumWage <= filters.maxWage!);
  }

  return results;
}

export function searchJobs(query: string, filters?: {
  profession?: string;
  location?: string;
  city?: string;
  state?: string;
  scope?: 'local' | 'state' | 'india';
}): Job[] {
  let results = getOpenJobs();
  const q = query.toLowerCase().trim();

  if (q) {
    results = results.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.description.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q) ||
        (j.city?.toLowerCase().includes(q) ?? false) ||
        (j.state?.toLowerCase().includes(q) ?? false)
    );
  }

  if (filters?.profession) {
    results = results.filter((j) => j.category === filters.profession);
  }

  if (filters?.scope !== 'india') {
    if (filters?.city) {
      const c = filters.city.toLowerCase();
      results = results.filter(
        (j) =>
          (j.city?.toLowerCase().includes(c) ?? false) ||
          j.location.toLowerCase().includes(c)
      );
    } else if (filters?.state) {
      const s = filters.state.toLowerCase();
      results = results.filter((j) => {
        const jState = j.state ?? findStateForCity(j.city ?? j.location);
        return jState?.toLowerCase().includes(s) ?? false;
      });
    } else if (filters?.location) {
      const l = filters.location.toLowerCase();
      results = results.filter(
        (j) =>
          j.location.toLowerCase().includes(l) ||
          (j.city?.toLowerCase().includes(l) ?? false) ||
          (j.state?.toLowerCase().includes(l) ?? false)
      );
    }
  }

  return results;
}

// ---- Jobs ----

export function getJobs(): Job[] {
  return loadFromStorage<Job>(STORAGE_KEYS.jobs, DEMO_JOBS);
}

export function getJobById(id: string): Job | undefined {
  return getJobs().find((j) => j.id === id);
}

export function saveJob(job: Job): void {
  const jobs = getJobs();
  const idx = jobs.findIndex((j) => j.id === job.id);
  if (idx >= 0) {
    jobs[idx] = job;
  } else {
    jobs.push(job);
  }
  saveToStorage(STORAGE_KEYS.jobs, jobs);
}

export function getOpenJobs(): Job[] {
  return getJobs().filter((j) => j.status === 'open');
}

// ---- Bookings ----

export function getBookings(): Booking[] {
  return loadFromStorage<Booking>(STORAGE_KEYS.bookings, DEMO_BOOKINGS);
}

export function getBookingById(id: string): Booking | undefined {
  return getBookings().find((b) => b.id === id);
}

export function saveBooking(booking: Booking): void {
  const bookings = getBookings();
  const idx = bookings.findIndex((b) => b.id === booking.id);
  if (idx >= 0) {
    bookings[idx] = booking;
  } else {
    bookings.push(booking);
  }
  saveToStorage(STORAGE_KEYS.bookings, bookings);
}

export function getBookingsForWorker(workerId: string): Booking[] {
  return getBookings().filter((b) => b.workerId === workerId);
}

export function getBookingsForCustomer(customerId: string): Booking[] {
  return getBookings().filter((b) => b.customerId === customerId);
}

// ---- Customers ----

export function getCustomers(): Customer[] {
  return loadFromStorage<Customer>(STORAGE_KEYS.customers, DEMO_CUSTOMERS);
}

export function saveCustomer(customer: Customer): void {
  const customers = getCustomers();
  const idx = customers.findIndex((c) => c.id === customer.id);
  if (idx >= 0) {
    customers[idx] = customer;
  } else {
    customers.push(customer);
  }
  saveToStorage(STORAGE_KEYS.customers, customers);
}

// ---- Current User ----

export type UserRole = 'worker' | 'customer';

export interface CurrentUser {
  id: string;
  role: UserRole;
  name: string;
}

export function getCurrentUser(): CurrentUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.currentUser);
    if (raw) return JSON.parse(raw) as CurrentUser;
  } catch {
    // ignore
  }
  return null;
}

export function setCurrentUser(user: CurrentUser | null): void {
  if (user) {
    localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEYS.currentUser);
  }
}

export function isOnboardingSkipped(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.onboardingSkipped) === 'true';
  } catch {
    return false;
  }
}

export function setOnboardingSkipped(skipped: boolean): void {
  try {
    if (skipped) {
      localStorage.setItem(STORAGE_KEYS.onboardingSkipped, 'true');
    } else {
      localStorage.removeItem(STORAGE_KEYS.onboardingSkipped);
    }
  } catch {
    // ignore
  }
}

// ---- User Location ----

const DEFAULT_SAVED_LOCATION: SavedUserLocation = {
  source: 'none',
  scope: 'india',
};

export function getSavedLocation(): SavedUserLocation {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.userLocation);
    if (raw) return JSON.parse(raw) as SavedUserLocation;
  } catch {
    // ignore
  }
  return DEFAULT_SAVED_LOCATION;
}

export function saveUserLocation(loc: SavedUserLocation): void {
  try {
    localStorage.setItem(STORAGE_KEYS.userLocation, JSON.stringify(loc));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('voicehire:location-updated', { detail: loc }));
    }
  } catch {
    // ignore
  }
}

// ---- Demo Safety ----

export function isDemoRecord(record: { isDemo?: boolean } | null | undefined): boolean {
  return Boolean(record?.isDemo);
}

// ---- Utilities ----

export function generateId(prefix: string): string {
  return `${prefix}${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function resetDemoData(): void {
  saveToStorage(STORAGE_KEYS.workers, DEMO_WORKERS);
  saveToStorage(STORAGE_KEYS.jobs, DEMO_JOBS);
  saveToStorage(STORAGE_KEYS.bookings, DEMO_BOOKINGS);
  saveToStorage(STORAGE_KEYS.customers, DEMO_CUSTOMERS);
}
