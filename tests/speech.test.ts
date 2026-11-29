import test from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_JOBS } from '../src/data/demo.ts';
import {
  SUPPORTED_LANGUAGES,
  isVoiceCompatibleWithLanguage,
} from '../src/i18n/languages.ts';
import {
  scoreVoiceNaturalness,
  splitIntoSpeechChunks,
  DEFAULT_SPEECH_SETTINGS,
} from '../src/engine/speechEngine.ts';
import { formatTextForSpeech } from '../src/engine/speechFormatter.ts';
import {
  formatRupeesSpoken,
  formatDistanceSpoken,
  formatSalarySpoken,
  formatJobCardSpoken,
  formatJobSearchSummarySpeech,
  formatJobDetailsSpoken,
  formatJobApplicationPrompt,
  formatJobApplicationConfirmed,
  formatJobPublishedSpeech,
  getConversationalAcknowledgement,
} from '../src/engine/conversationalFormatter.ts';
import {
  extractJobFormUpdate,
  extractWorkerFieldsFromUtterance,
  extractFastJobSearchUpdate,
  type JobFormFields,
  type WorkerDraftFields,
} from '../src/engine/fastFormExtractor.ts';
import { parseGlobalVoiceNavigation } from '../src/engine/voiceNavigation.ts';

test('conversational speech formatter produces natural wording without inventing facts', () => {
  assert.equal(formatRupeesSpoken(1500), 'fifteen hundred rupees');
  assert.equal(formatRupeesSpoken(800), 'eight hundred rupees');
  assert.equal(formatRupeesSpoken(5000), 'five thousand rupees');

  assert.equal(formatDistanceSpoken(3.2), 'about three kilometres away'.replace('three', '3'));
  assert.equal(formatDistanceSpoken(null), '');

  const noPay = formatSalarySpoken({ budget: 0 });
  assert.ok(noPay.includes("hasn't specified"));

  const dailyPay = formatSalarySpoken({ budget: 500, paymentType: 'per_day' });
  assert.equal(dailyPay, "They're offering five hundred rupees per day.");

  const cardSpeech = formatJobCardSpoken(DEMO_JOBS[2], { distanceKm: 3, includeFollowUp: true });
  assert.ok(cardSpeech.includes('painter job in Chittoor Town'));
  assert.ok(cardSpeech.includes('twelve thousand rupees'));
  assert.ok(cardSpeech.includes('about 3 kilometres away'));
  assert.ok(!cardSpeech.includes('Category'));

  const summaryEmpty = formatJobSearchSummarySpeech([]);
  assert.ok(summaryEmpty.includes("couldn't find"));

  const summaryMulti = formatJobSearchSummarySpeech(DEMO_JOBS.slice(0, 2), { locationLabel: 'Chittoor' });
  assert.ok(summaryMulti.includes('2 open jobs near Chittoor'));

  const details = formatJobDetailsSpoken(DEMO_JOBS[1], 4);
  assert.ok(details.includes('Materials will be provided'));

  const applyPrompt = formatJobApplicationPrompt(DEMO_JOBS[0]);
  assert.ok(applyPrompt.includes('confirm'));
  assert.equal(
    formatJobApplicationConfirmed(),
    'Great! Your application has been submitted. You can track it anytime in Bookings.'
  );

  const published = formatJobPublishedSpeech(DEMO_JOBS[0], 3);
  assert.ok(published.includes('3 local workers'));

  assert.notEqual(
    getConversationalAcknowledgement('search', 0),
    getConversationalAcknowledgement('search', 1)
  );
});

test('voice naturalness ranking prefers Indian English natural feminine voices over legacy/male voices', () => {
  const naturalIndian = { name: 'Microsoft Neerja Online (Natural) - English (India)', lang: 'en-IN', localService: false };
  const roboticMale = { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true };
  const wrongLang = { name: 'Google हिन्दी', lang: 'hi-IN', localService: false };

  const s1 = scoreVoiceNaturalness(naturalIndian, 'en-IN');
  const s2 = scoreVoiceNaturalness(roboticMale, 'en-IN');
  const s3 = scoreVoiceNaturalness(wrongLang, 'en-IN');

  assert.ok(s1.score > s2.score);
  assert.equal(s1.tier, 1);
  assert.equal(s1.matchType, 'exact');
  assert.equal(s2.matchType, 'language');
  assert.equal(s3.matchType, 'none');
  assert.ok(s3.score < 0);
  assert.ok(DEFAULT_SPEECH_SETTINGS.rate >= 0.9 && DEFAULT_SPEECH_SETTINGS.rate <= 1.05);
  assert.equal(DEFAULT_SPEECH_SETTINGS.pitch, 1.0);
  assert.equal(DEFAULT_SPEECH_SETTINGS.volume, 1.0);

  // English fallback hierarchy: en-IN > other en > en-US > en-GB > incompatible
  const enIn = scoreVoiceNaturalness({ name: 'Voice A', lang: 'en-IN', localService: true }, 'en-IN');
  const enAu = scoreVoiceNaturalness({ name: 'Voice B', lang: 'en-AU', localService: true }, 'en-IN');
  const enUs = scoreVoiceNaturalness({ name: 'Voice C', lang: 'en-US', localService: true }, 'en-IN');
  const enGb = scoreVoiceNaturalness({ name: 'Voice D', lang: 'en-GB', localService: true }, 'en-IN');
  const teIn = scoreVoiceNaturalness({ name: 'Voice E', lang: 'te-IN', localService: true }, 'en-IN');
  assert.ok(enIn.score > enAu.score);
  assert.ok(enAu.score > enUs.score);
  assert.ok(enUs.score > enGb.score);
  assert.ok(enGb.score > teIn.score);

  // Centralized 13-language filter excludes unrelated languages
  assert.equal(SUPPORTED_LANGUAGES.length, 13);
  const unrelated = ['bg-BG', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'es-ES', 'ru-RU', 'zh-CN'];
  for (const langMeta of SUPPORTED_LANGUAGES) {
    assert.equal(isVoiceCompatibleWithLanguage({ lang: langMeta.speechLocale }, langMeta.id), true);
    for (const badLocale of unrelated) {
      assert.equal(isVoiceCompatibleWithLanguage({ lang: badLocale }, langMeta.id), false);
    }
  }
  assert.equal(isVoiceCompatibleWithLanguage({ lang: 'en-US' }, 'english'), true);
  assert.equal(isVoiceCompatibleWithLanguage({ lang: 'en-GB' }, 'english'), true);
  assert.equal(isVoiceCompatibleWithLanguage({ lang: 'en-AU' }, 'english'), true);
  assert.equal(isVoiceCompatibleWithLanguage({ lang: 'ur-PK' }, 'urdu'), true);
  assert.equal(isVoiceCompatibleWithLanguage({ lang: 'od-IN' }, 'odia'), true);
  assert.equal(isVoiceCompatibleWithLanguage({ lang: 'en-US' }, 'telugu'), false);
});

test('SpeechFormatter converts UI currency, units, markdown, and symbols into natural speech', () => {
  assert.equal(formatTextForSpeech('₹1,500/day'), 'fifteen hundred rupees per day.');
  assert.equal(
    formatTextForSpeech('**Painter** · 4 km · 5 yrs exp'),
    'Painter, 4 kilometres, 5 years of experience.'
  );
  assert.equal(
    formatTextForSpeech('See https://voicehire-livid.vercel.app for details'),
    'See the website link for details.'
  );
});

test('splitIntoSpeechChunks splits at natural sentence boundaries cleanly', () => {
  const chunks = splitIntoSpeechChunks(
    'Hey, I found a painting job in Chittoor. It pays fifteen hundred rupees. Want to hear more?'
  );
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0], 'Hey, I found a painting job in Chittoor.');
});

test('fastFormExtractor extracts multiple fields in one pass and handles context and commands', () => {
  const emptyJob: JobFormFields = {
    title: '',
    category: '',
    description: '',
    location: '',
    preferredDate: '',
    budget: '',
    materialsStatus: '',
    requirements: '',
  };

  // Multi-field single utterance
  const multi = extractJobFormUpdate(
    'I need a painter in Chittoor tomorrow for two rooms and my budget is three thousand rupees.',
    emptyJob
  );
  assert.equal(multi.updatedForm.category, 'painter');
  assert.equal(multi.updatedForm.location, 'Chittoor Town');
  assert.equal(multi.updatedForm.budget, '3000');
  assert.ok(multi.updatedForm.preferredDate.match(/^\d{4}-\d{2}-\d{2}$/));
  assert.equal(multi.missingRequired.length, 0);

  // Context-aware bare budget answer when budget is asked
  const onlyCat: JobFormFields = {
    ...emptyJob,
    category: 'plumber',
    description: 'Fix kitchen tap',
    location: 'Kuppam',
    preferredDate: '2026-12-01',
  };
  const budgetCtx = extractJobFormUpdate('Two thousand five hundred', onlyCat, 'budget');
  assert.equal(budgetCtx.updatedForm.budget, '2500');
  assert.equal(budgetCtx.missingRequired.length, 0);

  // Location correction command
  const locFix = extractJobFormUpdate('Change the location to Tirupati', budgetCtx.updatedForm);
  assert.equal(locFix.updatedForm.location, 'Tirupati');

  // Navigation / control commands
  assert.equal(extractJobFormUpdate('Go back', emptyJob).command, 'go_back');
  assert.equal(extractJobFormUpdate('Repeat the question', emptyJob).command, 'repeat');
  assert.equal(extractJobFormUpdate('Submit the form', budgetCtx.updatedForm).command, 'submit');

  // Multi-field worker registration
  const emptyWorker: WorkerDraftFields = {
    name: '',
    phone: '',
    profession: '',
    skills: [],
    locality: '',
    experience: '',
    wage: '',
    availability: 'available',
  };
  const workerRes = extractWorkerFieldsFromUtterance(
    'I am Ramesh Kumar, a painter and electrician in Chittoor with 5 years experience',
    emptyWorker
  );
  assert.equal(workerRes.updated.name, 'Ramesh Kumar');
  assert.ok(workerRes.updated.skills.includes('Painter'));
  assert.ok(workerRes.updated.skills.includes('Electrician'));
  assert.equal(workerRes.updated.locality, 'Chittoor Town');
  assert.equal(workerRes.updated.experience, '5');
  assert.equal(workerRes.nextMissingField, 'phone');

  // Fast worker job search extraction
  const searchRes = extractFastJobSearchUpdate('Show painting jobs in Chittoor', {
    profession: '',
    skillsText: '',
    location: '',
    availabilityHint: '',
    minimumWage: '',
  });
  assert.equal(searchRes.profession, 'painter');
  assert.equal(searchRes.location, 'Chittoor Town');
});

test('global voice navigation routes bookings, profile, back, and language switches', () => {
  assert.deepEqual(parseGlobalVoiceNavigation('Open my bookings'), {
    type: 'navigate',
    path: '/bookings',
    spokenLabel: 'Opening your bookings.',
  });
  assert.deepEqual(parseGlobalVoiceNavigation('Show my applications'), {
    type: 'navigate',
    path: '/bookings',
    spokenLabel: 'Opening your bookings.',
  });
  assert.deepEqual(parseGlobalVoiceNavigation('Open my profile'), {
    type: 'navigate',
    path: '/profile',
    spokenLabel: 'Opening your profile.',
  });
  assert.deepEqual(parseGlobalVoiceNavigation('Go back'), {
    type: 'go_back',
    spokenLabel: 'Going back.',
  });
  assert.deepEqual(parseGlobalVoiceNavigation('Change language to Telugu'), {
    type: 'switch_language',
    language: 'telugu',
  });
});
