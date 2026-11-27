import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LANGUAGE_REGISTRY,
  INDIAN_LANGUAGES,
  getSpeechLocaleForLanguage,
} from '../src/i18n/languages.ts';
import { TRANSLATIONS, translate } from '../src/i18n/translations/index.ts';
import { parseLanguageCommand } from '../src/engine/languageCommands.ts';
import {
  parseCustomerJobSpeech,
  parseWorkerJobSearchSpeech,
} from '../src/engine/speechParser.ts';

test('supports all 12 Indian languages plus English fallback with proper locales and Urdu RTL', () => {
  assert.equal(INDIAN_LANGUAGES.length, 12);
  const expectedLocales: Record<string, string> = {
    telugu: 'te-IN',
    hindi: 'hi-IN',
    tamil: 'ta-IN',
    kannada: 'kn-IN',
    malayalam: 'ml-IN',
    bengali: 'bn-IN',
    marathi: 'mr-IN',
    gujarati: 'gu-IN',
    punjabi: 'pa-IN',
    odia: 'or-IN',
    assamese: 'as-IN',
    urdu: 'ur-IN',
    english: 'en-IN',
  };

  for (const [lang, locale] of Object.entries(expectedLocales)) {
    assert.ok(lang in LANGUAGE_REGISTRY, `${lang} missing from LANGUAGE_REGISTRY`);
    assert.equal(getSpeechLocaleForLanguage(lang as keyof typeof LANGUAGE_REGISTRY), locale);
    assert.ok(lang in TRANSLATIONS, `${lang} missing from TRANSLATIONS`);
    assert.ok(translate(lang as keyof typeof LANGUAGE_REGISTRY, 'nav.home').length > 0);
    assert.ok(translate(lang as keyof typeof LANGUAGE_REGISTRY, 'lang.title').length > 0);
  }

  assert.equal(LANGUAGE_REGISTRY.urdu.dir, 'rtl');
  assert.equal(LANGUAGE_REGISTRY.telugu.dir, 'ltr');
});

test('voice language command parser recognizes English and native Indian scripts and flags ambiguity', () => {
  const c1 = parseLanguageCommand('Switch to Telugu');
  assert.equal(c1.status, 'matched');
  if (c1.status === 'matched') assert.equal(c1.language, 'telugu');

  const c2 = parseLanguageCommand('हिंदी में बोलो');
  assert.equal(c2.status, 'matched');
  if (c2.status === 'matched') assert.equal(c2.language, 'hindi');

  const c3 = parseLanguageCommand('தமிழில் பேசுங்கள்');
  assert.equal(c3.status, 'matched');
  if (c3.status === 'matched') assert.equal(c3.language, 'tamil');

  const c4 = parseLanguageCommand('ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ');
  assert.equal(c4.status, 'matched');
  if (c4.status === 'matched') assert.equal(c4.language, 'kannada');

  const c5 = parseLanguageCommand('اردو میں بات کریں');
  assert.equal(c5.status, 'matched');
  if (c5.status === 'matched') assert.equal(c5.language, 'urdu');

  const c6 = parseLanguageCommand('Use Marathi');
  assert.equal(c6.status, 'matched');
  if (c6.status === 'matched') assert.equal(c6.language, 'marathi');

  // Ambiguous request mentioning two languages without clear direction
  const amb = parseLanguageCommand('Maybe Hindi or Tamil');
  assert.equal(amb.status, 'ambiguous');
  if (amb.status === 'ambiguous') {
    assert.ok(amb.candidates.includes('hindi'));
    assert.ok(amb.candidates.includes('tamil'));
  }

  // Unrecognized request must NOT invent a language switch
  const unk = parseLanguageCommand('Change my phone number');
  assert.equal(unk.status, 'unrecognized');
});

test('multilingual speech parser extracts Telugu and Hindi trade/location/budget intents', () => {
  const teJob = parseCustomerJobSpeech('చిత్తూరులో రేపు పెయింటర్ కావాలి 5000 రూపాయలు');
  assert.equal(teJob.category, 'painter');
  assert.equal(teJob.location, 'Chittoor Town');
  assert.equal(teJob.budget, '5000');
  assert.ok(teJob.preferredDate);

  const hiWorker = parseWorkerJobSearchSpeech('मुझे कुप्पम में प्लंबर का काम चाहिए');
  assert.equal(hiWorker.profession, 'plumber');
  assert.equal(hiWorker.location, 'Kuppam');
});
