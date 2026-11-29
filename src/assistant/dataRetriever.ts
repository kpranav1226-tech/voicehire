// ============================================================
// VoiceHire — Real Data Retrieval & Fact-Grounded Answers
// Retrieves strictly from actual Worker, Job, Booking, and
// Analytics records. Never invents ratings, views, or prices.
// ============================================================

import type { Booking, Job, Language, Worker } from '../types/index.ts';
import { LANGUAGE_LABELS } from '../types/index.ts';
import { computeWorkerAnalytics } from '../engine/analytics.ts';
import { evaluateWorkerProfile } from '../engine/workerEvaluation.ts';
import {
  localizeAvailability,
  localizeLocation,
  localizeProfession,
  localizeWorker,
  transliterateText,
} from '../engine/contentLocalizer.ts';
import { formatRupeesForLang } from './i18nReplies.ts';
import { formatQaTemplate } from './qaTemplates.ts';
import type { WorkerAspect } from './questionClassifier.ts';
import type { CurrentUser } from '../store/index.ts';

export function retrieveAnalyticsAnswer(
  kind: 'summary' | 'rating' | 'applications' | 'views' | 'improve' | 'skills',
  currentUser: CurrentUser | null,
  availableWorkers: Worker[],
  userBookings: Booking[],
  activeJobs: Job[],
  lang: Language
): { reply: string; navigateTo?: string } {
  if (kind === 'views') {
    return {
      reply: formatQaTemplate(lang, 'profileViewsUntracked', {}),
    };
  }

  if (!currentUser) {
    return {
      reply: formatQaTemplate(lang, 'notSignedIn', {}),
      navigateTo: '/profile',
    };
  }

  if (kind === 'applications') {
    const count = userBookings.length;
    const accepted = userBookings.filter((b) => b.status !== 'posted' && b.status !== 'worker_selected').length;
    return {
      reply: formatQaTemplate(lang, 'applicationCountResult', { count, accepted }),
      navigateTo: '/bookings',
    };
  }

  if (currentUser.role !== 'worker') {
    return {
      reply:
        lang === 'telugu'
          ? `మీరు కస్టమర్‌గా ${userBookings.length} బుకింగ్‌లు కలిగి ఉన్నారు.`
          : lang === 'hindi'
            ? `ग्राहक के रूप में आपकी ${userBookings.length} बुकिंग हैं।`
            : `You are signed in as a hirer with ${userBookings.length} booking${userBookings.length === 1 ? '' : 's'}.`,
    };
  }

  const worker = availableWorkers.find((w) => w.id === currentUser.id);
  if (!worker) {
    return { reply: 'I could not find your worker profile record.', navigateTo: '/profile' };
  }

  const report = computeWorkerAnalytics(worker, userBookings, activeJobs);

  if (kind === 'rating') {
    if (report.averageRating === null) {
      return {
        reply: formatQaTemplate(lang, 'noRatingYet', {}),
      };
    }
    return {
      reply: formatQaTemplate(lang, 'ratingResult', {
        rating: report.averageRating,
        reviews: report.reviewCount,
        completed: report.completedBookings,
      }),
    };
  }

  if (kind === 'improve') {
    if (report.recommendations.length === 0) {
      return {
        reply: formatQaTemplate(lang, 'profileCompletenessResult', {
          percent: 100,
          tips: 'Photo, skills, introduction, and portfolio are all complete.',
        }),
      };
    }
    return {
      reply: formatQaTemplate(lang, 'profileCompletenessResult', {
        percent: report.completenessPercent,
        tips: report.recommendations.slice(0, 2).join(' '),
      }),
      navigateTo: '/profile',
    };
  }

  if (kind === 'skills') {
    const matchingJobs = activeJobs.filter((j) => j.category === worker.profession);
    return {
      reply: `Your listed skills (${worker.skills.join(', ')}) currently match ${matchingJobs.length} open ${localizeProfession(worker.profession, lang)} job${matchingJobs.length === 1 ? '' : 's'}.`,
    };
  }

  // Overall summary
  const demoNote = worker.isDemo ? ' (Demo account data)' : '';
  const ratingText = report.averageRating !== null ? `${report.averageRating}★` : 'no ratings yet';
  return {
    reply:
      lang === 'telugu'
        ? `మీ ప్రొఫైల్ ${report.completenessPercent}% పూర్తయింది. ${report.totalBookings} బుకింగ్‌లు (${report.completedBookings} పూర్తి), రేటింగ్ ${ratingText}, సరిపోయే ఓపెన్ పనులు ${report.matchingOpenJobsCount}.`
        : lang === 'hindi'
          ? `आपकी प्रोफ़ाइल ${report.completenessPercent}% पूर्ण है। ${report.totalBookings} बुकिंग (${report.completedBookings} पूर्ण), रेटिंग ${ratingText}, और ${report.matchingOpenJobsCount} खुले काम उपलब्ध हैं।`
          : `Your profile${demoNote} is ${report.completenessPercent}% complete: ${report.totalBookings} booking${report.totalBookings === 1 ? '' : 's'} (${report.completedBookings} completed), rating ${ratingText}, and ${report.matchingOpenJobsCount} matching open job${report.matchingOpenJobsCount === 1 ? '' : 's'}.`,
    navigateTo: '/profile',
  };
}

export function retrieveSelectedWorkerAspect(
  rawWorker: Worker,
  aspect: WorkerAspect,
  lang: Language
): string {
  const w = localizeWorker(rawWorker, lang);
  const pf = rawWorker.portfolio ?? [];

  switch (aspect) {
    case 'profession':
      return `${w.name}'s listed profession is ${localizeProfession(w.profession, lang)}.`;
    case 'skills':
      return w.skills.length > 0
        ? `${w.name}'s listed skills are: ${w.skills.join(', ')}.`
        : `${w.name} has not listed specific skills yet.`;
    case 'experience':
      return `${w.name} has ${w.yearsExperience} year${w.yearsExperience === 1 ? '' : 's'} of listed experience in ${localizeProfession(w.profession, lang)}${pf.length > 0 ? ` and ${pf.length} portfolio project${pf.length === 1 ? '' : 's'}` : ''}.`;
    case 'portfolio':
      if (pf.length === 0) {
        return `${w.name} has not uploaded any completed work portfolio entries yet.`;
      }
      return `${w.name} has ${pf.length} portfolio project${pf.length === 1 ? '' : 's'}: ${pf.map((p) => p.title).join(', ')}.`;
    case 'wage':
      return rawWorker.minimumWage > 0
        ? `${w.name}'s listed daily rate is ${formatRupeesForLang(rawWorker.minimumWage, lang)} per day.`
        : `Daily rate is not listed for ${w.name}.`;
    case 'availability':
      return `${w.name} is currently ${localizeAvailability(w.availability, lang)}.`;
    case 'location':
      return `${w.name} is located in ${localizeLocation(rawWorker.location, lang)}.`;
    case 'languages':
      return `${w.name} speaks ${rawWorker.languages.map((l) => LANGUAGE_LABELS[l] ?? l).join(', ')}.`;
    case 'rating':
      return rawWorker.rating > 0
        ? `${w.name}'s rating is ${rawWorker.rating}★ across ${rawWorker.totalJobs} listed jobs.`
        : `${w.name} does not have a rating yet.`;
    case 'reviews':
      return rawWorker.totalJobs > 0
        ? `${w.name} has ${rawWorker.rating}★ across ${rawWorker.totalJobs} completed jobs (detailed text reviews are only shown on verified completed bookings).`
        : `${w.name} has no reviews yet.`;
    case 'missing': {
      const ev = evaluateWorkerProfile(rawWorker, lang);
      return ev.missingFields.length > 0
        ? `${transliterateText(rawWorker.name, lang)} is missing: ${ev.missingFields.join(', ')}.`
        : `${transliterateText(rawWorker.name, lang)} has a complete profile.`;
    }
    case 'suitability':
    case 'summary':
    default:
      return evaluateWorkerProfile(rawWorker, lang).suitabilityNote;
  }
}

export function retrievePortfolioSummary(
  worker: Worker | undefined,
  filterQuery: string | undefined,
  lang: Language
): { reply: string; navigateTo?: string } {
  if (!worker) {
    return { reply: formatQaTemplate(lang, 'notSignedIn', {}), navigateTo: '/profile' };
  }
  const items = worker.portfolio ?? [];
  const filtered = filterQuery
    ? items.filter(
        (p) =>
          p.title.toLowerCase().includes(filterQuery.toLowerCase()) ||
          p.description.toLowerCase().includes(filterQuery.toLowerCase()) ||
          p.category.toLowerCase().includes(filterQuery.toLowerCase())
      )
    : items;
  if (filtered.length === 0) {
    return {
      reply: filterQuery
        ? `No portfolio projects matched "${filterQuery}". You have ${items.length} total portfolio project${items.length === 1 ? '' : 's'}.`
        : 'You have 0 portfolio projects uploaded yet. Opening Profile so you can add completed work.',
      navigateTo: '/profile',
    };
  }
  const titles = filtered.slice(0, 3).map((p) => p.title).join(', ');
  return {
    reply: formatQaTemplate(lang, 'portfolioCountResult', { count: filtered.length, titles }),
    navigateTo: '/profile',
  };
}

export function retrieveApplicationsSummary(
  userBookings: Booking[],
  statusFilter: 'pending' | 'accepted' | 'declined' | undefined,
  lang: Language
): { reply: string; navigateTo: string } {
  const isAcceptedStatus = (status: Booking['status']) =>
    status === 'worker_accepted' ||
    status === 'scope_confirmed' ||
    status === 'booking_confirmed' ||
    status === 'work_started' ||
    status === 'work_completed' ||
    status === 'completion_confirmed';

  let filtered = userBookings;
  if (statusFilter === 'pending') {
    filtered = userBookings.filter((b) => b.status === 'posted' || b.status === 'worker_selected');
  } else if (statusFilter === 'accepted') {
    filtered = userBookings.filter((b) => isAcceptedStatus(b.status));
  } else if (statusFilter === 'declined') {
    filtered = [];
  }
  if (filtered.length === 0) {
    return {
      reply: statusFilter
        ? `You have 0 ${statusFilter} applications/bookings right now.`
        : formatQaTemplate(lang, 'applicationCountResult', { count: 0, accepted: 0 }),
      navigateTo: '/bookings',
    };
  }
  const accepted = userBookings.filter((b) => isAcceptedStatus(b.status)).length;
  if (!statusFilter) {
    return {
      reply: formatQaTemplate(lang, 'applicationCountResult', { count: filtered.length, accepted }),
      navigateTo: '/bookings',
    };
  }
  const ids = filtered.slice(0, 3).map((b) => `${b.id} (${b.status})`).join(', ');
  return {
    reply: `You have ${filtered.length} ${statusFilter} application${filtered.length === 1 ? '' : 's'}/booking${filtered.length === 1 ? '' : 's'}: ${ids}.`,
    navigateTo: '/bookings',
  };
}

export function retrievePeriodComparison(
  worker: Worker | undefined,
  userBookings: Booking[],
  lang: Language
): { reply: string } {
  if (!worker) {
    return { reply: formatQaTemplate(lang, 'notSignedIn', {}) };
  }
  return {
    reply: formatQaTemplate(lang, 'periodComparisonHonest', {
      completed: worker.totalJobs,
      bookings: userBookings.length,
    }),
  };
}

export function retrieveProfileCompleteness(
  worker: Worker | undefined,
  userBookings: Booking[],
  activeJobs: Job[],
  lang: Language
): { reply: string; navigateTo: string } {
  if (!worker) {
    return { reply: formatQaTemplate(lang, 'notSignedIn', {}), navigateTo: '/profile' };
  }
  const report = computeWorkerAnalytics(worker, userBookings, activeJobs);
  return {
    reply: formatQaTemplate(lang, 'profileCompletenessResult', {
      percent: report.completenessPercent,
      tips: report.recommendations.slice(0, 2).join(' ') || 'All sections are complete.',
    }),
    navigateTo: '/profile',
  };
}
