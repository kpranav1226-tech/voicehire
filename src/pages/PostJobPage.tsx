// ============================================================
// VoiceHire — Post / Edit Job Page (Voice-First Customer Journey)
// Flow: Speak -> Transcript -> Extracted Details -> Preview -> Confirm & Publish -> Matches
// ============================================================

import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic, ArrowLeft, Check, Sparkles,
  AlertTriangle, Eye, Keyboard, MapPin, Calendar, IndianRupee
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { TextArea } from '../components/ui/TextArea';
import { VoiceInput } from '../components/voice/VoiceInput';
import { TapToTalkControl } from '../components/voice/TapToTalkControl';
import { Badge } from '../components/ui/Badge';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import { StarRating } from '../components/ui/StarRating';
import { PROFESSION_LABELS } from '../types/index.ts';
import { useLanguage } from '../i18n/useLanguage.ts';
import type { Job, Profession } from '../types/index.ts';
import { saveJob, generateId, getWorkers, getCurrentUser, getJobById } from '../store/index.ts';
import { matchWorkersToJob, getMatchLabel } from '../engine/matching.ts';
import { createBooking, selectWorkerForBooking } from '../engine/booking.ts';
import { parseCustomerJobSpeech } from '../engine/speechParser.ts';
import type { UncertainFields } from '../engine/speechParser.ts';
import {
  extractJobFormUpdate,
  getMissingJobFields,
  type JobMissingField,
} from '../engine/fastFormExtractor.ts';
import { speakInLanguage, stopSpeaking } from '../engine/tts.ts';
import { formatJobPublishedSpeech, formatRupeesSpoken } from '../engine/conversationalFormatter.ts';
import { useAssistant } from '../assistant/useAssistant.ts';

type Step = 'speak' | 'details' | 'preview' | 'matches';

const CUSTOMER_VOICE_EXAMPLES = [
  'I need a painter to paint two rooms in Chittoor this Saturday. My budget is five thousand rupees.',
  'Bathroom pipe leak repair in Kuppam tomorrow, budget 3500 rupees, materials provided.',
  'Need an electrician for fan and switch wiring in Tirupati Road Chittoor.',
];

export function PostJobPage() {
  const { language, t, tProfession, ttsEnabled } = useLanguage();
  const { registerFormBridge } = useAssistant();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedWorkerId = searchParams.get('workerId');
  const editJobId = searchParams.get('editJobId');
  const existingJob = editJobId ? getJobById(editJobId) : undefined;

  const [step, setStep] = useState<Step>(existingJob ? 'details' : 'speak');
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [uncertain, setUncertain] = useState<UncertainFields>({});
  const [formData, setFormData] = useState({
    title: existingJob?.title || '',
    category: (existingJob?.category || '') as string,
    description: existingJob?.description || '',
    location: existingJob?.location || '',
    preferredDate: existingJob?.preferredDate || '',
    budget: existingJob ? existingJob.budget.toString() : '',
    materialsStatus: existingJob
      ? (existingJob.materialsProvided ? 'yes' : 'no')
      : ('' as '' | 'yes' | 'no'),
    requirements: existingJob?.requirements || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedJob, setSavedJob] = useState<Job | null>(null);
  const [assistantFeedback, setAssistantFeedback] = useState<string | null>(null);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [awaitingPublishConfirm, setAwaitingPublishConfirm] = useState(false);

  const missingFields = getMissingJobFields(formData);
  const activeMissingField: JobMissingField | null = missingFields[0] ?? null;

  const missingQuestionMap: Record<JobMissingField, string> = {
    category: 'What kind of worker do you need?',
    description: 'What work do you need done?',
    location: 'Where is the work located?',
    preferredDate: 'When do you need the work done?',
    budget: 'What is your budget in rupees?',
  };

  const currentPrompt = awaitingPublishConfirm
    ? `You're looking for a ${formData.category ? PROFESSION_LABELS[formData.category as Profession].toLowerCase() : 'worker'} in ${formData.location} for ${formatRupeesSpoken(Number(formData.budget))}. Should I publish this job?`
    : activeMissingField
      ? missingQuestionMap[activeMissingField]
      : 'All required details are filled! Say "Submit" or tap Preview to review.';

  function speakShort(text: string) {
    if (!ttsEnabled || !text.trim()) return;
    setIsAssistantSpeaking(true);
    const started = speakInLanguage(text, language, {
      onEnd: () => setIsAssistantSpeaking(false),
    });
    if (!started) setIsAssistantSpeaking(false);
  }

  function handleTapToTalkUtterance(utterance: string) {
    setSpokenTranscript(utterance);
    if (awaitingPublishConfirm) {
      const cmd = extractJobFormUpdate(utterance, formData, activeMissingField).command;
      if (cmd === 'confirm' || cmd === 'submit') {
        setAwaitingPublishConfirm(false);
        handleConfirmAndPublish();
        return;
      }
      if (cmd === 'cancel') {
        setAwaitingPublishConfirm(false);
        setAssistantFeedback('Okay, cancelled publishing.');
        speakShort('Okay, you can keep editing.');
        return;
      }
    }

    const res = extractJobFormUpdate(utterance, formData, activeMissingField);

    if (res.command === 'go_back') {
      navigate('/hire');
      return;
    }
    if (res.command === 'repeat') {
      speakShort(currentPrompt);
      return;
    }
    if (res.command === 'cancel') {
      setAwaitingPublishConfirm(false);
      setAssistantFeedback('Cancelled.');
      return;
    }
    if (res.command === 'submit') {
      if (res.missingRequired.length === 0) {
        setAwaitingPublishConfirm(true);
        const summary = `You're looking for a ${formData.category ? PROFESSION_LABELS[formData.category as Profession].toLowerCase() : 'worker'} in ${formData.location} for ${formatRupeesSpoken(Number(formData.budget))}. Should I publish this job?`;
        setAssistantFeedback('Ready to publish — please confirm.');
        speakShort(summary);
      } else {
        const q = res.nextQuestion || 'Please fill in the remaining details first.';
        setAssistantFeedback(q);
        speakShort(q);
      }
      return;
    }

    setFormData(res.updatedForm);
    setErrors({});

    if (step === 'speak' && res.newlyFilled.length > 0) {
      setStep('details');
    }

    if (res.missingRequired.length === 0) {
      setAwaitingPublishConfirm(true);
      const summary = `${res.acknowledgement} You're looking for a ${res.updatedForm.category ? PROFESSION_LABELS[res.updatedForm.category as Profession].toLowerCase() : 'worker'} in ${res.updatedForm.location} for ${formatRupeesSpoken(Number(res.updatedForm.budget))}. Should I publish this job?`;
      setAssistantFeedback('All required fields filled — confirm to publish.');
      speakShort(summary);
    } else if (res.nextQuestion) {
      setAwaitingPublishConfirm(false);
      const reply = res.newlyFilled.length > 0 ? `${res.acknowledgement} ${res.nextQuestion}` : res.acknowledgement;
      setAssistantFeedback(reply);
      speakShort(reply);
    }
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!formData.title.trim()) e.title = 'Please enter or confirm a job title';
    if (!formData.category) e.category = 'Please select a trade category';
    if (!formData.description.trim()) e.description = 'Work description is required';
    if (!formData.location.trim()) e.location = 'Please enter or confirm your locality';
    if (!formData.preferredDate) e.preferredDate = 'Please select or confirm a preferred date';
    if (!formData.budget || Number(formData.budget) <= 0) e.budget = 'Please enter a valid budget in rupees';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const bridgeHandlerRef = useRef<(text: string) => string | void>(() => {});
  useEffect(() => {
    bridgeHandlerRef.current = (utterance: string) => {
      handleTapToTalkUtterance(utterance);
      return 'Updated the job form.';
    };
  });

  useEffect(() => {
    registerFormBridge((utterance) => bridgeHandlerRef.current(utterance));
    return () => registerFormBridge(null);
  }, [registerFormBridge]);

  function handleVoiceTranscriptComplete(transcript: string) {
    const parsed = parseCustomerJobSpeech(transcript);
    setSpokenTranscript(transcript);
    setUncertain(parsed.uncertain);
    setFormData({
      title: parsed.title,
      category: parsed.category,
      description: parsed.description,
      location: parsed.location,
      preferredDate: parsed.preferredDate,
      budget: parsed.budget,
      materialsStatus:
        parsed.materialsProvided === true
          ? 'yes'
          : parsed.materialsProvided === false
            ? 'no'
            : '',
      requirements: parsed.requirements,
    });
    setErrors({});
    setStep('details');
  }

  function handleGoToPreview(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setStep('preview');
  }

  function handleConfirmAndPublish() {
    if (!validate()) {
      setStep('details');
      return;
    }

    const customerId = getCurrentUser()?.id ?? existingJob?.customerId ?? 'current_user';
    const job: Job = {
      id: existingJob?.id ?? generateId('j'),
      customerId,
      title: formData.title.trim(),
      category: formData.category as Profession,
      description: formData.description.trim(),
      location: formData.location.trim(),
      preferredDate: formData.preferredDate,
      budget: Number(formData.budget),
      materialsProvided: formData.materialsStatus === 'yes',
      requirements: formData.requirements.trim(),
      status: existingJob?.status ?? 'open',
      createdAt: existingJob?.createdAt ?? new Date().toISOString(),
      isDemo: existingJob?.isDemo ?? false,
    };

    saveJob(job);
    setSavedJob(job);
    setStep('matches');
    if (ttsEnabled) {
      const matchedWorkers = matchWorkersToJob(job, getWorkers());
      speakInLanguage(formatJobPublishedSpeech(job, matchedWorkers.length), language);
    }
  }

  function handleSelectWorker(workerId: string) {
    if (!savedJob) return;
    const customerId = getCurrentUser()?.id ?? 'c1';
    const booking = createBooking(savedJob.id, workerId, customerId);
    selectWorkerForBooking(booking.id, workerId);
    navigate('/bookings');
  }

  const professionOptions = (Object.keys(PROFESSION_LABELS) as Profession[]).map((value) => ({
    value,
    label: tProfession(value),
  }));

  // Step Indicator Header
  const stepIndex = step === 'speak' ? 1 : step === 'details' ? 2 : step === 'preview' ? 3 : 4;

  if (step === 'speak') {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <button
          type="button"
          onClick={() => navigate('/hire')}
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to workers
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
              {t('postJob.titleSpeak')}
            </h1>
            <p className="text-sm text-ink-500 mt-1">
              Speak naturally about the work, area, date, and budget. We will extract the details for you to confirm.
            </p>
          </div>
          <span className="text-xs font-semibold text-primary-700 shrink-0">
            Step {stepIndex} of 4 · Speak
          </span>
        </div>

        <TapToTalkControl
          prompt={currentPrompt}
          feedback={assistantFeedback}
          isSpeaking={isAssistantSpeaking}
          confirmationRequired={awaitingPublishConfirm}
          onConfirm={handleConfirmAndPublish}
          onCancelConfirmation={() => setAwaitingPublishConfirm(false)}
          onRepeat={() => speakShort(currentPrompt)}
          onStopSpeaking={() => {
            stopSpeaking();
            setIsAssistantSpeaking(false);
          }}
          onUtterance={handleTapToTalkUtterance}
          placeholder="Or type: I need a painter in Chittoor tomorrow budget 3000..."
          examples={CUSTOMER_VOICE_EXAMPLES}
        />

        <details className="text-xs text-ink-500">
          <summary className="cursor-pointer font-medium hover:text-ink-900">
            Prefer step-by-step transcript editing?
          </summary>
          <Card padding="md" className="mt-2 border-primary-200">
            <VoiceInput
              onComplete={handleVoiceTranscriptComplete}
              placeholder="e.g., I need a painter to paint two rooms in Chittoor this Saturday. My budget is five thousand rupees."
              label={t('postJob.speakLabel')}
              confirmLabel={t('postJob.extractBtn')}
              initialValue={spokenTranscript}
              examples={CUSTOMER_VOICE_EXAMPLES}
            />
          </Card>
        </details>

        <div className="text-center">
          <button
            type="button"
            onClick={() => setStep('details')}
            className="text-xs font-medium text-ink-500 hover:text-ink-900 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Keyboard size={14} aria-hidden="true" />
            {t('postJob.manualLink')}
          </button>
        </div>
      </div>
    );
  }

  if (step === 'preview') {
    const categoryLabel = formData.category
      ? PROFESSION_LABELS[formData.category as Profession]
      : 'Unassigned';

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <button
          type="button"
          onClick={() => setStep('details')}
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to edit details
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
              {t('postJob.titlePreview')}
            </h1>
            <p className="text-sm text-ink-500 mt-1">
              Verify every detail below before publishing your request to local Chittoor workers.
            </p>
          </div>
          <span className="text-xs font-semibold text-primary-700 shrink-0">
            Step 3 of 4 · Preview
          </span>
        </div>

        <Card padding="lg" className="space-y-5 border-primary-200">
          <div className="flex items-start gap-3.5">
            {formData.category && (
              <div className="w-12 h-12 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                <ProfessionIcon profession={formData.category as Profession} size={22} />
              </div>
            )}
            <div>
              <Badge variant="success">{categoryLabel}</Badge>
              <h2 className="text-xl font-bold text-ink-900 mt-1.5">{formData.title}</h2>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
              <p className="text-xs text-ink-500 inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> Location</p>
              <p className="text-sm font-semibold text-ink-900 mt-0.5">{formData.location}</p>
            </div>
            <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
              <p className="text-xs text-ink-500 inline-flex items-center gap-1"><Calendar size={12} aria-hidden="true" /> Date</p>
              <p className="text-sm font-semibold text-ink-900 mt-0.5">
                {new Date(formData.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
              <p className="text-xs text-ink-500 inline-flex items-center gap-1"><IndianRupee size={12} aria-hidden="true" /> Budget</p>
              <p className="text-sm font-semibold text-primary-700 mt-0.5">₹{Number(formData.budget).toLocaleString('en-IN')}</p>
            </div>
            <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
              <p className="text-xs text-ink-500">Materials</p>
              <p className="text-sm font-semibold text-ink-900 mt-0.5">
                {formData.materialsStatus === 'yes'
                  ? 'Customer provides'
                  : formData.materialsStatus === 'no'
                    ? 'Worker brings'
                    : 'To be discussed'}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1">Scope &amp; Description</h3>
            <p className="text-sm text-ink-800 leading-relaxed">{formData.description}</p>
          </div>

          {formData.requirements && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1">Additional Requirements</h3>
              <p className="text-sm text-ink-800 leading-relaxed">{formData.requirements}</p>
            </div>
          )}
        </Card>

        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <Button type="button" variant="outline" onClick={() => setStep('details')} fullWidth>
            Edit Details
          </Button>
          <Button type="button" onClick={handleConfirmAndPublish} fullWidth size="lg">
            <Check size={17} className="mr-2" aria-hidden="true" />
            {existingJob ? t('common.save') : t('postJob.publishBtn')}
          </Button>
        </div>
      </div>
    );
  }

  if (step === 'matches' && savedJob) {
    const workers = getWorkers();
    const matches = matchWorkersToJob(savedJob, workers);

    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-primary-50 border border-primary-200 rounded-xl p-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-primary-700 text-white flex items-center justify-center shrink-0">
            <Check size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-ink-900">
              {existingJob ? 'Job Updated' : t('postJob.publishedTitle')}
            </h2>
            <p className="text-sm text-ink-700 mt-0.5">
              {savedJob.title} · {savedJob.location} · ₹{savedJob.budget.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <Card padding="lg">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-primary-700" aria-hidden="true" />
              <h3 className="text-base font-bold text-ink-900">Matching Local Workers</h3>
            </div>
            <span className="text-xs text-ink-500">Select a worker to start booking</span>
          </div>

          {matches.length === 0 ? (
            <p className="text-sm text-ink-500 text-center py-8">
              No matching workers found at this time.
            </p>
          ) : (
            <div className="space-y-3">
              {matches.slice(0, 5).map((match) => {
                const worker = workers.find((w) => w.id === match.workerId);
                if (!worker) return null;
                const matchLabel = getMatchLabel(match.score);
                const isPreselected = preselectedWorkerId === worker.id;

                return (
                  <div
                    key={match.workerId}
                    className={`p-4 rounded-xl border transition-colors space-y-3
                      ${isPreselected ? 'border-primary-600 bg-primary-50/50' : 'border-surface-300 bg-surface-50/60'}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                          <ProfessionIcon profession={worker.profession} size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold text-ink-900">{worker.name}</h4>
                            {isPreselected && <Badge variant="info">Preferred</Badge>}
                            <Badge variant={match.score >= 60 ? 'success' : 'warning'}>
                              <span className="tabular-nums">{match.score}%</span> · {matchLabel.text}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ink-500 tabular-nums">
                            <span>{PROFESSION_LABELS[worker.profession]}</span>
                            <span>·</span>
                            <span>{worker.location}</span>
                            <span>·</span>
                            <span>₹{worker.minimumWage}/day</span>
                            <span>·</span>
                            <StarRating rating={worker.rating} size={12} />
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleSelectWorker(worker.id)}
                        className="shrink-0"
                      >
                        Select Worker
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {match.reasons.map((r) => (
                        <span
                          key={r.factor}
                          title={r.detail}
                          className="text-[11px] text-ink-700 bg-white border border-surface-200 px-2 py-0.5 rounded tabular-nums"
                        >
                          {r.label}: {r.score}%
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button variant="outline" onClick={() => navigate('/bookings')} fullWidth>
            View My Bookings
          </Button>
          <Button onClick={() => navigate('/hire')} fullWidth>
            Back to Directory
          </Button>
        </div>
      </div>
    );
  }

  // Stage 2: Confirm & Edit Extracted Job Details Form
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (existingJob ? navigate('/hire') : setStep('speak'))}
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {existingJob ? 'Back to workers' : 'Back to microphone'}
        </button>
        <span className="text-xs font-semibold text-primary-700">
          Step 2 of 4 · Confirm Details
        </span>
      </div>

      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
          {existingJob ? 'Edit Job Request' : t('postJob.titleConfirm')}
        </h1>
        <p className="text-sm text-ink-500 mt-1">
          {spokenTranscript
            ? 'Review what we extracted from your voice. Unmentioned fields are left empty for you to fill.'
            : 'Fill in the details below, or switch back to voice at any time.'}
        </p>
      </div>

      {!existingJob && (
        <TapToTalkControl
          compact
          prompt={currentPrompt}
          feedback={assistantFeedback}
          isSpeaking={isAssistantSpeaking}
          confirmationRequired={awaitingPublishConfirm}
          onConfirm={handleConfirmAndPublish}
          onCancelConfirmation={() => setAwaitingPublishConfirm(false)}
          onRepeat={() => speakShort(currentPrompt)}
          onStopSpeaking={() => {
            stopSpeaking();
            setIsAssistantSpeaking(false);
          }}
          onUtterance={handleTapToTalkUtterance}
          placeholder='Say or type e.g. "My budget is 4000" or "Change location to Tirupati"'
        />
      )}

      {spokenTranscript && (
        <div className="p-3.5 rounded-lg bg-surface-100 border border-surface-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-sm text-ink-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 block">
              Spoken Transcript
            </span>
            &ldquo;{spokenTranscript}&rdquo;
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setStep('speak')} className="shrink-0">
            <Mic size={14} className="mr-1.5" aria-hidden="true" />
            Re-record
          </Button>
        </div>
      )}

      <form onSubmit={handleGoToPreview} className="space-y-5">
        <Card padding="lg">
          <div className="space-y-5">
            <Input
              label="Job Title"
              placeholder="e.g., Paint two rooms in Chittoor"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              error={errors.title}
            />

            <div>
              <Select
                label="Trade Category"
                options={professionOptions}
                placeholder="Select a trade"
                value={formData.category}
                onChange={(e) => {
                  setFormData({ ...formData, category: e.target.value });
                  setUncertain((prev) => ({ ...prev, category: undefined }));
                }}
                error={errors.category}
              />
              {uncertain.category && (
                <p className="text-xs text-amber-800 bg-accent-amber-light border border-amber-200 rounded px-2.5 py-1.5 mt-1.5 flex items-start gap-1.5">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{uncertain.category}</span>
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="job-description" className="text-sm font-medium text-ink-700">
                  Description &amp; Scope
                </label>
                {!existingJob && (
                  <button
                    type="button"
                    onClick={() => setStep('speak')}
                    className="text-xs font-semibold text-primary-700 hover:text-primary-800 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary-50 border border-primary-200 cursor-pointer transition-colors"
                  >
                    <Mic size={13} aria-hidden="true" />
                    Speak again
                  </button>
                )}
              </div>
              <TextArea
                id="job-description"
                placeholder="Describe the work in detail..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                error={errors.description}
                rows={3}
              />
            </div>

            <div>
              <Input
                label="Locality / Area"
                placeholder="e.g., Chittoor Town, Kuppam, Tirupati Road"
                value={formData.location}
                onChange={(e) => {
                  setFormData({ ...formData, location: e.target.value });
                  setUncertain((prev) => ({ ...prev, location: undefined }));
                }}
                error={errors.location}
              />
              {uncertain.location && (
                <p className="text-xs text-amber-800 bg-accent-amber-light border border-amber-200 rounded px-2.5 py-1.5 mt-1.5 flex items-start gap-1.5">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{uncertain.location}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Preferred Date"
                  type="date"
                  value={formData.preferredDate}
                  onChange={(e) => {
                    setFormData({ ...formData, preferredDate: e.target.value });
                    setUncertain((prev) => ({ ...prev, preferredDate: undefined }));
                  }}
                  error={errors.preferredDate}
                />
                {uncertain.preferredDate && (
                  <p className="text-xs text-amber-800 bg-accent-amber-light border border-amber-200 rounded px-2.5 py-1.5 mt-1.5 flex items-start gap-1.5">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{uncertain.preferredDate}</span>
                  </p>
                )}
              </div>

              <div>
                <Input
                  label="Estimated Budget (₹)"
                  type="number"
                  placeholder="e.g., 5000"
                  value={formData.budget}
                  onChange={(e) => {
                    setFormData({ ...formData, budget: e.target.value });
                    setUncertain((prev) => ({ ...prev, budget: undefined }));
                  }}
                  error={errors.budget}
                />
                {uncertain.budget && (
                  <p className="text-xs text-amber-800 bg-accent-amber-light border border-amber-200 rounded px-2.5 py-1.5 mt-1.5 flex items-start gap-1.5">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{uncertain.budget}</span>
                  </p>
                )}
              </div>
            </div>

            <Select
              label="Materials Arrangement"
              options={[
                { value: 'yes', label: 'I will provide the materials on site' },
                { value: 'no', label: 'Worker should bring or quote materials' },
              ]}
              placeholder="Not specified yet (optional)"
              value={formData.materialsStatus}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  materialsStatus: e.target.value as '' | 'yes' | 'no',
                })
              }
            />

            <TextArea
              label="Special Requirements (optional)"
              placeholder="Timing constraints, tool expectations, or site notes..."
              value={formData.requirements}
              onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
              rows={2}
            />
          </div>
        </Card>

        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/hire')} fullWidth>
            {t('common.cancel')}
          </Button>
          <Button type="submit" fullWidth size="lg">
            <Eye size={17} className="mr-2" aria-hidden="true" />
            {t('postJob.previewBtn')}
          </Button>
        </div>
      </form>
    </div>
  );
}
