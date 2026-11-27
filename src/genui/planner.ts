// ============================================================
// VoiceHire — Constrained Generative UI Intent Planner
// Reuses the modular speechParser for cautious extraction
// ============================================================

import type { Profession, Job } from '../types/index.ts';
import { PROFESSION_LABELS } from '../types/index.ts';
import type {
  GenUIIntent,
  GenUIBlock,
  GenUISurfaceSpec,
  ExtractedEntities,
  ClarificationChipGroup,
  QueryRegistryName,
} from './types.ts';
import { QueryRegistry } from './queries.ts';
import { getWorkers, getCurrentUser, getWorkerById } from '../store/index.ts';
import {
  KNOWN_LOCALITIES,
  formatISODate,
  parseCustomerJobSpeech,
  parseWorkerJobSearchSpeech,
  parseWorkerProfileSpeech,
} from '../engine/speechParser.ts';

export function extractEntitiesFromText(text: string): ExtractedEntities {
  const jobParsed = parseCustomerJobSpeech(text);
  const workerParsed = parseWorkerProfileSpeech(text);

  const entities: ExtractedEntities = {};
  if (jobParsed.category || workerParsed.profession) {
    entities.profession = (jobParsed.category || workerParsed.profession) as Profession;
  }
  if (jobParsed.location || workerParsed.location) {
    entities.location = jobParsed.location || workerParsed.location;
  }
  if (jobParsed.budget) {
    const num = Number(jobParsed.budget);
    if (/per\s*day|\/\s*day|daily|wage|minimum/i.test(text)) {
      entities.dailyWage = num;
    } else {
      entities.budget = num;
    }
  } else if (workerParsed.minimumWage !== undefined) {
    entities.dailyWage = workerParsed.minimumWage;
  }
  if (workerParsed.yearsExperience !== undefined) {
    entities.yearsExperience = workerParsed.yearsExperience;
  }
  if (jobParsed.preferredDate) {
    entities.preferredDate = jobParsed.preferredDate;
  }
  if (jobParsed.materialsProvided !== null) {
    entities.materialsProvided = jobParsed.materialsProvided;
  }
  if (workerParsed.languages.length > 0) {
    entities.languages = workerParsed.languages;
  }
  if (workerParsed.name) {
    entities.name = workerParsed.name;
  }
  if (workerParsed.phone) {
    entities.phone = workerParsed.phone;
  }
  if (workerParsed.skills.length > 0) {
    entities.skills = workerParsed.skills;
  }
  return entities;
}

export function detectIntent(text: string, entities: ExtractedEntities): GenUIIntent {
  const lower = text.toLowerCase();

  if (/\b(booking|bookings|status|schedule|confirmed|progress)\b/.test(lower)) {
    return 'check_bookings';
  }
  if (/\b(i am a|i'm a|my name is|register me|years? experience|daily rate|per day|i speak)\b/.test(lower) || entities.yearsExperience !== undefined || entities.dailyWage !== undefined) {
    if (/\b(find work|looking for work|open jobs|available jobs)\b/.test(lower)) {
      return 'find_work';
    }
    return 'register_worker';
  }
  if (/\b(find work|open jobs|looking for work|jobs near|work available)\b/.test(lower)) {
    return 'find_work';
  }
  if (/\b(browse|show workers|list workers|available workers|who is available|search workers)\b/.test(lower)) {
    return 'find_worker';
  }
  if (/\b(need|fix|repair|install|renovat|paint|wire|clean|post|book|want|hire)\b/.test(lower) || entities.budget !== undefined || entities.preferredDate !== undefined) {
    return 'post_job';
  }
  return entities.profession ? 'find_worker' : 'post_job';
}

function buildClarificationGroups(
  intent: GenUIIntent,
  entities: ExtractedEntities
): ClarificationChipGroup[] {
  const groups: ClarificationChipGroup[] = [];

  if (intent === 'post_job' || intent === 'find_worker') {
    if (!entities.profession) {
      groups.push({
        slot: 'profession',
        label: 'Which trade do you need?',
        options: (Object.entries(PROFESSION_LABELS) as [Profession, string][]).map(([k, label]) => ({
          label,
          appendText: `${k.replace('_', ' ')}`,
        })),
      });
    }
    if (!entities.location) {
      groups.push({
        slot: 'location',
        label: 'Select locality in Chittoor',
        options: KNOWN_LOCALITIES.map((loc) => ({
          label: loc,
          appendText: `in ${loc}`,
        })),
      });
    }
    if (intent === 'post_job' && !entities.budget) {
      groups.push({
        slot: 'budget',
        label: 'Estimated budget',
        options: [
          { label: '₹1,500', appendText: 'budget 1500 rupees' },
          { label: '₹5,000', appendText: 'budget 5000 rupees' },
          { label: '₹12,000', appendText: 'budget 12000 rupees' },
        ],
      });
    }
    if (intent === 'post_job' && !entities.preferredDate) {
      groups.push({
        slot: 'preferredDate',
        label: 'When do you need this done?',
        options: [
          { label: 'Today', appendText: 'today' },
          { label: 'Tomorrow', appendText: 'tomorrow' },
          { label: 'This Weekend', appendText: 'this weekend' },
        ],
      });
    }
  }

  return groups;
}

export function parseUtteranceToGenUI(utterance: string): GenUISurfaceSpec {
  const entities = extractEntitiesFromText(utterance);
  const intent = detectIntent(utterance, entities);
  const queriesExecuted: QueryRegistryName[] = [];
  const blocks: GenUIBlock[] = [];

  const headlineMap: Record<GenUIIntent, string> = {
    post_job: 'Generated Job Request & Local Worker Matches',
    find_worker: 'Filtered Local Worker Directory',
    register_worker: 'Generated Worker Profile Draft',
    find_work: 'Matched Open Jobs for Your Trade',
    check_bookings: 'Active & Recent Bookings',
  };

  blocks.push({
    id: 'b_summary',
    component: 'intent_summary',
    props: {
      intent,
      headline: headlineMap[intent],
      entities,
    },
  });

  const clarifications = buildClarificationGroups(intent, entities);
  if (clarifications.length > 0) {
    blocks.push({
      id: 'b_clarify',
      component: 'clarification_chips',
      props: { groups: clarifications },
    });
  }

  if (intent === 'post_job') {
    const parsed = parseCustomerJobSpeech(utterance);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const draft: {
      title: string;
      category: Profession | '';
      description: string;
      location: string;
      preferredDate: string;
      budget: number;
      materialsProvided: boolean;
    } = {
      title: parsed.title || 'Local Skilled Work Request',
      category: parsed.category,
      description: parsed.description,
      location: parsed.location || 'Chittoor Town',
      preferredDate: parsed.preferredDate || formatISODate(tomorrow),
      budget: parsed.budget ? Number(parsed.budget) : 0,
      materialsProvided: parsed.materialsProvided ?? false,
    };

    blocks.push({
      id: 'b_job_draft',
      component: 'job_draft',
      props: { draft },
    });

    const syntheticJob: Job = {
      id: 'genui_preview',
      customerId: getCurrentUser()?.id ?? 'c1',
      title: draft.title,
      category: (draft.category || 'electrician') as Profession,
      description: draft.description,
      location: draft.location,
      preferredDate: draft.preferredDate,
      budget: draft.budget,
      materialsProvided: draft.materialsProvided,
      requirements: parsed.requirements,
      status: 'open',
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    const { matches, workers } = QueryRegistry.matchWorkersToJob(syntheticJob);
    queriesExecuted.push('matchWorkersToJob');

    blocks.push({
      id: 'b_matches',
      component: 'matched_workers',
      queryRef: 'matchWorkersToJob',
      props: {
        title: `Top Local Matches in ${draft.location}`,
        matches: matches.slice(0, 4),
        workers,
        syntheticJob,
      },
    });
  } else if (intent === 'find_worker') {
    const workers = QueryRegistry.searchWorkers('', {
      profession: entities.profession,
      location: entities.location,
      maxWage: entities.budget,
    });
    queriesExecuted.push('searchWorkers');

    blocks.push({
      id: 'b_directory',
      component: 'worker_directory',
      queryRef: 'searchWorkers',
      props: {
        title: `${workers.length} Matching Worker${workers.length !== 1 ? 's' : ''}`,
        workers,
      },
    });
  } else if (intent === 'register_worker') {
    const wp = parseWorkerProfileSpeech(utterance);
    blocks.push({
      id: 'b_worker_draft',
      component: 'worker_reg_draft',
      props: {
        draft: {
          name: wp.name ?? '',
          phone: wp.phone ?? '',
          profession: wp.profession ?? '',
          skills: wp.skills,
          yearsExperience: wp.yearsExperience ?? 1,
          location: wp.location ?? 'Chittoor Town',
          minimumWage: wp.minimumWage ?? 700,
          languages: wp.languages.length > 0 ? wp.languages : ['telugu'],
          introduction: utterance.trim(),
        },
      },
    });
  } else if (intent === 'find_work') {
    const searchParsed = parseWorkerJobSearchSpeech(utterance);
    const currentUser = getCurrentUser();
    const activeWorker =
      (currentUser?.role === 'worker' ? getWorkerById(currentUser.id) : undefined) ??
      getWorkers().find((w) => !searchParsed.profession || w.profession === searchParsed.profession) ??
      getWorkers()[0];

    if (activeWorker) {
      const { jobs, matchScores } = QueryRegistry.matchJobsToWorker(activeWorker);
      queriesExecuted.push('matchJobsToWorker');
      const filteredJobs = searchParsed.profession
        ? jobs.filter((j) => j.category === searchParsed.profession)
        : jobs;
      blocks.push({
        id: 'b_open_jobs',
        component: 'open_jobs',
        queryRef: 'matchJobsToWorker',
        props: {
          title: `Recommended Open Jobs (${filteredJobs.length})`,
          jobs: filteredJobs,
          matchScores,
        },
      });
    } else {
      const jobs = QueryRegistry.getOpenJobs(searchParsed.profession || undefined);
      queriesExecuted.push('getOpenJobs');
      blocks.push({
        id: 'b_open_jobs',
        component: 'open_jobs',
        queryRef: 'getOpenJobs',
        props: {
          title: `Open Jobs (${jobs.length})`,
          jobs,
          matchScores: {},
        },
      });
    }
  } else if (intent === 'check_bookings') {
    const bookings = QueryRegistry.getBookings();
    queriesExecuted.push('getBookings');
    blocks.push({
      id: 'b_bookings',
      component: 'booking_list',
      queryRef: 'getBookings',
      props: {
        title: `Your Tracked Bookings (${bookings.length})`,
        bookings,
      },
    });
  }

  return {
    utterance,
    intent,
    queriesExecuted,
    entities,
    blocks,
  };
}
