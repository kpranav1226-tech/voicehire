// ============================================================
// VoiceHire — Allow-listed Query Registry
// Prevents unvalidated data access in generative UI surfaces
// ============================================================

import {
  searchWorkers,
  getWorkers,
  getOpenJobs,
  getBookings,
} from '../store/index.ts';
import { matchWorkersToJob, matchJobsToWorker } from '../engine/matching.ts';
import type { Job, Worker, Booking, MatchResult } from '../types/index.ts';

export const QueryRegistry = {
  searchWorkers(query: string, filters?: {
    profession?: string;
    location?: string;
    availability?: string;
    maxWage?: number;
  }): Worker[] {
    return searchWorkers(query, filters);
  },

  matchWorkersToJob(job: Job): { matches: MatchResult[]; workers: Worker[] } {
    const workers = getWorkers();
    return {
      matches: matchWorkersToJob(job, workers),
      workers,
    };
  },

  matchJobsToWorker(worker: Worker): { jobs: Job[]; matchScores: Record<string, number> } {
    const jobs = getOpenJobs();
    const results = matchJobsToWorker(worker, jobs);
    const matchScores: Record<string, number> = {};
    for (const r of results) {
      matchScores[r.workerId] = r.score;
    }
    const sorted = [...jobs].sort((a, b) => (matchScores[b.id] ?? 0) - (matchScores[a.id] ?? 0));
    return { jobs: sorted, matchScores };
  },

  getOpenJobs(category?: string): Job[] {
    const jobs = getOpenJobs();
    return category ? jobs.filter((j) => j.category === category) : jobs;
  },

  getBookings(): Booking[] {
    return getBookings();
  },
} as const;
