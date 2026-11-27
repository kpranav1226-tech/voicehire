// ============================================================
// VoiceHire — Constrained Generative UI Schema Types
// Modeled after awesome-generative-ui Component & Query Registries
// ============================================================

import type { Profession, Language, Job, Worker, Booking, MatchResult } from '../types/index.ts';

export type GenUIIntent =
  | 'post_job'
  | 'find_worker'
  | 'register_worker'
  | 'find_work'
  | 'check_bookings';

export type QueryRegistryName =
  | 'searchWorkers'
  | 'matchWorkersToJob'
  | 'matchJobsToWorker'
  | 'getOpenJobs'
  | 'getBookings';

export type ComponentRegistryName =
  | 'intent_summary'
  | 'clarification_chips'
  | 'job_draft'
  | 'worker_reg_draft'
  | 'matched_workers'
  | 'worker_directory'
  | 'open_jobs'
  | 'booking_list';

export interface ExtractedEntities {
  profession?: Profession;
  location?: string;
  budget?: number;
  dailyWage?: number;
  yearsExperience?: number;
  preferredDate?: string;
  materialsProvided?: boolean;
  languages?: Language[];
  name?: string;
  phone?: string;
  skills?: string[];
}

export interface ClarificationChipGroup {
  slot: 'profession' | 'location' | 'budget' | 'preferredDate';
  label: string;
  options: { label: string; appendText: string }[];
}

export type GenUIBlock =
  | {
      id: string;
      component: 'intent_summary';
      props: {
        intent: GenUIIntent;
        headline: string;
        entities: ExtractedEntities;
      };
    }
  | {
      id: string;
      component: 'clarification_chips';
      props: {
        groups: ClarificationChipGroup[];
      };
    }
  | {
      id: string;
      component: 'job_draft';
      props: {
        draft: {
          title: string;
          category: Profession | '';
          description: string;
          location: string;
          preferredDate: string;
          budget: number;
          materialsProvided: boolean;
        };
      };
    }
  | {
      id: string;
      component: 'worker_reg_draft';
      props: {
        draft: {
          name: string;
          phone: string;
          profession: Profession | '';
          skills: string[];
          yearsExperience: number;
          location: string;
          minimumWage: number;
          languages: Language[];
          introduction: string;
        };
      };
    }
  | {
      id: string;
      component: 'matched_workers';
      queryRef: 'matchWorkersToJob';
      props: {
        title: string;
        matches: MatchResult[];
        workers: Worker[];
        syntheticJob: Job;
      };
    }
  | {
      id: string;
      component: 'worker_directory';
      queryRef: 'searchWorkers';
      props: {
        title: string;
        workers: Worker[];
      };
    }
  | {
      id: string;
      component: 'open_jobs';
      queryRef: 'matchJobsToWorker' | 'getOpenJobs';
      props: {
        title: string;
        jobs: Job[];
        matchScores: Record<string, number>;
      };
    }
  | {
      id: string;
      component: 'booking_list';
      queryRef: 'getBookings';
      props: {
        title: string;
        bookings: Booking[];
      };
    };

export interface GenUISurfaceSpec {
  utterance: string;
  intent: GenUIIntent;
  queriesExecuted: QueryRegistryName[];
  entities: ExtractedEntities;
  blocks: GenUIBlock[];
}
