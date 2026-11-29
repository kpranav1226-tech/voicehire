import test from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_JOBS, DEMO_BOOKINGS, DEMO_WORKERS } from '../src/data/demo.ts';
import { planAssistantResponse, type AssistantDecisionContext } from '../src/assistant/intelligence.ts';
import {
  advanceWorkflow,
  createEmptyCustomerWorkflow,
  createEmptyJobWorkflow,
  createEmptyWorkerWorkflow,
} from '../src/assistant/workflows.ts';
import { canRoleExecuteAction } from '../src/assistant/actions.ts';
import { getAssistantPhrase, localizeAssistantReply, formatAssistantTemplate } from '../src/assistant/i18nReplies.ts';
import { localizeWorker, localizeJob, transliterateText } from '../src/engine/contentLocalizer.ts';
import { INDIA_STATES_AND_UTS, parseLocationFromSpeech } from '../src/data/indiaLocations.ts';
import { findNearestIndianCity } from '../src/engine/location.ts';
import { computeWorkerAnalytics } from '../src/engine/analytics.ts';
import { compareTwoWorkers, evaluateWorkerProfile } from '../src/engine/workerEvaluation.ts';
import { normalizeUtterance } from '../src/assistant/textNormalizer.ts';
import { scoreUserIntent, resolveExtendedProfession } from '../src/assistant/intentEngine.ts';
import { canTransitionState, transitionConversationState } from '../src/assistant/stateMachine.ts';
import { SUPPORTED_LANGUAGES } from '../src/i18n/languages.ts';
import { computeJobDistanceKm, haversineKm, LOCALITY_COORDS } from '../src/engine/location.ts';

function makeContext(overrides: Partial<AssistantDecisionContext> = {}): AssistantDecisionContext {
  return {
    route: '/',
    currentLanguage: 'english',
    currentUser: { id: 'w1', role: 'worker', name: 'Ramesh Kumar' },
    hasActiveFormBridge: false,
    activeJobs: DEMO_JOBS,
    availableWorkers: DEMO_WORKERS,
    focusedJobIndex: 0,
    userBookings: DEMO_BOOKINGS,
    searchContext: {},
    pendingProposal: null,
    pendingConfirmation: null,
    ...overrides,
  };
}

test('assistant intelligence handles navigation, website FAQ, and multi-turn proposals', () => {
  const faq = planAssistantResponse('How can I find jobs?', makeContext());
  assert.ok(faq.replyText.includes('Find Work'));
  assert.equal(faq.nextProposal?.path, '/find-work');

  const followYes = planAssistantResponse('Yes', makeContext({ pendingProposal: faq.nextProposal }));
  assert.equal(followYes.action.type, 'accept_proposal');

  assert.equal(planAssistantResponse('Open my profile', makeContext()).action.type, 'navigate');
  assert.equal(planAssistantResponse('Go back', makeContext()).action.type, 'go_back');
  assert.equal(planAssistantResponse('Repeat what you said', makeContext()).action.type, 'repeat');
  assert.equal(planAssistantResponse('Stop speaking', makeContext()).action.type, 'stop_speaking');
  assert.ok(planAssistantResponse('What can you do?', makeContext()).replyText.includes('navigate'));
  assert.ok(planAssistantResponse('How does VOICEHIRE work?', makeContext()).replyText.includes('Bookings'));
});

test('assistant intelligence handles job search, refinement, details, apply confirmation, and posted job editing', () => {
  const search = planAssistantResponse('Show me painter jobs', makeContext());
  assert.equal(search.action.type, 'search_jobs');
  if (search.action.type === 'search_jobs') {
    assert.equal(search.action.profession, 'painter');
  }

  // Multi-turn search refinement
  const refine = planAssistantResponse(
    'Only nearby',
    makeContext({ searchContext: { profession: 'painter' } })
  );
  assert.equal(refine.action.type, 'search_nearby_gps');
  if (refine.action.type === 'search_nearby_gps') {
    assert.equal(refine.action.profession, 'painter');
  }

  // Job inspection & consequential apply confirmation
  assert.equal(planAssistantResponse('Tell me about this job', makeContext()).action.type, 'read_job_details');
  const apply = planAssistantResponse('Apply for this job', makeContext());
  assert.equal(apply.action.type, 'propose_apply_job');
  assert.equal(apply.nextConfirmation?.type, 'apply_job');

  // Confirming pending apply executes confirm_pending
  const confirmed = planAssistantResponse(
    'Confirm',
    makeContext({ pendingConfirmation: apply.nextConfirmation })
  );
  assert.equal(confirmed.action.type, 'confirm_pending');

  // Customer posted job edit by ordinal ("Edit my second job")
  const editSecond = planAssistantResponse('Edit my second job', makeContext());
  assert.equal(editSecond.action.type, 'edit_posted_job');
  if (editSecond.action.type === 'edit_posted_job') {
    assert.equal(editSecond.action.index, 1);
  }
});

test('assistant intelligence enforces profile permissions, confirmation, language switch, and form forwarding', () => {
  // Guest cannot silently change profile location
  const guestLoc = planAssistantResponse(
    'Change my location to Tirupati',
    makeContext({ currentUser: null })
  );
  assert.equal(guestLoc.action.type, 'none');
  assert.equal(guestLoc.nextProposal?.path, '/profile');

  // Authenticated user updates location directly
  const authLoc = planAssistantResponse('Change my location to Tirupati', makeContext());
  assert.equal(authLoc.action.type, 'update_location_direct');

  // Name change requires confirmation
  const nameChange = planAssistantResponse('Change my name to Pranav', makeContext());
  assert.equal(nameChange.action.type, 'propose_update_name');
  assert.equal(nameChange.nextConfirmation?.type, 'update_profile_name');

  // Language switching
  const lang = planAssistantResponse('Change my language to Telugu', makeContext());
  assert.equal(lang.action.type, 'switch_language');
  if (lang.action.type === 'switch_language') {
    assert.equal(lang.action.language, 'telugu');
  }

  // Active form forwarding on /hire/post-job
  const formUpdate = planAssistantResponse(
    'Change the budget to 5000',
    makeContext({ route: '/hire/post-job', hasActiveFormBridge: true })
  );
  assert.equal(formUpdate.action.type, 'forward_to_form');
});

test('location engine calculates real Haversine distance and never fakes denied GPS', () => {
  const distChittoorToTirupati = haversineKm(
    LOCALITY_COORDS['chittoor town'],
    LOCALITY_COORDS.tirupati
  );
  assert.ok(distChittoorToTirupati > 45 && distChittoorToTirupati < 70);

  // Denied GPS returns null distance
  assert.equal(
    computeJobDistanceKm({ status: 'denied', source: 'none' }, DEMO_JOBS[0]),
    null
  );

  // Manual locality computes real distance
  const d = computeJobDistanceKm(
    { status: 'manual', source: 'manual', locality: 'Chittoor Town' },
    DEMO_JOBS[3] // Kuppam
  );
  assert.ok(d !== null && d > 80);
});

test('assistant intelligence reasons over real workers, wages, and open jobs', () => {
  const wageQ = planAssistantResponse('How much do painters earn?', makeContext());
  assert.ok(wageQ.replyText.includes('painter'));
  assert.ok(wageQ.replyText.includes('rupees'));

  const availQ = planAssistantResponse('Who is available?', makeContext());
  assert.ok(availQ.replyText.includes('available worker'));

  const jobsQ = planAssistantResponse('Are there any jobs in Chittoor?', makeContext());
  assert.ok(jobsQ.replyText.includes('open job'));

  const hi = planAssistantResponse('Hello', makeContext());
  assert.ok(hi.replyText.includes('Ramesh Kumar'));
});

test('assistant intelligence handles worker and job provider profile reading and updates', () => {
  const readWorker = planAssistantResponse('What is my profile?', makeContext());
  assert.equal(readWorker.action.type, 'read_profile');

  const multiWorkerEdit = planAssistantResponse(
    'Change my phone to 9876543210 and daily wage to 1200 and experience to 7 years',
    makeContext()
  );
  assert.equal(multiWorkerEdit.action.type, 'update_profile_fields');
  if (multiWorkerEdit.action.type === 'update_profile_fields') {
    assert.equal(multiWorkerEdit.action.patch.phone, '9876543210');
    assert.equal(multiWorkerEdit.action.patch.dailyWage, 1200);
    assert.equal(multiWorkerEdit.action.patch.experienceYears, 7);
  }

  const customerCtx = makeContext({
    currentUser: { id: 'c1', role: 'customer', name: 'Lakshmi Devi' },
  });
  const customerEdit = planAssistantResponse(
    'Update my phone to 9123456789 and location to Tirupati',
    customerCtx
  );
  assert.equal(customerEdit.action.type, 'update_profile_fields');
  if (customerEdit.action.type === 'update_profile_fields') {
    assert.equal(customerEdit.action.patch.phone, '9123456789');
    assert.equal(customerEdit.action.patch.location, 'Tirupati');
  }

  const customerWageGuard = planAssistantResponse('Set my daily wage to 1000', customerCtx);
  assert.equal(customerWageGuard.action.type, 'none');
  assert.ok(customerWageGuard.replyText.includes('job provider'));
});

test('conversational marketplace workflows handle worker registration, customer registration, and job posting', () => {
  // 1. Trigger intents
  const startW = planAssistantResponse('I want to register as a painter', makeContext({ currentUser: null }));
  assert.equal(startW.action.type, 'start_worker_registration');

  const startC = planAssistantResponse('Create a customer profile', makeContext({ currentUser: null }));
  assert.equal(startC.action.type, 'start_customer_registration');

  const startJ = planAssistantResponse(
    'I need a painter to paint two rooms in Chittoor this Saturday. My budget is 5000 rupees.',
    makeContext()
  );
  assert.equal(startJ.action.type, 'start_job_posting');

  // 2. Worker registration combined utterance + verbal edit + confirm
  let wf = createEmptyWorkerWorkflow('english');
  let step = advanceWorkflow(
    wf,
    'Create my profile. My name is Ravi, I am a painter with 5 years experience in Chittoor, phone 9876543210'
  );
  assert.ok(step.workflow?.awaitingConfirm);
  assert.ok(step.replyText.includes('Profile preview'));

  step = advanceWorkflow(step.workflow!, 'Add skill wall putty');
  assert.ok(step.workflow?.awaitingConfirm);
  if (step.workflow?.type === 'worker_registration') {
    assert.ok(step.workflow.draft.skills.includes('wall putty'));
  }

  step = advanceWorkflow(step.workflow!, 'Confirm');
  assert.equal(step.workflow, null);
  assert.equal(step.completedAction?.type, 'submit_worker_profile');

  // 3. Multi-turn customer registration
  let cwf = createEmptyCustomerWorkflow();
  let cstep = advanceWorkflow(cwf, 'Lakshmi');
  cstep = advanceWorkflow(cstep.workflow!, '9876543211');
  cstep = advanceWorkflow(cstep.workflow!, 'Tirupati');
  assert.ok(cstep.workflow?.awaitingConfirm);
  cstep = advanceWorkflow(cstep.workflow!, 'Confirm');
  assert.equal(cstep.completedAction?.type, 'submit_customer_profile');

  // 4. Customer job posting combined + requirement edit + publish
  let jwf = createEmptyJobWorkflow();
  let jstep = advanceWorkflow(
    jwf,
    'I need a painter to paint two rooms in Chittoor this Saturday. My budget is 5000 rupees.'
  );
  assert.ok(jstep.workflow?.awaitingConfirm);
  jstep = advanceWorkflow(jstep.workflow!, 'Add requirement bring ladder');
  assert.ok(jstep.workflow?.awaitingConfirm);
  jstep = advanceWorkflow(jstep.workflow!, 'Publish');
  assert.equal(jstep.workflow, null);
  assert.equal(jstep.completedAction?.type, 'submit_job_post');
});

test('assistant handles worker discovery and role-based action safeguards', () => {
  const findPlumbers = planAssistantResponse('Find three plumbers in Chittoor', makeContext());
  assert.equal(findPlumbers.action.type, 'search_workers');
  if (findPlumbers.action.type === 'search_workers') {
    assert.equal(findPlumbers.action.profession, 'plumber');
    assert.equal(findPlumbers.action.limit, 3);
  }

  const nextWorker = planAssistantResponse(
    'Show the next worker',
    makeContext({ activeWorkers: DEMO_WORKERS, focusedWorkerIndex: 0 })
  );
  assert.equal(nextWorker.action.type, 'focus_worker');
  if (nextWorker.action.type === 'focus_worker') {
    assert.equal(nextWorker.action.index, 1);
  }

  assert.equal(canRoleExecuteAction('edit_worker_profile', null).allowed, false);
  assert.equal(
    canRoleExecuteAction('edit_worker_profile', { id: 'w1', role: 'worker', name: 'Ramesh' }).allowed,
    true
  );
  assert.equal(
    canRoleExecuteAction('edit_customer_profile', { id: 'w1', role: 'worker', name: 'Ramesh' }).allowed,
    false
  );
});

test('assistant speaks and localizes replies across all 13 supported languages', () => {
  for (const langMeta of SUPPORTED_LANGUAGES) {
    const welcome = getAssistantPhrase(langMeta.id, 'welcome');
    assert.ok(welcome.length > 10);
    const askName = localizeAssistantReply('What is your full name?', langMeta.id);
    assert.ok(askName.length > 4);
  }
  assert.ok(localizeAssistantReply('Got it. What is your full name?', 'hindi').includes('ठीक है'));
  assert.ok(localizeAssistantReply('What is your 10-digit mobile number?', 'telugu').includes('మొబైల్'));
});

test('TextNormalizer, IntentEngine, and ConversationStateMachine work accurately', () => {
  const refDate = new Date(2026, 10, 29);
  const norm = normalizeUtterance('Need electrican in chittor tomorrow for three thousand rupees', refDate);
  assert.ok(norm.normalized.includes('electrician'));
  assert.ok(norm.normalized.includes('Chittoor'));
  assert.ok(norm.normalized.includes('3000 rupees'));
  assert.equal(norm.resolvedDateISO, '2026-11-30');

  assert.equal(resolveExtendedProfession('need a mason').profession, 'household_helper');
  assert.equal(resolveExtendedProfession('wall putty painter').profession, 'painter');

  const intent1 = scoreUserIntent('find a painter');
  assert.equal(intent1.intent, 'SEARCH_WORKERS');
  assert.ok(intent1.confidence >= 0.8);

  const intent2 = scoreUserIntent('show my completed jobs');
  assert.equal(intent2.intent, 'SHOW_COMPLETED_JOBS');

  assert.equal(canTransitionState('IDLE', 'LISTENING'), true);
  assert.equal(canTransitionState('IDLE', 'EXECUTING_ACTION'), false);
  assert.equal(transitionConversationState('PREVIEWING', 'CONFIRMATION_REQUIRED'), 'CONFIRMATION_REQUIRED');

  // Language switch preserves active workflow
  const wf = createEmptyWorkerWorkflow('english');
  const langDuringWf = planAssistantResponse('Speak in Hindi', makeContext({ activeWorkflow: wf }));
  assert.equal(langDuringWf.action.type, 'switch_language');
});

test('cross-language content localizer translates Telugu worker profile to English and vice versa', () => {
  const teluguWorker = {
    ...DEMO_WORKERS[0],
    name: 'రవి',
    location: 'చిత్తూరు',
    skills: ['గోడల పెయింటింగ్', 'వాల్ పుట్టీ'],
    introduction: 'పెయింటర్ నుండి చిత్తూరు',
    sourceLanguage: 'telugu' as const,
  };

  const inEnglish = localizeWorker(teluguWorker, 'english');
  // Zero Telugu script characters should remain when viewed in English
  assert.equal(/[\u0C00-\u0C7F]/.test(inEnglish.name), false);
  assert.equal(/[\u0C00-\u0C7F]/.test(inEnglish.location), false);
  assert.equal(inEnglish.location, 'Chittoor');
  assert.equal(inEnglish.skills[0], 'Wall Painting');
  assert.equal(inEnglish.skills[1], 'Wall Putty');

  // English job viewed in Telugu should show Telugu location & transliterated title
  const engJob = { ...DEMO_JOBS[0], sourceLanguage: 'english' as const };
  const inTelugu = localizeJob(engJob, 'telugu');
  assert.equal(/[A-Za-z]/.test(inTelugu.location), false);

  // Transliteration preserves readability
  assert.ok(transliterateText('రవి', 'english').toLowerCase().includes('ravi'));
});

test('assistant workflows and templates reply strictly in user selected language across all 13 languages', () => {
  const teWf = createEmptyWorkerWorkflow('telugu');
  const step1 = advanceWorkflow(teWf, 'I want to register my profile');
  assert.ok(/[\u0C00-\u0C7F]/.test(step1.replyText), 'Telugu workflow must reply in Telugu');
  assert.equal(/[A-Za-z]{4,}/.test(step1.replyText), false, 'Telugu workflow must not leak English sentences');

  const hiMsg = formatAssistantTemplate('hindi', 'workersFound', { count: 2, summary: 'रमेश, सुरेश' });
  assert.ok(/[\u0900-\u097F]/.test(hiMsg), 'Hindi template must reply in Hindi');
  assert.equal(/[A-Za-z]{3,}/.test(hiMsg), false, 'Hindi template must not leak English words');
});

test('assistant answers any website question across all 5 Q&A upgrades and 13 languages', () => {
  // 1. Multilingual FAQ answers
  const teFaq = planAssistantResponse('వాయిస్‌హైర్ అంటే ఏమిటి?', makeContext({ currentLanguage: 'telugu' }));
  assert.ok(/[\u0C00-\u0C7F]/.test(teFaq.replyText));

  // 2. Native-script NLU (Telugu wage question, Hindi count question)
  const teWage = planAssistantResponse('ఎలక్ట్రీషియన్ కూలీ ఎంత?', makeContext({ currentLanguage: 'telugu' }));
  assert.ok(/[\u0C00-\u0C7F]/.test(teWage.replyText));
  assert.ok(teWage.replyText.includes('రూపాయలు'));

  const hiCount = planAssistantResponse('कितने पेंटर उपलब्ध हैं?', makeContext({ currentLanguage: 'hindi' }));
  assert.ok(/[\u0900-\u097F]/.test(hiCount.replyText));

  // 3. Superlatives, language filter, skill filter, and match explanation
  const bestElec = planAssistantResponse('Who is the highest rated electrician?', makeContext());
  assert.ok(bestElec.replyText.includes('Highest rated'));

  const cheapestPlumber = planAssistantResponse('Which plumber is cheapest?', makeContext());
  assert.ok(cheapestPlumber.replyText.includes('Most affordable'));

  const highestPayJob = planAssistantResponse('Which job has the highest budget?', makeContext());
  assert.ok(highestPayJob.replyText.includes('Highest paying'));

  const teluguSpeakers = planAssistantResponse('Which workers speak Telugu?', makeContext());
  assert.ok(teluguSpeakers.replyText.includes('speak'));

  const skillSearch = planAssistantResponse('Who can do house wiring?', makeContext());
  assert.ok(skillSearch.replyText.includes('House Wiring'));

  const whyMatch = planAssistantResponse('Why was this worker matched?', makeContext());
  assert.ok(whyMatch.replyText.includes('% match'));

  // 4. Booking & applicant Q&A
  const whoApplied = planAssistantResponse('Who applied for my job?', makeContext());
  assert.ok(whoApplied.replyText.includes('applications/bookings'));

  const bookingStatus = planAssistantResponse('What is the booking status and agreed price?', makeContext());
  assert.ok(bookingStatus.replyText.includes('Booking'));

  // 5. Page-aware context help
  const hireHelp = planAssistantResponse('What can I do on this page?', makeContext({ route: '/hire' }));
  assert.ok(hireHelp.replyText.includes('Hire Workers'));

  const teBookingsHelp = planAssistantResponse('ఈ పేజీలో ఏం చేయాలి?', makeContext({ route: '/bookings', currentLanguage: 'telugu' }));
  assert.ok(/[\u0C00-\u0C7F]/.test(teBookingsHelp.replyText));
});

test('Pan-India locations, demo data distribution, and location-aware assistant commands work', () => {
  // All 28 States + 8 UTs = 36 entries
  assert.equal(INDIA_STATES_AND_UTS.length, 36);

  // Demo data spans multiple Indian states and all are flagged isDemo: true
  const states = new Set(DEMO_WORKERS.map((w) => w.state).filter(Boolean));
  assert.ok(states.size >= 8, `Expected >= 8 states in DEMO_WORKERS, got ${states.size}`);
  assert.equal(DEMO_WORKERS.every((w) => w.isDemo === true), true);
  assert.equal(DEMO_JOBS.every((j) => j.isDemo === true), true);

  // Voice location parsing
  assert.equal(parseLocationFromSpeech('I live in Hyderabad').city, 'Hyderabad');
  assert.equal(parseLocationFromSpeech('My location is Bengaluru').city, 'Bengaluru');
  assert.equal(parseLocationFromSpeech('Set my location to Mumbai').city, 'Mumbai');
  assert.equal(parseLocationFromSpeech('Find jobs in Andhra Pradesh').state, 'Andhra Pradesh');
  assert.equal(parseLocationFromSpeech('Search across India').isAllIndia, true);

  // Real coordinate reverse lookup (Hyderabad coords)
  const nearHyd = findNearestIndianCity({ lat: 17.385, lng: 78.4867 });
  assert.equal(nearHyd?.city, 'Hyderabad');

  // Assistant location commands preserve language and set city/state/india scope
  const chgLoc = planAssistantResponse('Change my location to Bengaluru', makeContext({ currentLanguage: 'telugu' }));
  assert.equal(chgLoc.action.type, 'update_location_direct');
  if (chgLoc.action.type === 'update_location_direct') {
    assert.equal(chgLoc.action.city, 'Bengaluru');
    assert.equal(chgLoc.action.state, 'Karnataka');
  }

  const jobsInMumbai = planAssistantResponse('Find jobs in Mumbai', makeContext());
  assert.equal(jobsInMumbai.action.type, 'search_jobs');
  if (jobsInMumbai.action.type === 'search_jobs') {
    assert.equal(jobsInMumbai.action.city, 'Mumbai');
  }

  const jobsAllIndia = planAssistantResponse('Find jobs across India', makeContext());
  assert.equal(jobsAllIndia.action.type, 'search_jobs');
  if (jobsAllIndia.action.type === 'search_jobs') {
    assert.equal(jobsAllIndia.action.scope, 'india');
  }

  const workersChennai = planAssistantResponse('Show electricians in Chennai', makeContext());
  assert.equal(workersChennai.action.type, 'search_workers');
  if (workersChennai.action.type === 'search_workers') {
    assert.equal(workersChennai.action.city, 'Chennai');
    assert.equal(workersChennai.action.profession, 'electrician');
  }

  // Local workers discovery
  const localWorkers = planAssistantResponse('Find local workers', makeContext());
  assert.equal(localWorkers.action.type, 'search_workers');
  if (localWorkers.action.type === 'search_workers') {
    assert.equal(localWorkers.action.useSavedCity, true);
  }

  const localElec = planAssistantResponse('Find electricians near me', makeContext());
  assert.equal(localElec.action.type, 'search_workers');
  if (localElec.action.type === 'search_workers') {
    assert.equal(localElec.action.profession, 'electrician');
    assert.equal(localElec.action.useSavedCity, true);
  }

  assert.ok(DEMO_WORKERS.length >= 40, `Expected >= 40 Pan-India demo workers, got ${DEMO_WORKERS.length}`);
});

test('worker analytics, hirer evaluation, comparison, hiring, and workplace location voice flows work', () => {
  // 1. Honest worker analytics
  const report = computeWorkerAnalytics(DEMO_WORKERS[0], DEMO_BOOKINGS, DEMO_JOBS);
  assert.ok(report.completenessPercent > 0 && report.completenessPercent <= 100);
  assert.ok(report.untrackedMetricsNote.includes('not tracked'));

  // 2. Hirer worker evaluation & comparison
  const evalRes = evaluateWorkerProfile(DEMO_WORKERS[0], 'english');
  assert.ok(evalRes.missingFields.includes('profile photo'));
  const cmp = compareTwoWorkers(DEMO_WORKERS[0], DEMO_WORKERS[1], 'english');
  assert.ok(cmp.includes('Comparison:'));

  // 3. Context follow-up & comparison & hire confirmation
  const workerCtx = makeContext({ activeWorkers: DEMO_WORKERS, focusedWorkerIndex: 0 });
  const secondFocus = planAssistantResponse('Tell me about the second one', workerCtx);
  assert.equal(secondFocus.action.type, 'focus_worker');
  if (secondFocus.action.type === 'focus_worker') {
    assert.equal(secondFocus.action.index, 1);
  }

  const cmpVoice = planAssistantResponse('Compare the first and second workers', workerCtx);
  assert.ok(cmpVoice.replyText.includes('Comparison:'));

  const hireAmbiguous = planAssistantResponse('Hire him', makeContext({ activeWorkers: [] }));
  assert.equal(hireAmbiguous.action.type, 'none');
  assert.ok(hireAmbiguous.replyText.includes('Which worker'));

  const hireConfirm = planAssistantResponse('Hire him', workerCtx);
  assert.equal(hireConfirm.action.type, 'propose_hire_worker');
  assert.equal(hireConfirm.nextConfirmation?.type, 'hire_worker');

  // 4. Analytics, photo, portfolio, and workplace location commands
  const analyticsQ = planAssistantResponse('How many people viewed my profile?', makeContext());
  assert.equal(analyticsQ.action.type, 'read_analytics');

  const photoQ = planAssistantResponse('Upload my profile picture', makeContext());
  assert.equal(photoQ.action.type, 'navigate');

  const portfolioQ = planAssistantResponse('Show my portfolio', makeContext());
  assert.equal(portfolioQ.action.type, 'navigate');

  const shareLocQ = planAssistantResponse('Share the work location', makeContext());
  assert.equal(shareLocQ.action.type, 'share_work_location');

  const readLocQ = planAssistantResponse('Where is my work?', makeContext());
  assert.equal(readLocQ.action.type, 'read_work_location');
});
