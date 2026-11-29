// ============================================================
// VoiceHire — Language-First Conversational Voice Onboarding
// Reuses existing design tokens, UI primitives, i18n, and storage.
// ============================================================

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  Square,
  Volume2,
  Check,
  AlertCircle,
  Keyboard,
  ArrowRight,
  ArrowLeft,
  Globe,
  Briefcase,
  Users,
  Edit2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Input } from '../ui/Input';
import { ProfessionIcon } from '../ui/ProfessionIcon';
import { LocationSelectorPanel } from './LocationSelectorPanel';
import { useVoice, SPEECH_LANG_CODES } from '../../hooks/useVoice';
import { useLanguage } from '../../i18n/useLanguage.ts';
import {
  LANGUAGE_REGISTRY,
  SUPPORTED_LANGUAGES,
} from '../../i18n/languages.ts';
import { parseLanguageCommand } from '../../engine/languageCommands.ts';
import { speakInLanguage, stopSpeaking } from '../../engine/tts.ts';
import { KNOWN_LOCALITIES, parseWorkerProfileSpeech } from '../../engine/speechParser.ts';
import {
  parseOnboardingRole,
  parseNameAnswer,
  parsePhoneNumber,
  parseExperienceYears,
  parseExpectedWage,
  parseTradeAndSkills,
  parseAvailabilityChoice,
  parseConfirmIntent,
  type OnboardingRole,
} from '../../engine/onboarding.ts';
import {
  extractWorkerFieldsFromUtterance,
  type WorkerFieldKey,
} from '../../engine/fastFormExtractor.ts';
import {
  saveWorker,
  saveCustomer,
  setCurrentUser,
  generateId,
  setOnboardingSkipped,
} from '../../store/index.ts';
import {
  PROFESSION_LABELS,
  type Availability,
  type Language,
  type Profession,
} from '../../types/index.ts';

type Stage = 'language' | 'location' | 'role' | 'questions' | 'review';
type QuestionKey =
  | 'name'
  | 'phone'
  | 'trade'
  | 'locality'
  | 'experience'
  | 'wage'
  | 'availability'
  | 'customerNote';

const PRIMARY_LANGUAGES: Language[] = ['english', 'telugu', 'hindi', 'tamil', 'kannada'];
const WORKER_QUESTIONS: QuestionKey[] = [
  'name',
  'phone',
  'trade',
  'locality',
  'experience',
  'wage',
  'availability',
];
const CUSTOMER_QUESTIONS: QuestionKey[] = [
  'name',
  'phone',
  'locality',
  'customerNote',
];
const PROFESSIONS = Object.keys(PROFESSION_LABELS) as Profession[];

interface OnboardingDraft {
  role: OnboardingRole | null;
  name: string;
  phone: string;
  profession: Profession | '';
  skills: string[];
  locality: string;
  experience: string;
  wage: string;
  availability: Availability;
  customerNote: string;
}

interface VoiceOnboardingProps {
  onSkipToMarketplace: () => void;
}

export function VoiceOnboarding({ onSkipToMarketplace }: VoiceOnboardingProps) {
  const navigate = useNavigate();
  const {
    language,
    languageMeta,
    setLanguage,
    t,
    tProfession,
    ttsEnabled,
    ttsStatus,
  } = useLanguage();

  const finalUtteranceHandlerRef = useRef<(text: string) => void>(() => {});

  const {
    isSupported,
    status,
    transcript,
    interimTranscript,
    error,
    permissionDenied,
    speechServiceUnavailable,
    startListening,
    stopListening,
    resetTranscript,
    setTranscript,
  } = useVoice({
    mode: 'tap_to_talk',
    onFinalUtterance: (text) => {
      finalUtteranceHandlerRef.current(text);
    },
  });

  const [stage, setStage] = useState<Stage>('language');
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [detectedLangCandidate, setDetectedLangCandidate] = useState<Language | null>(null);
  const [ambiguousLangCandidates, setAmbiguousLangCandidates] = useState<Language[]>([]);
  const [langFeedback, setLangFeedback] = useState<string | null>(null);
  const [showAllLanguages, setShowAllLanguages] = useState(false);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [useTypingMode, setUseTypingMode] = useState(!isSupported);
  const [stepFeedback, setStepFeedback] = useState<string | null>(null);
  const [editingReviewField, setEditingReviewField] = useState<QuestionKey | null>(null);

  const [draft, setDraft] = useState<OnboardingDraft>({
    role: null,
    name: '',
    phone: '',
    profession: '',
    skills: [],
    locality: '',
    experience: '',
    wage: '',
    availability: 'available',
    customerNote: '',
  });

  const activeQuestions = draft.role === 'worker' ? WORKER_QUESTIONS : CUSTOMER_QUESTIONS;
  const currentQuestion = activeQuestions[questionIndex];
  const isListening = status === 'listening';

  const speakPrompt = useCallback(
    (text: string, targetLang: Language = language) => {
      if (!ttsEnabled || !text.trim()) return;
      speakInLanguage(text, targetLang);
    },
    [ttsEnabled, language]
  );

  // Speak current prompt automatically when entering role, question, or review stage
  useEffect(() => {
    if (stage === 'role') {
      speakPrompt(t('onboard.roleQuestion'));
    } else if (stage === 'questions' && currentQuestion) {
      const promptMap: Record<QuestionKey, string> = {
        name: t('onboard.askName'),
        phone: t('onboard.askPhone'),
        trade: t('onboard.askTrade'),
        locality: t('onboard.askLocality'),
        experience: t('onboard.askExperience'),
        wage: t('onboard.askWage'),
        availability: t('onboard.askAvailability'),
        customerNote: t('onboard.askCustomerNote'),
      };
      speakPrompt(promptMap[currentQuestion]);
    } else if (stage === 'review') {
      speakPrompt(t('onboard.reviewTitle'));
    }
    return () => {
      stopSpeaking();
    };
  }, [stage, questionIndex, currentQuestion, speakPrompt, t]);

  function getCurrentInputValue(): string {
    return `${transcript}${interimTranscript ? ` ${interimTranscript}` : ''}`.trim();
  }

  function clearStepVoiceState() {
    resetTranscript();
    setStepFeedback(null);
  }

  // ---- Stage 1: Language Selection Handlers ----

  function handleLanguageMicToggle() {
    if (isListening) {
      stopListening();
      const spoken = getCurrentInputValue();
      if (spoken) {
        processLanguageSpoken(spoken);
      }
    } else {
      setDetectedLangCandidate(null);
      setAmbiguousLangCandidates([]);
      setLangFeedback(null);
      resetTranscript();
      startListening(selectedLang);
    }
  }

  function processLanguageSpoken(spokenText: string) {
    const res = parseLanguageCommand(spokenText);
    if (res.status === 'matched') {
      setDetectedLangCandidate(res.language);
      setAmbiguousLangCandidates([]);
      setLangFeedback(null);
    } else if (res.status === 'ambiguous') {
      setDetectedLangCandidate(null);
      setAmbiguousLangCandidates(res.candidates);
      setLangFeedback(t('lang.ambiguousError'));
    } else {
      setDetectedLangCandidate(null);
      setAmbiguousLangCandidates([]);
      setLangFeedback(t('lang.unrecognizedError'));
    }
  }

  function confirmLanguageChoice(langToUse: Language) {
    setSelectedLang(langToUse);
    setLanguage(langToUse, true);
    setDetectedLangCandidate(null);
    setAmbiguousLangCandidates([]);
    setLangFeedback(null);
    clearStepVoiceState();
    setStage('location');
  }

  // ---- Stage 2: Role Handlers ----

  function handleRoleChoice(role: OnboardingRole) {
    stopSpeaking();
    setDraft((prev) => ({ ...prev, role }));
    setQuestionIndex(0);
    clearStepVoiceState();
    setStage('questions');
  }

  function handleRoleVoiceConfirm(rawText: string) {
    const detected = parseOnboardingRole(rawText);
    if (detected) {
      // Also prefill profession or locality if worker spoke them in the same breath
      if (detected === 'worker') {
        const extra = parseWorkerProfileSpeech(rawText);
        setDraft((prev) => ({
          ...prev,
          role: 'worker',
          profession: extra.profession ?? prev.profession,
          skills: extra.skills.length > 0 ? extra.skills : prev.skills,
          locality: extra.location ?? prev.locality,
        }));
      } else {
        setDraft((prev) => ({ ...prev, role: 'customer' }));
      }
      setQuestionIndex(0);
      clearStepVoiceState();
      setStage('questions');
      return;
    }
    setStepFeedback('Could not tell if you are looking for work or hiring. Please tap one of the options above.');
  }

  // ---- Stage 3: Conversational Question Handlers ----

  function getQuestionText(q: QuestionKey): string {
    switch (q) {
      case 'name':
        return t('onboard.askName');
      case 'phone':
        return t('onboard.askPhone');
      case 'trade':
        return t('onboard.askTrade');
      case 'locality':
        return t('onboard.askLocality');
      case 'experience':
        return t('onboard.askExperience');
      case 'wage':
        return t('onboard.askWage');
      case 'availability':
        return t('onboard.askAvailability');
      case 'customerNote':
        return t('onboard.askCustomerNote');
    }
  }

  function getDraftValueForQuestion(q: QuestionKey): string {
    switch (q) {
      case 'name':
        return draft.name;
      case 'phone':
        return draft.phone;
      case 'trade':
        return draft.skills.join(', ');
      case 'locality':
        return draft.locality;
      case 'experience':
        return draft.experience;
      case 'wage':
        return draft.wage;
      case 'availability':
        return draft.availability;
      case 'customerNote':
        return draft.customerNote;
    }
  }

  function applyAnswerAndAdvance(rawAnswer: string, allowSkip = false) {
    if (!currentQuestion) return;
    const text = rawAnswer.trim();

    if (currentQuestion === 'name') {
      const parsed = parseNameAnswer(text);
      if (parsed.length < 2) {
        setStepFeedback('Please provide your name (at least 2 characters).');
        return;
      }
      setDraft((prev) => ({ ...prev, name: parsed }));
    } else if (currentQuestion === 'phone') {
      const digits = parsePhoneNumber(text);
      if (digits.length < 10) {
        setStepFeedback('Please enter or speak a valid 10-digit mobile number.');
        return;
      }
      setDraft((prev) => ({ ...prev, phone: digits.slice(-10) }));
    } else if (currentQuestion === 'trade') {
      const extracted = parseTradeAndSkills(text);
      const nextProfession = extracted.profession ?? draft.profession;
      if (!nextProfession) {
        setStepFeedback('Please select a trade category or mention your trade (e.g., Electrician, Painter).');
        return;
      }
      const nextSkills =
        extracted.skills.length > 0
          ? extracted.skills
          : draft.skills.length > 0
            ? draft.skills
            : text
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
      setDraft((prev) => ({
        ...prev,
        profession: nextProfession,
        skills: nextSkills,
      }));
    } else if (currentQuestion === 'locality') {
      const parsedLoc = parseWorkerProfileSpeech(`in ${text}`).location || text;
      if (!parsedLoc.trim()) {
        setStepFeedback('Please provide or select your locality.');
        return;
      }
      setDraft((prev) => ({ ...prev, locality: parsedLoc.trim() }));
    } else if (currentQuestion === 'experience') {
      const yrs = parseExperienceYears(text);
      if (yrs === undefined) {
        setStepFeedback('Please enter or speak your years of experience (e.g., 5 or 0 if new).');
        return;
      }
      setDraft((prev) => ({ ...prev, experience: String(yrs) }));
    } else if (currentQuestion === 'wage') {
      if (!allowSkip && text) {
        const wage = parseExpectedWage(text);
        if (wage === undefined) {
          setStepFeedback('Please enter a daily wage in rupees (e.g., 800) or tap Skip.');
          return;
        }
        setDraft((prev) => ({ ...prev, wage: String(wage) }));
      }
    } else if (currentQuestion === 'availability') {
      const choice = parseAvailabilityChoice(text) ?? draft.availability;
      setDraft((prev) => ({ ...prev, availability: choice }));
    } else if (currentQuestion === 'customerNote') {
      if (!allowSkip && text) {
        setDraft((prev) => ({ ...prev, customerNote: text }));
      }
    }

    // Advance to next question or review
    clearStepVoiceState();
    if (questionIndex + 1 < activeQuestions.length) {
      const nextIdx = questionIndex + 1;
      const nextQ = activeQuestions[nextIdx];
      setQuestionIndex(nextIdx);
      const prefilled = getDraftValueForQuestion(nextQ);
      if (prefilled && nextQ !== 'availability') {
        setTranscript(prefilled);
      }
    } else {
      setStage('review');
    }
  }

  function handleStepBack() {
    clearStepVoiceState();
    if (stage === 'location') {
      setStage('language');
    } else if (stage === 'role') {
      setStage('location');
    } else if (stage === 'questions') {
      if (questionIndex > 0) {
        const prevIdx = questionIndex - 1;
        setQuestionIndex(prevIdx);
        const prevVal = getDraftValueForQuestion(activeQuestions[prevIdx]);
        if (prevVal && activeQuestions[prevIdx] !== 'availability') {
          setTranscript(prevVal);
        }
      } else {
        setStage('role');
      }
    } else if (stage === 'review') {
      setQuestionIndex(activeQuestions.length - 1);
      setStage('questions');
    }
  }

  function handleStepMicToggle() {
    if (isListening) {
      stopListening();
    } else {
      resetTranscript();
      setStepFeedback(null);
      startListening(language);
    }
  }

  function handleFastQuestionUtterance(spokenText: string) {
    if (!currentQuestion) return;
    if (draft.role === 'worker' && currentQuestion !== 'customerNote') {
      const res = extractWorkerFieldsFromUtterance(
        spokenText,
        draft,
        currentQuestion as WorkerFieldKey
      );
      if (res.command === 'go_back') {
        handleStepBack();
        return;
      }
      if (res.command === 'repeat') {
        speakPrompt(getQuestionText(currentQuestion));
        return;
      }
      if (res.command === 'skip') {
        applyAnswerAndAdvance('', true);
        return;
      }
      if (res.newlyFilled.length > 0) {
        setDraft((prev) => ({ ...prev, ...res.updated }));
        clearStepVoiceState();

        // Advance to next unanswered question (skipping already-filled fields!)
        const remainingIdx = activeQuestions.findIndex((q, idx) => {
          if (idx <= questionIndex) return false;
          if (q === 'name') return !res.updated.name;
          if (q === 'phone') return !res.updated.phone;
          if (q === 'trade') return !res.updated.profession;
          if (q === 'locality') return !res.updated.locality;
          if (q === 'experience') return res.updated.experience === '';
          if (q === 'wage') return res.updated.wage === '';
          return true;
        });

        if (remainingIdx >= 0) {
          setQuestionIndex(remainingIdx);
        } else {
          setStage('review');
        }
        return;
      }
    }
    applyAnswerAndAdvance(spokenText);
  }

  useEffect(() => {
    finalUtteranceHandlerRef.current = (spokenText: string) => {
      if (stage === 'language') {
        processLanguageSpoken(spokenText);
      } else if (stage === 'role') {
        handleRoleVoiceConfirm(spokenText);
      } else if (stage === 'questions') {
        handleFastQuestionUtterance(spokenText);
      } else if (stage === 'review') {
        const intent = parseConfirmIntent(spokenText);
        if (intent === 'confirm') {
          handleConfirmAndSaveProfile();
        } else if (intent === 'edit') {
          handleStepBack();
        }
      }
    };
  });

  // ---- Stage 4: Save & Redirect ----

  function handleConfirmAndSaveProfile() {
    stopSpeaking();
    setOnboardingSkipped(false);

    if (draft.role === 'worker') {
      const id = generateId('w');
      const profession = (draft.profession || 'household_helper') as Profession;
      saveWorker({
        id,
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        profession,
        skills:
          draft.skills.length > 0
            ? draft.skills
            : [PROFESSION_LABELS[profession]],
        yearsExperience: Number(draft.experience) || 0,
        location: draft.locality.trim() || 'Chittoor Town',
        serviceRadius: 15,
        minimumWage: Number(draft.wage) || 600,
        availability: draft.availability,
        languages: [language],
        introduction: `${draft.name} — ${PROFESSION_LABELS[profession]} in ${draft.locality}.`,
        rating: 5.0,
        totalJobs: 0,
        joinedDate: new Date().toISOString().split('T')[0],
        isDemo: false,
      });
      setCurrentUser({ id, role: 'worker', name: draft.name.trim() });
      navigate('/find-work');
    } else {
      const id = generateId('c');
      saveCustomer({
        id,
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        location: draft.locality.trim() || 'Chittoor Town',
        isDemo: false,
      });
      setCurrentUser({ id, role: 'customer', name: draft.name.trim() });
      navigate('/hire');
    }
  }

  function handleReviewVoiceCommand() {
    if (isListening) {
      stopListening();
      const spoken = getCurrentInputValue();
      const intent = parseConfirmIntent(spoken);
      if (intent === 'confirm') {
        handleConfirmAndSaveProfile();
      } else if (intent === 'edit') {
        handleStepBack();
      } else if (spoken) {
        setStepFeedback('Say "Confirm" to save your profile, or tap any Edit button below.');
      }
    } else {
      resetTranscript();
      setStepFeedback(null);
      startListening(language);
    }
  }

  // ---- Render Helpers ----

  const displayedLanguages = showAllLanguages
    ? SUPPORTED_LANGUAGES
    : PRIMARY_LANGUAGES.map((id) => LANGUAGE_REGISTRY[id]);

  return (
    <div className="max-w-2xl mx-auto py-2 sm:py-4 space-y-6">
      {/* Stage 1: Language-Selection-First Screen */}
      {stage === 'language' && (
        <Card padding="lg" className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary-700">
                <Globe size={14} aria-hidden="true" />
                <span>VoiceHire · All India</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
                {t('onboard.welcomeTitle')}
              </h1>
              <p className="text-sm sm:text-base text-ink-700">
                {t('onboard.welcomeSubtitle')}
              </p>
            </div>
            <button
              type="button"
              onClick={onSkipToMarketplace}
              className="text-xs font-medium text-ink-500 hover:text-ink-900 underline underline-offset-2 cursor-pointer"
            >
              {t('onboard.skipToHome')}
            </button>
          </div>

          {/* Primary 5 Language Buttons (+ expandable full 12+1 registry) */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {displayedLanguages.map((item) => {
                const isActive = item.id === selectedLang;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedLang(item.id);
                      setLanguage(item.id, false);
                      setDetectedLangCandidate(null);
                      setLangFeedback(null);
                    }}
                    aria-pressed={isActive}
                    className={`min-h-[64px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-2
                      ${isActive
                        ? 'bg-primary-700 text-white border-primary-800'
                        : 'bg-surface-50 text-ink-900 border-surface-300 hover:border-primary-500 hover:bg-primary-50/40'
                      }`}
                  >
                    <div className="min-w-0">
                      <span className="text-base font-bold block leading-snug">
                        {item.nativeName}
                      </span>
                      <span className={`text-[11px] block mt-0.5 ${isActive ? 'text-primary-100' : 'text-ink-500'}`}>
                        {item.englishName}
                      </span>
                    </div>
                    {isActive && (
                      <span className="w-5 h-5 rounded-full bg-white text-primary-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAllLanguages((v) => !v)}
              className="text-xs font-semibold text-primary-700 hover:text-primary-800 cursor-pointer"
            >
              {showAllLanguages ? 'Show fewer languages' : `+ ${t('onboard.moreLanguages')} (12+)`}
            </button>
          </div>

          {/* Prominent Voice Selection Option */}
          <div className="rounded-xl border border-surface-300 bg-surface-100 p-5 flex flex-col items-center text-center space-y-3">
            <p className="text-sm font-semibold text-ink-900">
              {t('lang.voicePrompt')}
            </p>
            <p className="text-xs text-ink-500 max-w-md">
              {t('onboard.voiceAskLang')}
            </p>

            {isSupported ? (
              <>
                <button
                  type="button"
                  onClick={handleLanguageMicToggle}
                  aria-label={isListening ? t('voice.stopListening') : t('lang.speakCommand')}
                  className={`w-20 h-20 rounded-full flex items-center justify-center transition-colors cursor-pointer
                    ${isListening
                      ? 'bg-accent-red text-white hover:bg-red-800'
                      : 'bg-primary-700 text-white hover:bg-primary-800'
                    }`}
                >
                  {isListening ? (
                    <Square size={26} fill="currentColor" aria-hidden="true" />
                  ) : (
                    <Mic size={32} aria-hidden="true" />
                  )}
                </button>

                {isListening && (
                  <div className="flex items-center justify-center gap-1.5 h-5" aria-hidden="true">
                    <span className="w-1 h-4 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '0ms' }} />
                    <span className="w-1 h-5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '150ms' }} />
                    <span className="w-1 h-3.5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '300ms' }} />
                    <span className="w-1 h-5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '120ms' }} />
                  </div>
                )}

                <p className="text-xs font-medium text-ink-700">
                  {isListening ? t('voice.listening') : t('voice.tapToSpeak')}
                </p>
              </>
            ) : (
              <p className="text-xs text-amber-900 bg-accent-amber-light border border-amber-200 rounded-lg px-3 py-2">
                {t('voice.unsupported')}
              </p>
            )}

            {(transcript || interimTranscript) && (
              <p className="text-xs text-ink-800 bg-white px-3 py-1.5 rounded border border-surface-300">
                &ldquo;{getCurrentInputValue()}&rdquo;
              </p>
            )}

            {error && (
              <div
                className={`w-full p-3 rounded-lg border text-xs flex items-start gap-2 text-left ${
                  speechServiceUnavailable
                    ? 'bg-accent-amber-light border-amber-200 text-amber-900'
                    : 'bg-accent-red-light border-red-200 text-red-800'
                }`}
                role="alert"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Detected Language Confirmation Banner */}
            {detectedLangCandidate && (
              <div className="w-full p-3.5 rounded-lg bg-primary-50 border border-primary-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left" role="status">
                <p className="text-sm font-semibold text-primary-900">
                  {t('onboard.detectedLangPrompt', {
                    language: `${LANGUAGE_REGISTRY[detectedLangCandidate].nativeName} (${LANGUAGE_REGISTRY[detectedLangCandidate].englishName})`,
                  })}
                </p>
                <Button size="sm" onClick={() => confirmLanguageChoice(detectedLangCandidate)}>
                  <Check size={15} className="mr-1.5" aria-hidden="true" />
                  {t('common.confirm')}
                </Button>
              </div>
            )}

            {ambiguousLangCandidates.length > 0 && (
              <div className="w-full p-3 rounded-lg bg-accent-amber-light border border-amber-200 text-xs text-amber-900 space-y-2 text-left">
                <p className="font-semibold">{langFeedback}</p>
                <div className="flex flex-wrap gap-2">
                  {ambiguousLangCandidates.map((cand) => (
                    <Button key={cand} size="sm" variant="outline" onClick={() => confirmLanguageChoice(cand)}>
                      {LANGUAGE_REGISTRY[cand].nativeName} ({LANGUAGE_REGISTRY[cand].englishName})
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {langFeedback && ambiguousLangCandidates.length === 0 && (
              <p className="text-xs text-amber-900 bg-accent-amber-light border border-amber-200 rounded-lg px-3 py-2 w-full">
                {langFeedback}
              </p>
            )}
          </div>

          <Button size="lg" fullWidth onClick={() => confirmLanguageChoice(selectedLang)}>
            {t('lang.continueBtn')} ({LANGUAGE_REGISTRY[selectedLang].nativeName})
            <ArrowRight size={17} className="ml-2" aria-hidden="true" />
          </Button>
        </Card>
      )}

      {/* Stage 2: Pan-India Location Selection */}
      {stage === 'location' && (
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary-700">
                <MapPin size={14} aria-hidden="true" />
                <span>Step 2 · Location across India</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
                Where are you looking for work or workers?
              </h1>
              <p className="text-sm text-ink-500">
                Use GPS, choose your state &amp; city, speak your city, or skip to browse all of India.
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={handleStepBack}>
              <ArrowLeft size={15} className="mr-1" aria-hidden="true" />
              Back
            </Button>
          </div>

          <LocationSelectorPanel
            onContinue={(loc) => {
              const locLabel = [loc.locality, loc.city].filter(Boolean).join(', ') || loc.state || '';
              if (locLabel) {
                setDraft((prev) => ({ ...prev, locality: locLabel }));
              }
              setStage('role');
            }}
            onSkip={() => setStage('role')}
          />
        </Card>
      )}

      {/* Stage 3: Role Selection (Looking for Work vs Hiring Workers) */}
      {stage === 'role' && (
        <Card padding="lg" className="space-y-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleStepBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {t('common.back')}
            </button>
            <div className="flex items-center gap-2">
              <Badge>{languageMeta.nativeName}</Badge>
              <button
                type="button"
                onClick={() => speakPrompt(t('onboard.roleQuestion'))}
                aria-label="Read question aloud"
                className="p-2 rounded-lg border border-surface-300 text-ink-700 hover:bg-surface-100 cursor-pointer"
              >
                <Volume2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <h1 className="font-display text-2xl font-semibold text-ink-900">
              {t('onboard.roleQuestion')}
            </h1>
            <p className="text-xs text-ink-500 mt-1 flex items-center gap-1.5">
              <Volume2 size={13} aria-hidden="true" />
              {ttsStatus.hasNativeVoice
                ? ttsStatus.matchType === 'fallback'
                  ? `Fallback voice: ${ttsStatus.voiceName} (${ttsStatus.voiceLang})`
                  : `${t('lang.ttsAvailable')} — ${ttsStatus.voiceName} (${ttsStatus.voiceLang})`
                : t('lang.ttsUnavailable')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => handleRoleChoice('worker')}
              className="p-5 rounded-xl border border-surface-300 bg-surface-50 hover:border-primary-600 hover:bg-primary-50/40 text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-11 h-11 rounded-lg bg-primary-700 text-white flex items-center justify-center">
                <Briefcase size={20} aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-ink-900">{t('onboard.roleWorker')}</p>
              <p className="text-xs text-ink-500 leading-relaxed">{t('onboard.roleWorkerDesc')}</p>
            </button>

            <button
              type="button"
              onClick={() => handleRoleChoice('customer')}
              className="p-5 rounded-xl border border-surface-300 bg-surface-50 hover:border-primary-600 hover:bg-primary-50/40 text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-11 h-11 rounded-lg bg-primary-50 border border-primary-200 text-primary-700 flex items-center justify-center">
                <Users size={20} aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-ink-900">{t('onboard.roleCustomer')}</p>
              <p className="text-xs text-ink-500 leading-relaxed">{t('onboard.roleCustomerDesc')}</p>
            </button>
          </div>

          {/* Persistent Voice Answer Bar on Role Step */}
          <OnboardingVoiceAnswerBar
            isSupported={isSupported}
            isListening={isListening}
            status={status}
            transcript={transcript}
            interimTranscript={interimTranscript}
            error={error}
            permissionDenied={permissionDenied}
            speechServiceUnavailable={speechServiceUnavailable}
            useTypingMode={useTypingMode || speechServiceUnavailable}
            onToggleTyping={() => setUseTypingMode((v) => !v)}
            onMicToggle={handleStepMicToggle}
            onTranscriptChange={setTranscript}
            onReset={resetTranscript}
            onSubmit={handleRoleVoiceConfirm}
            submitLabel={t('common.confirm')}
            placeholder='Say or type "I am looking for work" or "I am hiring workers"...'
            speechLocale={SPEECH_LANG_CODES[language]}
            feedback={stepFeedback}
          />
        </Card>
      )}

      {/* Stage 3: Step-by-Step Conversational Questions */}
      {stage === 'questions' && currentQuestion && (
        <Card padding="lg" className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleStepBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {t('common.back')}
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-primary-700 tabular-nums">
                {t('onboard.stepProgress', {
                  current: questionIndex + 1,
                  total: activeQuestions.length,
                })}
              </span>
              <button
                type="button"
                onClick={() => speakPrompt(getQuestionText(currentQuestion))}
                aria-label="Read question aloud"
                className="p-2 rounded-lg border border-surface-300 text-ink-700 hover:bg-surface-100 cursor-pointer"
              >
                <Volume2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-surface-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-700 transition-all duration-200"
              style={{ width: `${Math.round(((questionIndex + 1) / activeQuestions.length) * 100)}%` }}
            />
          </div>

          <h1 className="font-display text-2xl font-semibold text-ink-900">
            {getQuestionText(currentQuestion)}
          </h1>

          {/* Context-relevant quick-tap chips so users never struggle */}
          {currentQuestion === 'trade' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROFESSIONS.map((prof) => {
                const active = draft.profession === prof;
                return (
                  <button
                    key={prof}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => ({ ...prev, profession: prof }));
                      if (!getCurrentInputValue()) {
                        setTranscript(PROFESSION_LABELS[prof]);
                      }
                    }}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors
                      ${active
                        ? 'bg-primary-700 text-white border-primary-800'
                        : 'bg-surface-50 text-ink-900 border-surface-300 hover:border-primary-500'
                      }`}
                  >
                    <ProfessionIcon profession={prof} size={16} />
                    <span>{tProfession(prof)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion === 'locality' && (
            <div className="flex flex-wrap gap-2">
              {KNOWN_LOCALITIES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setTranscript(loc)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors
                    ${transcript === loc
                      ? 'bg-primary-700 text-white border-primary-800'
                      : 'bg-surface-50 text-ink-800 border-surface-300 hover:border-primary-500'
                    }`}
                >
                  <MapPin size={13} aria-hidden="true" />
                  {loc}
                </button>
              ))}
            </div>
          )}

          {currentQuestion === 'availability' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ['available', t('hire.available')],
                  ['busy', t('hire.busy')],
                  ['unavailable', t('hire.unavailable')],
                ] as [Availability, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, availability: val }));
                    applyAnswerAndAdvance(val);
                  }}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer transition-colors
                    ${draft.availability === val
                      ? 'bg-primary-700 text-white border-primary-800'
                      : 'bg-surface-50 text-ink-900 border-surface-300 hover:border-primary-500'
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <OnboardingVoiceAnswerBar
            isSupported={isSupported}
            isListening={isListening}
            status={status}
            transcript={transcript}
            interimTranscript={interimTranscript}
            error={error}
            permissionDenied={permissionDenied}
            speechServiceUnavailable={speechServiceUnavailable}
            useTypingMode={useTypingMode || speechServiceUnavailable}
            onToggleTyping={() => setUseTypingMode((v) => !v)}
            onMicToggle={handleStepMicToggle}
            onTranscriptChange={setTranscript}
            onReset={resetTranscript}
            onSubmit={applyAnswerAndAdvance}
            submitLabel={t('onboard.nextStep')}
            placeholder={t('onboard.typeAnswer')}
            speechLocale={SPEECH_LANG_CODES[language]}
            feedback={stepFeedback}
            optionalSkipLabel={
              currentQuestion === 'wage' || currentQuestion === 'customerNote'
                ? t('onboard.skipOptional')
                : undefined
            }
            onSkip={() => applyAnswerAndAdvance('', true)}
          />
        </Card>
      )}

      {/* Stage 4: Review, Inline Edit, Confirm & Redirect */}
      {stage === 'review' && (
        <Card padding="lg" className="space-y-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleStepBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {t('common.back')}
            </button>
            <Badge variant="success">
              {draft.role === 'worker' ? t('onboard.roleWorker') : t('onboard.roleCustomer')}
            </Badge>
          </div>

          <div>
            <h1 className="font-display text-2xl font-semibold text-ink-900">
              {t('onboard.reviewTitle')}
            </h1>
            <p className="text-sm text-ink-500 mt-1">{t('onboard.reviewSubtitle')}</p>
          </div>

          <div className="divide-y divide-surface-200 border border-surface-300 rounded-xl bg-surface-50 px-4">
            <ReviewRow
              label="Name"
              value={draft.name}
              isEditing={editingReviewField === 'name'}
              onEdit={() => setEditingReviewField(editingReviewField === 'name' ? null : 'name')}
              editNode={
                <Input
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                />
              }
            />
            <ReviewRow
              label="Phone"
              value={draft.phone}
              isEditing={editingReviewField === 'phone'}
              onEdit={() => setEditingReviewField(editingReviewField === 'phone' ? null : 'phone')}
              editNode={
                <Input
                  value={draft.phone}
                  onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
                />
              }
            />
            <ReviewRow
              label="Locality"
              value={draft.locality}
              isEditing={editingReviewField === 'locality'}
              onEdit={() => setEditingReviewField(editingReviewField === 'locality' ? null : 'locality')}
              editNode={
                <Input
                  value={draft.locality}
                  onChange={(e) => setDraft((p) => ({ ...p, locality: e.target.value }))}
                />
              }
            />

            {draft.role === 'worker' && (
              <>
                <ReviewRow
                  label="Trade & Skills"
                  value={`${draft.profession ? tProfession(draft.profession) : '—'}${draft.skills.length > 0 ? ` (${draft.skills.join(', ')})` : ''}`}
                  isEditing={editingReviewField === 'trade'}
                  onEdit={() => setEditingReviewField(editingReviewField === 'trade' ? null : 'trade')}
                  editNode={
                    <Input
                      value={draft.skills.join(', ')}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          skills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        }))
                      }
                    />
                  }
                />
                <ReviewRow
                  label="Experience"
                  value={`${draft.experience || '0'} years`}
                  isEditing={editingReviewField === 'experience'}
                  onEdit={() => setEditingReviewField(editingReviewField === 'experience' ? null : 'experience')}
                  editNode={
                    <Input
                      type="number"
                      value={draft.experience}
                      onChange={(e) => setDraft((p) => ({ ...p, experience: e.target.value }))}
                    />
                  }
                />
                <ReviewRow
                  label="Expected Wage"
                  value={draft.wage ? `₹${Number(draft.wage).toLocaleString('en-IN')}/day` : 'Not specified'}
                  isEditing={editingReviewField === 'wage'}
                  onEdit={() => setEditingReviewField(editingReviewField === 'wage' ? null : 'wage')}
                  editNode={
                    <Input
                      type="number"
                      value={draft.wage}
                      onChange={(e) => setDraft((p) => ({ ...p, wage: e.target.value }))}
                    />
                  }
                />
                <ReviewRow
                  label="Availability"
                  value={draft.availability}
                  isEditing={false}
                  onEdit={() => {
                    setQuestionIndex(WORKER_QUESTIONS.indexOf('availability'));
                    setStage('questions');
                  }}
                />
              </>
            )}

            {draft.role === 'customer' && draft.customerNote && (
              <ReviewRow
                label="Notes"
                value={draft.customerNote}
                isEditing={editingReviewField === 'customerNote'}
                onEdit={() =>
                  setEditingReviewField(editingReviewField === 'customerNote' ? null : 'customerNote')
                }
                editNode={
                  <Input
                    value={draft.customerNote}
                    onChange={(e) => setDraft((p) => ({ ...p, customerNote: e.target.value }))}
                  />
                }
              />
            )}
          </div>

          {isSupported && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-100 border border-surface-300">
              <span className="text-xs text-ink-700">
                {isListening ? t('voice.listening') : 'Say "Confirm" to save or tap the button below.'}
              </span>
              <Button
                variant={isListening ? 'danger' : 'outline'}
                size="sm"
                onClick={handleReviewVoiceCommand}
              >
                {isListening ? (
                  <><Square size={13} fill="currentColor" className="mr-1.5" aria-hidden="true" />{t('voice.stopListening')}</>
                ) : (
                  <><Mic size={14} className="mr-1.5" aria-hidden="true" />Speak &ldquo;Confirm&rdquo;</>
                )}
              </Button>
            </div>
          )}

          {stepFeedback && (
            <p className="text-xs text-amber-900 bg-accent-amber-light border border-amber-200 rounded-lg px-3 py-2">
              {stepFeedback}
            </p>
          )}

          <Button size="lg" fullWidth onClick={handleConfirmAndSaveProfile}>
            <Check size={17} className="mr-2" aria-hidden="true" />
            {t('onboard.confirmAndSave')}
          </Button>
        </Card>
      )}
    </div>
  );
}

function ReviewRow({
  label,
  value,
  isEditing,
  onEdit,
  editNode,
}: {
  label: string;
  value: string;
  isEditing: boolean;
  onEdit: () => void;
  editNode?: React.ReactNode;
}) {
  return (
    <div className="py-3 flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <span className="text-xs font-medium text-ink-500 block">{label}</span>
        {isEditing && editNode ? (
          <div className="mt-1.5">{editNode}</div>
        ) : (
          <span className="text-sm font-semibold text-ink-900 break-words">{value || '—'}</span>
        )}
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        className="text-xs font-semibold text-primary-700 hover:text-primary-800 inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-surface-200 cursor-pointer shrink-0"
      >
        <Edit2 size={13} aria-hidden="true" />
        {isEditing ? 'Done' : 'Edit'}
      </button>
    </div>
  );
}

function OnboardingVoiceAnswerBar({
  isSupported,
  isListening,
  status,
  transcript,
  interimTranscript,
  error,
  permissionDenied,
  speechServiceUnavailable = false,
  useTypingMode,
  onToggleTyping,
  onMicToggle,
  onTranscriptChange,
  onReset,
  onSubmit,
  submitLabel,
  placeholder,
  speechLocale,
  feedback,
  optionalSkipLabel,
  onSkip,
}: {
  isSupported: boolean;
  isListening: boolean;
  status: string;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  permissionDenied: boolean;
  speechServiceUnavailable?: boolean;
  useTypingMode: boolean;
  onToggleTyping: () => void;
  onMicToggle: () => void;
  onTranscriptChange: (val: string) => void;
  onReset: () => void;
  onSubmit: (val: string) => void;
  submitLabel: string;
  placeholder: string;
  speechLocale: string;
  feedback: string | null;
  optionalSkipLabel?: string;
  onSkip?: () => void;
}) {
  const { t } = useLanguage();
  const displayValue = isListening && interimTranscript
    ? `${transcript} ${interimTranscript}`.trim()
    : transcript;

  return (
    <div className="space-y-4">
      {!useTypingMode && isSupported && (
        <div
          className={`rounded-xl border p-5 flex flex-col items-center text-center transition-colors
            ${isListening
              ? 'bg-accent-red-light/55 border-red-200'
              : 'bg-surface-100 border-surface-300'
            }`}
        >
          <button
            type="button"
            onClick={onMicToggle}
            aria-label={isListening ? t('voice.stopListening') : t('voice.tapToSpeak')}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-colors cursor-pointer
              ${isListening
                ? 'bg-accent-red text-white hover:bg-red-800'
                : 'bg-primary-700 text-white hover:bg-primary-800'
              }`}
          >
            {isListening ? (
              <Square size={26} fill="currentColor" aria-hidden="true" />
            ) : (
              <Mic size={32} aria-hidden="true" />
            )}
          </button>

          {isListening && (
            <div className="flex items-center justify-center gap-1.5 h-5 mt-3" aria-hidden="true">
              <span className="w-1 h-4 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '0ms' }} />
              <span className="w-1 h-5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '150ms' }} />
              <span className="w-1 h-3.5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '300ms' }} />
              <span className="w-1 h-5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '120ms' }} />
            </div>
          )}

          <p className="mt-3 text-sm font-semibold text-ink-900">
            {isListening
              ? t('voice.listening')
              : status === 'processing'
                ? 'Requesting microphone access...'
                : t('onboard.speakAnswer')}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-500">
            {speechLocale}
          </p>
        </div>
      )}

      {!isSupported && (
        <p className="text-xs text-amber-900 bg-accent-amber-light border border-amber-200 rounded-lg px-3 py-2">
          {t('voice.unsupported')}
        </p>
      )}

      {error && (
        <div
          className={`p-3 rounded-lg border text-xs space-y-2 ${
            speechServiceUnavailable
              ? 'bg-accent-amber-light border-amber-200 text-amber-900'
              : 'bg-accent-red-light border-red-200 text-red-800'
          }`}
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {!permissionDenied && !speechServiceUnavailable && isSupported && (
            <Button size="sm" variant="outline" onClick={onMicToggle}>
              <RefreshCw size={13} className="mr-1.5" aria-hidden="true" />
              {t('voice.retry')}
            </Button>
          )}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-ink-500">{t('onboard.typeAnswer')}</span>
          {isSupported && (
            <button
              type="button"
              onClick={onToggleTyping}
              className="text-xs font-semibold text-primary-700 hover:text-primary-800 inline-flex items-center gap-1 cursor-pointer"
            >
              {useTypingMode ? <><Mic size={13} aria-hidden="true" />{t('voice.switchToMic')}</> : <><Keyboard size={13} aria-hidden="true" />{t('voice.typeFallback')}</>}
            </button>
          )}
        </div>
        <Input
          value={displayValue}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder={placeholder}
          aria-label={t('onboard.typeAnswer')}
        />
      </div>

      {feedback && (
        <p className="text-xs text-amber-900 bg-accent-amber-light border border-amber-200 rounded-lg px-3 py-2">
          {feedback}
        </p>
      )}

      <div className="flex flex-wrap gap-2.5">
        {transcript && (
          <Button type="button" variant="outline" onClick={onReset}>
            {t('voice.retry')}
          </Button>
        )}
        {optionalSkipLabel && onSkip && (
          <Button type="button" variant="ghost" onClick={onSkip}>
            {optionalSkipLabel}
          </Button>
        )}
        <Button
          type="button"
          className="flex-1"
          disabled={!displayValue.trim()}
          onClick={() => onSubmit(displayValue)}
        >
          {submitLabel}
          <ArrowRight size={16} className="ml-2" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
