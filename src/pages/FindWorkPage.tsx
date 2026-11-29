// ============================================================
// VoiceHire — Find Work Page (Voice-First Worker Job Discovery)
// Flow: Speak -> Transcript -> Extracted Details -> Confirm/Edit -> Matching Jobs
// ============================================================

import { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin, Calendar, IndianRupee, Mic, Volume2, Square,
  CheckCircle, XCircle, ChevronRight, Briefcase,
  Sparkles, Check, X, AlertTriangle, RotateCcw
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import { VoiceInput } from '../components/voice/VoiceInput';
import { TapToTalkControl } from '../components/voice/TapToTalkControl';
import { LocationIndicator } from '../components/voice/LocationIndicator';
import { getOpenJobs, getWorkers, getCurrentUser, getWorkerById, getBookingsForWorker } from '../store/index.ts';
import { PROFESSION_LABELS } from '../types/index.ts';
import { useLanguage } from '../i18n/useLanguage.ts';
import { localizeJob } from '../engine/contentLocalizer.ts';
import { formatAssistantTemplate, formatDateForLang, formatRupeesForLang, getAssistantPhrase } from '../assistant/i18nReplies.ts';
import type { Job, Profession, Worker } from '../types/index.ts';
import { matchJobsToWorker, getMatchLabel } from '../engine/matching.ts';
import { createBooking, selectWorkerForBooking, acceptBooking } from '../engine/booking.ts';
import { parseWorkerJobSearchSpeech } from '../engine/speechParser.ts';
import type { UncertainFields } from '../engine/speechParser.ts';
import { extractFastJobSearchUpdate } from '../engine/fastFormExtractor.ts';
import { parseGlobalVoiceNavigation } from '../engine/voiceNavigation.ts';
import { speakInLanguage, stopSpeaking } from '../engine/tts.ts';
import { formatJobSearchSummarySpeech } from '../engine/conversationalFormatter.ts';

const PROFESSIONS = Object.entries(PROFESSION_LABELS) as [Profession, string][];

const WORKER_VOICE_EXAMPLES = [
  'I am looking for painting jobs in Chittoor.',
  'I need electrician work near Chittoor. I can work tomorrow.',
  'Looking for plumbing jobs in Kuppam, minimum 700 rupees per day.',
];

type VoiceStage = 'speak' | 'confirm' | 'results';

export function FindWorkPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cityParam = searchParams.get('city') || '';
  const stateParam = searchParams.get('state') || '';
  const scopeParam = searchParams.get('scope') === 'india' ? 'india' : undefined;
  const { language, setLanguage, t, tProfession, ttsEnabled } = useLanguage();
  const currentUser = getCurrentUser();
  const activeWorker = useMemo(() => {
    if (currentUser?.role === 'worker') {
      return getWorkerById(currentUser.id) ?? getWorkers()[0];
    }
    return getWorkers().find((w) => w.availability === 'available') ?? getWorkers()[0];
  }, [currentUser]);

  const [voiceStage, setVoiceStage] = useState<VoiceStage>('speak');
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [searchCriteria, setSearchCriteria] = useState({
    profession: '' as Profession | '',
    skillsText: '',
    location: '',
    availabilityHint: '' as '' | 'available_now' | 'available_tomorrow' | 'weekend',
    minimumWage: '',
  });
  const [uncertain, setUncertain] = useState<UncertainFields>({});
  const [voiceActiveFilter, setVoiceActiveFilter] = useState(false);

  // Browse controls
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortByMatch, setSortByMatch] = useState(true);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  function handleFastTapToTalkSearch(utterance: string) {
    const navAction = parseGlobalVoiceNavigation(utterance);
    if (navAction) {
      if (navAction.type === 'switch_language') {
        setLanguage(navAction.language, true);
        return;
      }
      if (navAction.type === 'go_back') {
        navigate(-1);
        return;
      }
      if (navAction.type === 'navigate') {
        if (ttsEnabled) speakInLanguage(navAction.spokenLabel, language);
        navigate(navAction.path);
        return;
      }
    }

    const extracted = extractFastJobSearchUpdate(utterance, searchCriteria);
    setSpokenTranscript(utterance);
    setSearchCriteria({
      profession: extracted.profession,
      skillsText: extracted.skillsText,
      location: extracted.location,
      availabilityHint: extracted.availabilityHint,
      minimumWage: extracted.minimumWage,
    });
    setUncertain(extracted.uncertain);
    setCategoryFilter(extracted.profession);
    setVoiceActiveFilter(true);
    setSortByMatch(true);
    setVoiceStage('results');

    const matchingJobs = getOpenJobs().filter(
      (j) => !extracted.profession || j.category === extracted.profession
    );
    if (ttsEnabled) {
      speakInLanguage(
        formatJobSearchSummarySpeech(matchingJobs, {
          locationLabel: extracted.location || undefined,
        }),
        language
      );
    }
  }

  function handleTranscriptConfirmed(transcript: string) {
    const parsed = parseWorkerJobSearchSpeech(transcript);
    setSpokenTranscript(transcript);
    setSearchCriteria({
      profession: parsed.profession,
      skillsText: parsed.skills.join(', '),
      location: parsed.location,
      availabilityHint: parsed.availabilityHint,
      minimumWage: parsed.minimumWage,
    });
    setUncertain(parsed.uncertain);
    setVoiceStage('confirm');
  }

  function handleApplyConfirmedSearch(e: React.FormEvent) {
    e.preventDefault();
    setCategoryFilter(searchCriteria.profession);
    setVoiceActiveFilter(true);
    setSortByMatch(true);
    setVoiceStage('results');

    const matchingJobs = getOpenJobs().filter(
      (j) => !searchCriteria.profession || j.category === searchCriteria.profession
    );
    if (ttsEnabled) {
      speakInLanguage(
        formatJobSearchSummarySpeech(matchingJobs, {
          locationLabel: searchCriteria.location || undefined,
        }),
        language
      );
    }
  }

  function handleResetVoiceSearch() {
    setVoiceStage('speak');
    setSpokenTranscript('');
    setSearchCriteria({
      profession: '',
      skillsText: '',
      location: '',
      availabilityHint: '',
      minimumWage: '',
    });
    setUncertain({});
    setVoiceActiveFilter(false);
    setCategoryFilter('');
  }

  // Construct effective matching worker profile from confirmed voice params + active worker
  const effectiveMatchWorker: Worker | undefined = useMemo(() => {
    if (!activeWorker) return undefined;
    if (!voiceActiveFilter) return activeWorker;

    const parsedSkills = searchCriteria.skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      ...activeWorker,
      profession: searchCriteria.profession || activeWorker.profession,
      skills: parsedSkills.length > 0 ? parsedSkills : activeWorker.skills,
      location: searchCriteria.location.trim() || activeWorker.location,
      minimumWage: searchCriteria.minimumWage
        ? Number(searchCriteria.minimumWage)
        : activeWorker.minimumWage,
      availability: searchCriteria.availabilityHint ? 'available' : activeWorker.availability,
    };
  }, [activeWorker, voiceActiveFilter, searchCriteria]);

  const jobsWithMatch = useMemo(() => {
    let jobs = getOpenJobs();

    if (scopeParam !== 'india') {
      if (cityParam) {
        const c = cityParam.toLowerCase();
        jobs = jobs.filter(
          (j) => (j.city?.toLowerCase().includes(c) ?? false) || j.location.toLowerCase().includes(c)
        );
      } else if (stateParam) {
        const s = stateParam.toLowerCase();
        jobs = jobs.filter((j) => j.state?.toLowerCase().includes(s) ?? false);
      }
    }

    if (categoryFilter) {
      jobs = jobs.filter((j) => j.category === categoryFilter);
    }

    if (voiceActiveFilter) {
      if (searchCriteria.location.trim()) {
        const locLower = searchCriteria.location.trim().toLowerCase();
        // Keep exact/partial locality matches first, or score everything via matching engine
        const locFiltered = jobs.filter(
          (j) =>
            j.location.toLowerCase().includes(locLower) ||
            locLower.includes(j.location.toLowerCase()) ||
            (locLower.includes('chittoor') && j.location.toLowerCase().includes('chittoor'))
        );
        if (locFiltered.length > 0) {
          jobs = locFiltered;
        }
      }

      if (searchCriteria.minimumWage && Number(searchCriteria.minimumWage) > 0) {
        const minW = Number(searchCriteria.minimumWage);
        const wageFiltered = jobs.filter((j) => j.budget >= minW);
        if (wageFiltered.length > 0) {
          jobs = wageFiltered;
        }
      }
    }

    const mapped = jobs.map((job) => {
      if (!effectiveMatchWorker) {
        return { job, score: null as number | null, reasons: [] as { factor: string; label: string; score: number; detail: string }[] };
      }
      const res = matchJobsToWorker(effectiveMatchWorker, [job]);
      return {
        job,
        score: res[0]?.score ?? null,
        reasons: res[0]?.reasons ?? [],
      };
    });

    if (sortByMatch && effectiveMatchWorker) {
      mapped.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    }

    return mapped;
  }, [categoryFilter, sortByMatch, effectiveMatchWorker, voiceActiveFilter, searchCriteria, cityParam, stateParam, scopeParam]);

  const professionOptions = PROFESSIONS.map(([value]) => ({ value, label: tProfession(value) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
            {t('findWork.title')}
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            {t('findWork.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LocationIndicator />
          {(cityParam || stateParam) && (
            <button
              type="button"
              onClick={() => navigate('/find-work?scope=india')}
              className="text-xs font-semibold text-primary-700 hover:underline cursor-pointer"
            >
              Show All India
            </button>
          )}
          {voiceActiveFilter && (
            <Button variant="outline" size="sm" onClick={handleResetVoiceSearch}>
              <RotateCcw size={14} className="mr-1.5" aria-hidden="true" />
              New Voice Search
            </Button>
          )}
        </div>
      </div>

      {/* Prominent Voice-First Job Discovery Card */}
      <Card padding="lg" className="border-primary-200 bg-white">
        {/* Compact Step Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-surface-200">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-700">
            <Mic size={14} aria-hidden="true" />
            <span>Voice Job Discovery</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-500">
            <span className={voiceStage === 'speak' ? 'font-semibold text-primary-700' : ''}>1. Speak</span>
            <span aria-hidden="true">→</span>
            <span className={voiceStage === 'confirm' ? 'font-semibold text-primary-700' : ''}>2. Confirm Details</span>
            <span aria-hidden="true">→</span>
            <span className={voiceStage === 'results' ? 'font-semibold text-primary-700' : ''}>3. Matching Jobs</span>
          </div>
        </div>

        {voiceStage === 'speak' && (
          <div className="space-y-3">
            <TapToTalkControl
              prompt={t('findWork.voiceLabel')}
              feedback={spokenTranscript ? `Heard: "${spokenTranscript}"` : null}
              onUtterance={handleFastTapToTalkSearch}
              placeholder="e.g., I am looking for painting jobs in Chittoor..."
              examples={WORKER_VOICE_EXAMPLES}
            />
            <details className="text-xs text-ink-500">
              <summary className="cursor-pointer font-medium hover:text-ink-900">
                Or edit transcript manually before searching
              </summary>
              <div className="pt-3">
                <VoiceInput
                  label={t('findWork.voiceLabel')}
                  placeholder="e.g., I am looking for painting jobs in Chittoor..."
                  confirmLabel={t('findWork.extractBtn')}
                  examples={WORKER_VOICE_EXAMPLES}
                  onComplete={handleTranscriptConfirmed}
                />
              </div>
            </details>
          </div>
        )}

        {voiceStage === 'confirm' && (
          <form onSubmit={handleApplyConfirmedSearch} className="space-y-4">
            <div className="p-3.5 rounded-lg bg-surface-100 border border-surface-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-sm text-ink-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-500 block">
                  Spoken Request
                </span>
                &ldquo;{spokenTranscript}&rdquo;
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setVoiceStage('speak')}>
                Re-speak
              </Button>
            </div>

            <div className="space-y-1">
              <h2 className="text-sm font-bold text-ink-900">
                {t('findWork.confirmTitle')}
              </h2>
              <p className="text-xs text-ink-500">
                Unmentioned fields are left blank. Confirm any highlighted fields before searching.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Trade / Category"
                options={professionOptions}
                placeholder="Any trade (not specified)"
                value={searchCriteria.profession}
                onChange={(e) => setSearchCriteria({ ...searchCriteria, profession: e.target.value as Profession | '' })}
              />

              <div>
                <Input
                  label="Location / Area"
                  placeholder="Leave blank for any area"
                  value={searchCriteria.location}
                  onChange={(e) => {
                    setSearchCriteria({ ...searchCriteria, location: e.target.value });
                    setUncertain((prev) => ({ ...prev, location: undefined }));
                  }}
                />
                {uncertain.location && (
                  <p className="text-xs text-amber-800 bg-accent-amber-light border border-amber-200 rounded px-2.5 py-1.5 mt-1.5 flex items-start gap-1.5">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{uncertain.location}</span>
                  </p>
                )}
              </div>

              <Input
                label="Skills Mentioned"
                placeholder="e.g., Wiring, Wall Painting"
                value={searchCriteria.skillsText}
                onChange={(e) => setSearchCriteria({ ...searchCriteria, skillsText: e.target.value })}
              />

              <Select
                label="Availability Mentioned"
                options={[
                  { value: 'available_now', label: 'Available Today / Now' },
                  { value: 'available_tomorrow', label: 'Available Tomorrow' },
                  { value: 'weekend', label: 'Available This Weekend' },
                ]}
                placeholder="Not specified"
                value={searchCriteria.availabilityHint}
                onChange={(e) =>
                  setSearchCriteria({
                    ...searchCriteria,
                    availabilityHint: e.target.value as typeof searchCriteria.availabilityHint,
                  })
                }
              />

              <div>
                <Input
                  label="Minimum Acceptable Budget / Wage (₹)"
                  type="number"
                  placeholder="Leave blank if any budget"
                  value={searchCriteria.minimumWage}
                  onChange={(e) => {
                    setSearchCriteria({ ...searchCriteria, minimumWage: e.target.value });
                    setUncertain((prev) => ({ ...prev, minimumWage: undefined }));
                  }}
                />
                {uncertain.minimumWage && (
                  <p className="text-xs text-amber-800 bg-accent-amber-light border border-amber-200 rounded px-2.5 py-1.5 mt-1.5 flex items-start gap-1.5">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{uncertain.minimumWage}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <Button type="button" variant="outline" onClick={() => setVoiceStage('speak')}>
                Back to Microphone
              </Button>
              <Button type="submit" fullWidth>
                <Sparkles size={16} className="mr-2" aria-hidden="true" />
                {t('findWork.showMatchesBtn')}
              </Button>
            </div>
          </form>
        )}

        {voiceStage === 'results' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-ink-700 mr-1">Active voice filters:</span>
                {searchCriteria.profession && (
                  <Badge variant="success">{PROFESSION_LABELS[searchCriteria.profession]}</Badge>
                )}
                {searchCriteria.location && (
                  <Badge>{searchCriteria.location}</Badge>
                )}
                {searchCriteria.availabilityHint && (
                  <Badge variant="info">
                    {searchCriteria.availabilityHint === 'available_now'
                      ? 'Available today'
                      : searchCriteria.availabilityHint === 'available_tomorrow'
                        ? 'Available tomorrow'
                        : 'Available weekend'}
                  </Badge>
                )}
                {searchCriteria.minimumWage && (
                  <Badge>Min ₹{Number(searchCriteria.minimumWage).toLocaleString('en-IN')}</Badge>
                )}
                {!searchCriteria.profession && !searchCriteria.location && !searchCriteria.minimumWage && (
                  <span className="text-xs text-ink-500">All open Chittoor jobs</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setVoiceStage('confirm')}>
                  Edit Extracted
                </Button>
                <Button variant="ghost" size="sm" onClick={handleResetVoiceSearch}>
                  Re-speak
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Browse Category Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto sm:flex-wrap pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer
              ${categoryFilter === ''
                ? 'bg-primary-700 text-white border-primary-800'
                : 'bg-white text-ink-700 border-surface-300 hover:border-surface-400'
              }`}
          >
            {t('findWork.allCategories')}
          </button>
          {PROFESSIONS.map(([key]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors cursor-pointer
                ${categoryFilter === key
                  ? 'bg-primary-700 text-white border-primary-800'
                  : 'bg-white text-ink-700 border-surface-300 hover:border-surface-400'
                }`}
            >
              <ProfessionIcon profession={key} size={14} />
              {tProfession(key)}
            </button>
          ))}
        </div>

        {effectiveMatchWorker && (
          <Button
            variant={sortByMatch ? 'secondary' : 'outline'}
            onClick={() => setSortByMatch(!sortByMatch)}
            size="sm"
            className="shrink-0"
          >
            <Sparkles size={14} className="mr-1.5" aria-hidden="true" />
            {sortByMatch ? 'Sorted by Best Match' : 'Sort by Match'}
          </Button>
        )}
      </div>

      {/* Job Count */}
      <p className="text-xs text-ink-500 tabular-nums">
        {jobsWithMatch.length} open job{jobsWithMatch.length !== 1 ? 's' : ''} matched
        {effectiveMatchWorker ? ` for ${effectiveMatchWorker.name}` : ''}
      </p>

      {/* Job List */}
      {jobsWithMatch.length === 0 ? (
        <EmptyState
          icon={<Briefcase size={24} />}
          title="No open jobs matched those criteria"
          description="Try clearing the location or trade filter to view all open requests across Chittoor."
          action={
            <Button variant="outline" onClick={handleResetVoiceSearch}>
              Reset Voice &amp; Category Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {jobsWithMatch.map(({ job, score, reasons }) => (
            <JobCard
              key={job.id}
              job={job}
              matchScore={score}
              reasons={reasons}
              onClick={() => setSelectedJob(job)}
            />
          ))}
        </div>
      )}

      {/* Job Detail Modal */}
      {selectedJob && (
        <JobDetailModal
          job={selectedJob}
          workerId={activeWorker?.id ?? 'w1'}
          onClose={() => setSelectedJob(null)}
        />
      )}
    </div>
  );
}

function JobCard({
  job: rawJob,
  matchScore,
  reasons,
  onClick,
}: {
  job: Job;
  matchScore: number | null;
  reasons: { factor: string; label: string; score: number; detail: string }[];
  onClick: () => void;
}) {
  const { language, tProfession, ttsEnabled } = useLanguage();
  const job = localizeJob(rawJob, language);
  const [isReading, setIsReading] = useState(false);
  const matchLabel = matchScore !== null ? getMatchLabel(matchScore) : null;

  function handleToggleRead(e: React.MouseEvent) {
    e.stopPropagation();
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }
    if (!ttsEnabled) return;
    setIsReading(true);
    const spoken = formatAssistantTemplate(language, 'jobCard', {
      trade: tProfession(job.category),
      location: job.location,
      date: formatDateForLang(job.preferredDate, language),
      pay: formatRupeesForLang(job.budget, language),
    });
    const started = speakInLanguage(spoken, language, { onEnd: () => setIsReading(false) });
    if (!started) setIsReading(false);
  }

  return (
    <Card hover padding="md" onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}>
      <div className="flex gap-3.5">
        <div className="w-11 h-11 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
          <ProfessionIcon profession={job.category} size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-ink-900">{job.title}</h3>
              <p className="text-xs text-primary-700 font-medium">{tProfession(job.category)}</p>
            </div>
            {matchLabel && matchScore !== null && (
              <Badge variant={matchScore >= 60 ? 'success' : 'warning'}>
                <span className="tabular-nums">{matchScore}%</span> · {matchLabel.text}
              </Badge>
            )}
          </div>

          <p className="text-sm text-ink-700 mt-2 line-clamp-2 leading-relaxed">{job.description}</p>

          {reasons.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {reasons.map((r) => (
                <span key={r.factor} title={r.detail} className="text-[11px] px-2 py-0.5 rounded bg-surface-100 border border-surface-200 text-ink-700 tabular-nums">
                  {r.label}: {r.score}%
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-surface-200 text-xs text-ink-500 tabular-nums">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} aria-hidden="true" />
                {job.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar size={13} aria-hidden="true" />
                {new Date(job.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-ink-900">
                <IndianRupee size={12} aria-hidden="true" />
                {job.budget.toLocaleString('en-IN')}
              </span>
              {job.materialsProvided && (
                <Badge variant="info">Materials provided</Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {ttsEnabled && (
                <button
                  type="button"
                  onClick={handleToggleRead}
                  aria-label={isReading ? 'Stop speaking' : `Read ${job.title} aloud`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-surface-300 bg-surface-50 hover:bg-primary-50 text-ink-700 hover:text-primary-800 cursor-pointer"
                >
                  {isReading ? <Square size={11} fill="currentColor" aria-hidden="true" /> : <Volume2 size={12} aria-hidden="true" />}
                  <span>{isReading ? 'Stop' : 'Listen'}</span>
                </button>
              )}
              {job.isDemo && <span>Demo request</span>}
              <ChevronRight size={16} aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function JobDetailModal({ job: rawJob, workerId, onClose }: { job: Job; workerId: string; onClose: () => void }) {
  const { language, t, tProfession, ttsEnabled } = useLanguage();
  const job = localizeJob(rawJob, language);
  const alreadyApplied = getBookingsForWorker(workerId).some((b) => b.jobId === job.id);
  const [accepted, setAccepted] = useState(alreadyApplied);
  const [declined, setDeclined] = useState(false);
  const [isSpeakingDetails, setIsSpeakingDetails] = useState(false);

  function handleAcceptJob() {
    if (alreadyApplied || accepted) return;
    const booking = createBooking(job.id, workerId, job.customerId);
    selectWorkerForBooking(booking.id, workerId);
    acceptBooking(booking.id);
    setAccepted(true);
    if (ttsEnabled) {
      speakInLanguage(getAssistantPhrase(language, 'applicationConfirmed'), language);
    }
  }

  function handleReadDetails() {
    if (isSpeakingDetails) {
      stopSpeaking();
      setIsSpeakingDetails(false);
      return;
    }
    setIsSpeakingDetails(true);
    const spoken = formatAssistantTemplate(language, 'jobDetails', {
      title: job.title,
      trade: tProfession(job.category),
      location: job.location,
      date: formatDateForLang(job.preferredDate, language),
      pay: formatRupeesForLang(job.budget, language),
      description: job.description,
    });
    const started = speakInLanguage(spoken, language, {
      onEnd: () => setIsSpeakingDetails(false),
    });
    if (!started) setIsSpeakingDetails(false);
  }

  return (
    <Modal isOpen title="Job Details" onClose={onClose}>
      <div className="space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <ProfessionIcon profession={job.category} size={22} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-ink-900">{job.title}</h3>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <Badge variant="success">{tProfession(job.category)}</Badge>
              {job.isDemo && <Badge>{t('common.demoBadge')}</Badge>}
              {ttsEnabled && (
                <Button size="sm" variant="outline" onClick={handleReadDetails}>
                  {isSpeakingDetails ? (
                    <><Square size={12} fill="currentColor" className="mr-1.5" aria-hidden="true" />Stop Speaking</>
                  ) : (
                    <><Volume2 size={14} className="mr-1.5" aria-hidden="true" />Read Details Aloud</>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Location</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{job.location}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Preferred Date</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">
              {new Date(job.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Estimated Budget</p>
            <p className="text-sm font-semibold text-primary-700 mt-0.5">
              ₹{job.budget.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Materials</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5 inline-flex items-center gap-1">
              {job.materialsProvided
                ? <><Check size={14} className="text-primary-700" aria-hidden="true" /> Provided</>
                : <><X size={14} className="text-ink-500" aria-hidden="true" /> Not provided</>
              }
            </p>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1.5">Description</h4>
          <p className="text-sm text-ink-700 leading-relaxed">{job.description}</p>
        </div>

        {job.requirements && (
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1.5">Requirements</h4>
            <p className="text-sm text-ink-700 leading-relaxed">{job.requirements}</p>
          </div>
        )}

        {!accepted && !declined && (
          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-3 border-t border-surface-200">
            <Button variant="outline" onClick={() => setDeclined(true)} fullWidth>
              <XCircle size={16} className="mr-2" aria-hidden="true" />
              {t('findWork.notInterested')}
            </Button>
            <Button onClick={handleAcceptJob} fullWidth>
              <CheckCircle size={16} className="mr-2" aria-hidden="true" />
              {t('findWork.acceptJob')}
            </Button>
          </div>
        )}

        {accepted && (
          <div className="p-4 rounded-xl bg-primary-50 border border-primary-200 text-center space-y-3">
            <CheckCircle size={28} className="text-primary-700 mx-auto" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink-900">{t('findWork.jobAccepted')}</p>
              <p className="text-xs text-ink-700 mt-1">
                A booking record has been created. Confirm scope and price next in Bookings.
              </p>
            </div>
            <Link to="/bookings">
              <Button size="sm">{t('findWork.openBookings')}</Button>
            </Link>
          </div>
        )}

        {declined && (
          <div className="p-4 rounded-xl bg-surface-100 border border-surface-200 text-center space-y-2">
            <p className="text-sm text-ink-700">Job skipped. You can keep browsing other requests in Chittoor.</p>
            <Button variant="outline" size="sm" onClick={onClose}>
              Return to List
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
