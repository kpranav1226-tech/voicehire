import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage mock for Node test environment
const storage = new Map<string, string>();
(globalThis as unknown as Record<string, unknown>).localStorage = {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => {
    storage.set(k, v);
  },
  removeItem: (k: string) => {
    storage.delete(k);
  },
  clear: () => {
    storage.clear();
  },
};

import { DEMO_WORKERS, DEMO_JOBS } from '../src/data/demo.ts';
import { matchWorkersToJob, matchJobsToWorker, getMatchLabel } from '../src/engine/matching.ts';
import {
  createBooking,
  selectWorkerForBooking,
  acceptBooking,
  confirmScope,
  confirmBooking,
  startWork,
  completeWork,
  confirmCompletion,
  getBookingProgress,
  BookingError,
} from '../src/engine/booking.ts';
import { parseUtteranceToGenUI, extractEntitiesFromText } from '../src/genui/planner.ts';
import {
  parseCustomerJobSpeech,
  parseWorkerJobSearchSpeech,
  parseWorkerProfileSpeech,
  parseSpokenNumber,
} from '../src/engine/speechParser.ts';
import {
  parseOnboardingRole,
  parseNameAnswer,
  parsePhoneNumber,
  parseExperienceYears,
  parseExpectedWage,
  parseTradeAndSkills,
  parseAvailabilityChoice,
  parseConfirmIntent,
} from '../src/engine/onboarding.ts';

test('matching engine ranks relevant available local workers highest and includes new workers fairly', () => {
  const electricalJob = DEMO_JOBS[0]; // Chittoor Town electrician job
  const matches = matchWorkersToJob(electricalJob, DEMO_WORKERS);

  assert.equal(matches.length, DEMO_WORKERS.length);
  // Top match should be an electrician
  const topWorker = DEMO_WORKERS.find((w) => w.id === matches[0].workerId);
  assert.equal(topWorker?.profession, 'electrician');
  assert.ok(matches[0].score >= 60);
  assert.ok(matches[0].reasons.length === 5);

  // New worker (w7: 3 years exp, lowest exp) should still receive a non-zero fair score
  const newWorkerMatch = matches.find((m) => m.workerId === 'w7');
  assert.ok(newWorkerMatch && newWorkerMatch.score > 20);

  const label = getMatchLabel(matches[0].score);
  assert.ok(label.text.length > 0);
});

test('matchJobsToWorker returns only open jobs sorted by score', () => {
  const worker = DEMO_WORKERS[0];
  const matches = matchJobsToWorker(worker, DEMO_JOBS);
  assert.ok(matches.length > 0);
  for (let i = 1; i < matches.length; i++) {
    assert.ok(matches[i - 1].score >= matches[i].score);
  }
});

test('booking state machine completes full lifecycle and blocks invalid transitions', () => {
  storage.clear();
  const booking = createBooking('j1', 'w1', 'c1');
  assert.equal(booking.status, 'posted');
  assert.equal(getBookingProgress(booking.status), 13);

  // Invalid transition directly from posted to booking_confirmed must throw
  assert.throws(() => confirmBooking(booking.id), BookingError);

  const s1 = selectWorkerForBooking(booking.id, 'w1');
  assert.equal(s1.status, 'worker_selected');

  const s2 = acceptBooking(booking.id);
  assert.equal(s2.status, 'worker_accepted');

  // Invalid scope (price <= 0) must throw
  assert.throws(() => confirmScope(booking.id, 0, 'Wiring', '2026-12-05'), BookingError);

  const s3 = confirmScope(booking.id, 14000, 'Full 2BHK wiring', '2026-12-05');
  assert.equal(s3.status, 'scope_confirmed');
  assert.equal(s3.agreedPrice, 14000);

  const s4 = confirmBooking(booking.id);
  assert.equal(s4.status, 'booking_confirmed');

  const s5 = startWork(booking.id);
  assert.equal(s5.status, 'work_started');
  assert.ok(s5.startedAt);

  const s6 = completeWork(booking.id);
  assert.equal(s6.status, 'work_completed');
  assert.ok(s6.completedAt);

  const s7 = confirmCompletion(booking.id, { rating: 5, comment: 'Great work!' });
  assert.equal(s7.status, 'completion_confirmed');
  assert.equal(s7.feedback?.rating, 5);
  assert.equal(getBookingProgress(s7.status), 100);
});

test('GenUI planner extracts entities and emits constrained component & query specs', () => {
  storage.clear();
  const entities = extractEntitiesFromText(
    'Need bathroom pipe leak repair in Kuppam tomorrow, budget 4000 rupees, materials provided'
  );
  assert.equal(entities.profession, 'plumber');
  assert.equal(entities.location, 'Kuppam');
  assert.equal(entities.budget, 4000);
  assert.equal(entities.materialsProvided, true);
  assert.ok(entities.preferredDate);

  const jobSpec = parseUtteranceToGenUI('Need an electrician in Chittoor Town');
  assert.equal(jobSpec.intent, 'post_job');
  assert.ok(jobSpec.queriesExecuted.includes('matchWorkersToJob'));
  assert.ok(jobSpec.blocks.some((b) => b.component === 'job_draft'));
  assert.ok(jobSpec.blocks.some((b) => b.component === 'matched_workers'));
  assert.ok(jobSpec.blocks.some((b) => b.component === 'clarification_chips'));

  const workerSpec = parseUtteranceToGenUI(
    'I am Ramesh Kumar, electrician in Chittoor Town with 10 years experience, 800 per day, speak Telugu'
  );
  assert.equal(workerSpec.intent, 'register_worker');
  assert.ok(workerSpec.blocks.some((b) => b.component === 'worker_reg_draft'));

  const bookingSpec = parseUtteranceToGenUI('Check my active bookings');
  assert.equal(bookingSpec.intent, 'check_bookings');
  assert.ok(bookingSpec.queriesExecuted.includes('getBookings'));
  assert.ok(bookingSpec.blocks.some((b) => b.component === 'booking_list'));
});

test('cautious speechParser handles number words, uncertainty flags, and avoids inventing missing values', () => {
  assert.equal(parseSpokenNumber('five thousand'), 5000);
  assert.equal(parseSpokenNumber('two thousand five hundred'), 2500);
  assert.equal(parseSpokenNumber('5k'), 5000);

  // Customer voice job creation example
  const custJob = parseCustomerJobSpeech(
    'I need a painter to paint two rooms in Chittoor this Saturday. My budget is five thousand rupees.'
  );
  assert.equal(custJob.category, 'painter');
  assert.equal(custJob.budget, '5000');
  assert.equal(custJob.location, 'Chittoor Town');
  assert.ok(custJob.preferredDate.match(/^\d{4}-\d{2}-\d{2}$/));
  assert.ok(custJob.uncertain.location);
  assert.ok(custJob.uncertain.preferredDate);
  assert.equal(custJob.materialsProvided, null);

  // Sparse input must NOT invent budget, location, or date
  const sparse = parseCustomerJobSpeech('Need help with something');
  assert.equal(sparse.category, '');
  assert.equal(sparse.location, '');
  assert.equal(sparse.preferredDate, '');
  assert.equal(sparse.budget, '');
  assert.ok(sparse.uncertain.category);

  // Worker voice job discovery examples
  const w1 = parseWorkerJobSearchSpeech('I am looking for painting jobs in Chittoor.');
  assert.equal(w1.profession, 'painter');
  assert.equal(w1.location, 'Chittoor Town');
  assert.equal(w1.minimumWage, '');

  const w2 = parseWorkerJobSearchSpeech('I need electrician work near Chittoor. I can work tomorrow.');
  assert.equal(w2.profession, 'electrician');
  assert.equal(w2.availabilityHint, 'available_tomorrow');
  assert.equal(w2.location, 'Chittoor Town');

  const w3 = parseWorkerJobSearchSpeech('Plumber needed in Kuppam, minimum 700 rupees per day.');
  assert.equal(w3.profession, 'plumber');
  assert.equal(w3.location, 'Kuppam');
  assert.equal(w3.minimumWage, '700');

  // Worker profile speech
  const wp = parseWorkerProfileSpeech('I am Suresh, plumber in Kuppam with 8 years experience, 700 per day, speak Telugu');
  assert.equal(wp.profession, 'plumber');
  assert.equal(wp.location, 'Kuppam');
  assert.equal(wp.yearsExperience, 8);
  assert.equal(wp.minimumWage, 700);
  assert.ok(wp.languages.includes('telugu'));
});

test('conversational onboarding parsers extract role, name, phone, trade, experience, wage, and availability', () => {
  assert.equal(parseOnboardingRole('I am a painter looking for work'), 'worker');
  assert.equal(parseOnboardingRole('I am hiring workers for my house'), 'customer');
  assert.equal(parseOnboardingRole('hello'), null);

  assert.equal(parseNameAnswer('My name is Ramesh Kumar.'), 'Ramesh Kumar');
  assert.equal(parsePhoneNumber('+91 98765 43210'), '9876543210');
  assert.equal(parseExperienceYears('eight years'), 8);
  assert.equal(parseExperienceYears('fresher'), 0);
  assert.equal(parseExpectedWage('eight hundred rupees'), 800);

  const trade = parseTradeAndSkills('I am an electrician doing wiring and fan installation');
  assert.equal(trade.profession, 'electrician');
  assert.ok(trade.skills.length > 0);

  assert.equal(parseAvailabilityChoice('Yes, I am available today'), 'available');
  assert.equal(parseAvailabilityChoice('Currently busy'), 'busy');
  assert.equal(parseConfirmIntent('Confirm and save'), 'confirm');
});
