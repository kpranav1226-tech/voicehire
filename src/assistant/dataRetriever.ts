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
      reply:
        lang === 'telugu'
          ? 'ప్రొఫైల్ వ్యూస్ మరియు సెర్చ్ ఇంప్రెషన్స్ ప్రస్తుతం ట్రాక్ చేయబడటం లేదు. మీ ప్రొఫైల్ పూర్తి స్థాయి మరియు బుకింగ్ వివరాలు చూడవచ్చు.'
          : lang === 'hindi'
            ? 'प्रोफ़ाइल व्यूज़ और सर्च इम्प्रेशन अभी ट्रैक नहीं किए जाते हैं। आप अपनी प्रोफ़ाइल पूर्णता और बुकिंग देख सकते हैं।'
            : "I cannot show profile views yet because profile views aren't currently tracked in this browser-only prototype.",
    };
  }

  if (!currentUser) {
    return {
      reply:
        lang === 'telugu'
          ? 'మీరు ఇంకా సైన్ ఇన్ కాలేదు. దయచేసి ప్రొఫైల్‌లో సైన్ ఇన్ అవ్వండి.'
          : lang === 'hindi'
            ? 'आपने अभी साइन इन नहीं किया है। कृपया प्रोफ़ाइल में साइन इन करें।'
            : 'You are not signed in yet. Please sign in on Profile so I can check your account data.',
      navigateTo: '/profile',
    };
  }

  if (kind === 'applications') {
    const count = userBookings.length;
    const accepted = userBookings.filter((b) => b.status !== 'posted' && b.status !== 'worker_selected').length;
    return {
      reply:
        lang === 'telugu'
          ? `మీరు ${count} పనులకు దరఖాస్తు/బుకింగ్ చేశారు (${accepted} అంగీకరించబడ్డాయి).`
          : lang === 'hindi'
            ? `आपने ${count} कामों के लिए आवेदन/बुकिंग की है (${accepted} स्वीकृत हैं)।`
            : `You have ${count} job application${count === 1 ? '' : 's'}/booking${count === 1 ? '' : 's'} (${accepted} accepted/in-progress).`,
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
        reply:
          lang === 'telugu'
            ? 'మీ ప్రొఫైల్‌కు ఇంకా రేటింగ్ రాలేదు.'
            : lang === 'hindi'
              ? 'आपकी प्रोफ़ाइल के लिए अभी कोई रेटिंग नहीं है।'
              : "I couldn't find a rating for your profile yet.",
      };
    }
    return {
      reply:
        lang === 'telugu'
          ? `మీ ప్రస్తుత రేటింగ్ ${report.averageRating} నక్షత్రాలు (${report.reviewCount} రివ్యూలు, ${report.completedBookings} పూర్తయిన పనులు).`
          : lang === 'hindi'
            ? `आपकी वर्तमान रेटिंग ${report.averageRating} स्टार है (${report.reviewCount} समीक्षाएं, ${report.completedBookings} पूर्ण काम)।`
            : `Your profile currently has a rating of ${report.averageRating} stars based on ${report.reviewCount} review${report.reviewCount === 1 ? '' : 's'} and ${report.completedBookings} completed job${report.completedBookings === 1 ? '' : 's'}.`,
    };
  }

  if (kind === 'improve') {
    if (report.recommendations.length === 0) {
      return {
        reply: 'Your profile is 100% complete with photo, skills, introduction, and portfolio!',
      };
    }
    return {
      reply: `Your profile is ${report.completenessPercent}% complete. ${report.recommendations.slice(0, 2).join(' ')}`,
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
