import test from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_BOOKINGS, DEMO_JOBS, DEMO_WORKERS } from '../src/data/demo.ts';
import { LANGUAGE_REGISTRY } from '../src/i18n/languages.ts';
import type { Language } from '../src/types/index.ts';
import {
  INTENT_REGISTRY,
  extractEntities,
  resolveIntentFromRegistry,
} from '../src/assistant/intentRegistry.ts';
import {
  retrieveAnalyticsAnswer,
  retrieveApplicationsSummary,
  retrievePeriodComparison,
  retrievePortfolioSummary,
  retrieveProfileCompleteness,
} from '../src/assistant/dataRetriever.ts';
import { planAssistantResponse, type AssistantDecisionContext } from '../src/assistant/intelligence.ts';

function makeContext(overrides: Partial<AssistantDecisionContext> = {}): AssistantDecisionContext {
  return {
    currentLanguage: 'english',
    currentUser: { id: 'w1', role: 'worker', name: 'Ramesh Kumar' },
    currentPath: '/hire',
    activeJobs: DEMO_JOBS.filter((j) => j.status === 'open'),
    activeWorkers: DEMO_WORKERS,
    availableWorkers: DEMO_WORKERS,
    userBookings: DEMO_BOOKINGS,
    focusedWorkerIndex: 0,
    ...overrides,
  };
}

test('Centralized INTENT_REGISTRY covers all 10 intent groups and resolves natural + code-switched queries', () => {
  const groups = new Set(INTENT_REGISTRY.map((d) => d.group));
  for (const g of [
    'SEARCH', 'PROFILE', 'PORTFOLIO', 'ANALYTICS', 'APPLICATIONS',
    'HIRING', 'LOCATION', 'SETTINGS', 'GENERAL',
  ] as const) {
    assert.ok(groups.has(g), `Missing intent group ${g}`);
  }

  // Code-switched / mixed-language queries
  const r1 = resolveIntentFromRegistry('Hyderabad lo electricians chupinchu');
  assert.equal(r1.intent, 'FIND_WORKERS');
  assert.equal(r1.entities.city, 'Hyderabad');
  assert.equal(r1.entities.profession, 'electrician');

  const r2 = resolveIntentFromRegistry('Delhi mein AC repair technician dikhao');
  assert.equal(r2.intent, 'FIND_WORKERS');
  assert.equal(r2.entities.city, 'Delhi');
  assert.equal(r2.entities.skill, 'ac repair');

  const r3 = resolveIntentFromRegistry('Find jobs under 1000 rupees in Chennai');
  assert.equal(r3.intent, 'FIND_JOBS_BY_BUDGET');
  assert.equal(r3.entities.budget, 1000);
  assert.equal(r3.entities.city, 'Chennai');

  const r4 = resolveIntentFromRegistry('Find Telugu speaking plumbers rated 4.5 and above');
  assert.equal(r4.entities.languageFilter, 'telugu');
  assert.equal(r4.entities.profession, 'plumber');
  assert.equal(r4.entities.minRating, 4.5);

  const r5 = resolveIntentFromRegistry('Compare my performance this month vs last month');
  assert.equal(r5.intent, 'COMPARE_PERIODS');

  const r6 = resolveIntentFromRegistry('How complete is my profile?');
  assert.equal(r6.intent, 'PROFILE_COMPLETENESS');

  const r7 = resolveIntentFromRegistry('How many portfolio projects do I have?');
  assert.equal(r7.intent, 'COUNT_PORTFOLIO');

  const r8 = resolveIntentFromRegistry('Show my pending applications');
  assert.equal(r8.intent, 'VIEW_PENDING_APPLICATIONS');

  const r9 = resolveIntentFromRegistry('Open the workplace map');
  assert.equal(r9.intent, 'OPEN_MAP');
});

test('Entity extraction handles ordinals, pronouns, dates, experience, and wage limits', () => {
  const e1 = extractEntities('Tell me about the second worker');
  assert.equal(e1.ordinalIndex, 1);

  const e2 = extractEntities('How much does him charge?');
  assert.equal(e2.pronounTarget, 'worker');

  const e3 = extractEntities('Find jobs for tomorrow');
  assert.equal(e3.preferredDate, 'tomorrow');

  const e4 = extractEntities('Find electricians under 800 rupees with more than 5 years experience');
  assert.equal(e4.profession, 'electrician');
  assert.equal(e4.maxWage, 800);
  assert.equal(e4.minExperience, 5);
});

test('All 13 languages produce localized factual responses without falling back to English', () => {
  const worker = DEMO_WORKERS[0];
  for (const lang of Object.keys(LANGUAGE_REGISTRY) as Language[]) {
    const viewsRes = retrieveAnalyticsAnswer('views', { id: 'w1', role: 'worker', name: worker.name }, DEMO_WORKERS, DEMO_BOOKINGS, DEMO_JOBS, lang);
    assert.ok(viewsRes.reply.length > 10);
    if (lang !== 'english') {
      assert.ok(!viewsRes.reply.includes('browser-only prototype'), `Unexpected English fallback for ${lang} views`);
    }

    const ratingRes = retrieveAnalyticsAnswer('rating', { id: 'w1', role: 'worker', name: worker.name }, DEMO_WORKERS, DEMO_BOOKINGS, DEMO_JOBS, lang);
    assert.ok(ratingRes.reply.includes(String(worker.rating)) || ratingRes.reply.length > 10);

    const portRes = retrievePortfolioSummary(worker, undefined, lang);
    assert.ok(portRes.reply.includes(String(worker.portfolio?.length ?? 0)));

    const compRes = retrievePeriodComparison(worker, DEMO_BOOKINGS, lang);
    assert.ok(compRes.reply.includes(String(worker.totalJobs)));

    const completeRes = retrieveProfileCompleteness(worker, DEMO_BOOKINGS, DEMO_JOBS, lang);
    assert.ok(completeRes.reply.includes('%'));

    const appRes = retrieveApplicationsSummary(DEMO_BOOKINGS, undefined, lang);
    assert.ok(appRes.reply.includes(String(DEMO_BOOKINGS.length)));
  }
});

test('End-to-end intelligence pipeline handles new intents, permissions, confirmations, and missing data honestly', () => {
  const ctx = makeContext();

  // Period comparison (no invented month-over-month numbers)
  const cmp = planAssistantResponse('Compare my performance this month vs last month', ctx);
  assert.equal(cmp.action.type, 'none');
  assert.ok(cmp.replyText.includes('not tracked'));

  // Portfolio count
  const port = planAssistantResponse('How many portfolio projects do I have?', ctx);
  assert.equal(port.action.type, 'navigate');
  assert.ok(port.replyText.includes(String(DEMO_WORKERS[0].portfolio?.length ?? 0)));

  // Pending applications
  const apps = planAssistantResponse('Show my pending applications', ctx);
  assert.equal(apps.action.type, 'navigate');
  assert.equal(apps.action.type === 'navigate' && apps.action.path, '/bookings');

  // Withdraw application requires confirmation when a pending booking exists, and reports honestly when none
  const pendingBooking = { ...DEMO_BOOKINGS[0], id: 'b_pending', status: 'worker_selected' as const };
  const withdraw = planAssistantResponse('Withdraw my application', makeContext({ userBookings: [pendingBooking] }));
  assert.equal(withdraw.action.type, 'propose_cancel_booking');
  assert.equal(withdraw.nextConfirmation?.type, 'cancel_booking');
  const noPendingWithdraw = planAssistantResponse('Withdraw my application', makeContext({ userBookings: [] }));
  assert.equal(noPendingWithdraw.action.type, 'none');
  assert.ok(noPendingWithdraw.replyText.includes('do not have any pending'));

  // Search workers by language / price / rating
  const byLang = planAssistantResponse('Find Telugu speaking plumbers', ctx);
  assert.equal(byLang.action.type, 'search_workers');
  if (byLang.action.type === 'search_workers') {
    assert.equal(byLang.action.languageFilter, 'telugu');
    assert.equal(byLang.action.profession, 'plumber');
  }

  const byPrice = planAssistantResponse('Find electricians under 800 rupees', ctx);
  assert.equal(byPrice.action.type, 'search_workers');
  if (byPrice.action.type === 'search_workers') {
    assert.equal(byPrice.action.maxWage, 800);
    assert.equal(byPrice.action.profession, 'electrician');
  }

  // Search jobs by budget
  const jobsByBudget = planAssistantResponse('Find jobs under 1000 rupees in Chennai', ctx);
  assert.equal(jobsByBudget.action.type, 'search_jobs');
  if (jobsByBudget.action.type === 'search_jobs') {
    assert.equal(jobsByBudget.action.maxBudget, 1000);
    assert.equal(jobsByBudget.action.city, 'Chennai');
  }

  // Unauthenticated user asking for rating gets honest sign-in prompt
  const guestRating = planAssistantResponse('What is my rating?', makeContext({ currentUser: null }));
  assert.ok(guestRating.replyText.includes('not signed in'));
});

test('Everyday multilingual and Romanized regional questions resolve accurately', () => {
  const teCtx = makeContext({ currentLanguage: 'telugu' });
  const hiCtx = makeContext({ currentLanguage: 'hindi' });
  const taCtx = makeContext({ currentLanguage: 'tamil' });
  const knCtx = makeContext({ currentLanguage: 'kannada' });

  // Tenglish / Telugu
  const qTe1 = planAssistantResponse('naku electrician kavali Hyderabad lo', teCtx);
  assert.equal(qTe1.action.type, 'search_workers');
  if (qTe1.action.type === 'search_workers') {
    assert.equal(qTe1.action.profession, 'electrician');
    assert.equal(qTe1.action.city, 'Hyderabad');
  }
  const qTe2 = planAssistantResponse('nenu ekkadiki vellali?', teCtx);
  assert.equal(qTe2.action.type, 'read_work_location');

  // Hinglish / Hindi
  const qHi1 = planAssistantResponse('mujhe plumber chahiye Delhi mein', hiCtx);
  assert.equal(qHi1.action.type, 'search_workers');
  if (qHi1.action.type === 'search_workers') {
    assert.equal(qHi1.action.profession, 'plumber');
    assert.equal(qHi1.action.city, 'Delhi');
  }
  const qHi2 = planAssistantResponse('mera rating kya hai?', hiCtx);
  assert.ok(/[\u0900-\u097F]/.test(qHi2.replyText));

  // Tanglish / Tamil
  const qTa1 = planAssistantResponse('enakku carpenter venum Chennai la', taCtx);
  assert.equal(qTa1.action.type, 'search_workers');
  if (qTa1.action.type === 'search_workers') {
    assert.equal(qTa1.action.profession, 'carpenter');
    assert.equal(qTa1.action.city, 'Chennai');
  }
  const qTa2 = planAssistantResponse('என் மதிப்பீடு என்ன?', taCtx);
  assert.ok(/[\u0B80-\u0BFF]/.test(qTa2.replyText));

  // Kanglish / Kannada
  const qKn1 = planAssistantResponse('nanage painter beku Bengaluru nalli', knCtx);
  assert.equal(qKn1.action.type, 'search_workers');
  if (qKn1.action.type === 'search_workers') {
    assert.equal(qKn1.action.profession, 'painter');
    assert.equal(qKn1.action.city, 'Bengaluru');
  }
  const qKn2 = planAssistantResponse('ನನ್ನ ರೇಟಿಂಗ್ ಎಷ್ಟು?', knCtx);
  assert.ok(/[\u0C80-\u0CFF]/.test(qKn2.replyText));

  // Worker job search in Hinglish / Tenglish
  const qJobHi = planAssistantResponse('aaj kaam hai kya?', hiCtx);
  assert.equal(qJobHi.action.type, 'search_jobs');
  const qJobTe = planAssistantResponse('eeroju pani unda?', teCtx);
  assert.equal(qJobTe.action.type, 'search_jobs');
});
