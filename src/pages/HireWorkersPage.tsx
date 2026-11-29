// ============================================================
// VoiceHire — Hire Workers Page (Customer Directory & Job Matches)
// ============================================================

import { useState, useMemo } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Search, SlidersHorizontal, MapPin, Clock, IndianRupee,
  ChevronRight, Briefcase, Pencil, Sparkles, XCircle
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { StarRating } from '../components/ui/StarRating';
import { EmptyState } from '../components/ui/EmptyState';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import { searchWorkers, getJobs, saveJob, getWorkers, getCurrentUser, getBookings } from '../store/index.ts';
import { matchWorkersToJob, getMatchLabel } from '../engine/matching.ts';
import { createBooking, selectWorkerForBooking } from '../engine/booking.ts';
import { PROFESSION_LABELS } from '../types/index.ts';
import { LANGUAGE_REGISTRY } from '../i18n/languages.ts';
import { useLanguage } from '../i18n/useLanguage.ts';
import { localizeJob, localizeWorker } from '../engine/contentLocalizer.ts';
import { LocationIndicator } from '../components/voice/LocationIndicator';
import { PortfolioManager } from '../components/profile/PortfolioManager';
import type { Profession, Worker, Job, Language } from '../types/index.ts';

const PROFESSIONS = Object.entries(PROFESSION_LABELS) as [Profession, string][];

export function HireWorkersPage() {
  const { language, t, tProfession } = useLanguage();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'workers' | 'jobs'>('workers');
  const paramsKey = searchParams.toString();
  const [prevParamsKey, setPrevParamsKey] = useState(paramsKey);
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [professionFilter, setProfessionFilter] = useState(searchParams.get('profession') || '');

  if (paramsKey !== prevParamsKey) {
    setPrevParamsKey(paramsKey);
    setQuery(searchParams.get('q') || '');
    setProfessionFilter(searchParams.get('profession') || '');
  }
  const cityParam = searchParams.get('city') || '';
  const stateParam = searchParams.get('state') || '';
  const scopeParam = searchParams.get('scope') === 'india' ? 'india' : undefined;
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const [maxWageFilter, setMaxWageFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [minRatingFilter, setMinRatingFilter] = useState('');
  const [minExperienceFilter, setMinExperienceFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [matchingJob, setMatchingJob] = useState<Job | null>(null);
  const [jobsList, setJobsList] = useState<Job[]>(() => getJobs());
  const [confirmCancelJobId, setConfirmCancelJobId] = useState<string | null>(null);

  const workers = useMemo(() => {
    return searchWorkers(query, {
      profession: professionFilter || undefined,
      city: cityParam || undefined,
      state: stateParam || undefined,
      scope: scopeParam,
      availability: availabilityFilter || undefined,
      language: (languageFilter || undefined) as Language | undefined,
      minRating: minRatingFilter ? Number(minRatingFilter) : undefined,
      minExperience: minExperienceFilter ? Number(minExperienceFilter) : undefined,
      maxWage: maxWageFilter ? Number(maxWageFilter) : undefined,
    });
  }, [query, professionFilter, cityParam, stateParam, scopeParam, availabilityFilter, languageFilter, minRatingFilter, minExperienceFilter, maxWageFilter]);

  const allWorkers = useMemo(() => getWorkers(), []);
  const jobs = jobsList;

  function handleCancelJob(job: Job) {
    saveJob({ ...job, status: 'cancelled' });
    setJobsList(getJobs());
    setConfirmCancelJobId(null);
  }

  function handleSelectWorkerForJob(job: Job, workerId: string) {
    const existing = getBookings().find((b) => b.jobId === job.id && b.workerId === workerId);
    if (!existing) {
      const customerId = getCurrentUser()?.id ?? job.customerId ?? 'c1';
      const booking = createBooking(job.id, workerId, customerId);
      selectWorkerForBooking(booking.id, workerId);
    }
    setMatchingJob(null);
    navigate('/bookings');
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
            {t('hire.title')}
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            {t('hire.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <LocationIndicator />
          {(cityParam || stateParam) && (
            <Link to="/hire?scope=india" className="text-xs font-semibold text-primary-700 hover:underline">
              Show All India
            </Link>
          )}
          <Link to="/hire/post-job">
            <Button size="md" className="w-full sm:w-auto">
              <Briefcase size={16} className="mr-2" aria-hidden="true" />
              {t('nav.postJob')}
            </Button>
          </Link>
        </div>
      </div>

      {/* Directory / Posted Jobs Switcher */}
      <div className="flex border-b border-surface-300 gap-6">
        <button
          type="button"
          onClick={() => setViewMode('workers')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer
            ${viewMode === 'workers'
              ? 'border-primary-700 text-primary-700'
              : 'border-transparent text-ink-500 hover:text-ink-900'
            }`}
        >
          {t('hire.directoryTab')} ({allWorkers.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('jobs')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer
            ${viewMode === 'jobs'
              ? 'border-primary-700 text-primary-700'
              : 'border-transparent text-ink-500 hover:text-ink-900'
            }`}
        >
          {t('hire.jobsTab')} ({jobs.length})
        </button>
      </div>

      {viewMode === 'workers' ? (
        <>
          {/* Profession Quick Tabs */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto sm:flex-wrap pb-1">
            <button
              type="button"
              onClick={() => setProfessionFilter('')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer
                ${professionFilter === ''
                  ? 'bg-primary-700 text-white border-primary-800'
                  : 'bg-white text-ink-700 border-surface-300 hover:border-surface-400'
                }`}
            >
              {t('hire.allTrades')}
            </button>
            {PROFESSIONS.map(([key]) => (
              <button
                key={key}
                type="button"
                onClick={() => setProfessionFilter(key)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors cursor-pointer
                  ${professionFilter === key
                    ? 'bg-primary-700 text-white border-primary-800'
                    : 'bg-white text-ink-700 border-surface-300 hover:border-surface-400'
                  }`}
              >
                <ProfessionIcon profession={key} size={14} />
                {tProfession(key)}
              </button>
            ))}
          </div>

          {/* Search & Additional Filters */}
          <div className="bg-white rounded-xl border border-surface-300 p-4 space-y-4">
            <div className="flex gap-2.5">
              <div className="flex-1 relative">
                <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden="true" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, skill, or locality..."
                  aria-label="Search workers"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-lg border border-surface-300 bg-surface-50 focus:bg-white
                    focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-600/15
                    placeholder:text-ink-500/70 text-sm sm:text-base text-ink-900"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                aria-expanded={showFilters}
                className={`min-h-[44px] px-4 rounded-lg border transition-colors inline-flex items-center gap-2 text-sm font-medium cursor-pointer
                  ${showFilters
                    ? 'bg-primary-50 border-primary-300 text-primary-700'
                    : 'bg-white border-surface-300 text-ink-700 hover:bg-surface-100'
                  }`}
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
                <span className="hidden sm:inline">Filters</span>
              </button>
            </div>

            {showFilters && (
              <div className="pt-4 border-t border-surface-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Select
                  label="Availability"
                  options={[
                    { value: 'available', label: 'Available Now' },
                    { value: 'busy', label: 'Currently Busy' },
                  ]}
                  placeholder="Any availability"
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                />
                <Select
                  label="Language"
                  options={Object.entries(LANGUAGE_REGISTRY).map(([code, meta]) => ({
                    value: code,
                    label: meta.englishName,
                  }))}
                  placeholder="Any language"
                  value={languageFilter}
                  onChange={(e) => setLanguageFilter(e.target.value)}
                />
                <Select
                  label="Min Rating"
                  options={[
                    { value: '4.5', label: '4.5★ & above' },
                    { value: '4.0', label: '4.0★ & above' },
                    { value: '3.5', label: '3.5★ & above' },
                  ]}
                  placeholder="Any rating"
                  value={minRatingFilter}
                  onChange={(e) => setMinRatingFilter(e.target.value)}
                />
                <Select
                  label="Experience"
                  options={[
                    { value: '3', label: '3+ years' },
                    { value: '5', label: '5+ years' },
                    { value: '10', label: '10+ years' },
                  ]}
                  placeholder="Any experience"
                  value={minExperienceFilter}
                  onChange={(e) => setMinExperienceFilter(e.target.value)}
                />
                <Input
                  label="Max Daily Rate (₹)"
                  type="number"
                  placeholder="e.g. 900"
                  value={maxWageFilter}
                  onChange={(e) => setMaxWageFilter(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Results Count */}
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span className="tabular-nums">
              Showing {workers.length} worker{workers.length !== 1 ? 's' : ''}
              {professionFilter && ` · ${PROFESSION_LABELS[professionFilter as Profession]}`}
            </span>
            {(query || professionFilter || availabilityFilter || languageFilter || minRatingFilter || minExperienceFilter || maxWageFilter) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setProfessionFilter('');
                  setAvailabilityFilter('');
                  setLanguageFilter('');
                  setMinRatingFilter('');
                  setMinExperienceFilter('');
                  setMaxWageFilter('');
                }}
                className="text-primary-700 font-semibold hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          {/* Worker Directory Grid */}
          {workers.length === 0 ? (
            <EmptyState
              icon={<Search size={24} />}
              title="No matching workers found"
              description="Try widening your wage limit or clearing the search filter."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery('');
                    setProfessionFilter('');
                    setAvailabilityFilter('');
                    setLanguageFilter('');
                    setMinRatingFilter('');
                    setMinExperienceFilter('');
                    setMaxWageFilter('');
                  }}
                >
                  Clear All Filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {workers.map((worker) => (
                <WorkerCard
                  key={worker.id}
                  worker={worker}
                  onClick={() => setSelectedWorker(worker)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        /* Posted Jobs & Matches View */
        <div className="space-y-3">
          {jobs.length === 0 ? (
            <EmptyState
              icon={<Briefcase size={24} />}
              title="No jobs posted yet"
              description="Create a job request to get ranked matches from local Chittoor workers."
              action={
                <Link to="/hire/post-job">
                  <Button>Post a Job</Button>
                </Link>
              }
            />
          ) : (
            jobs.map((rawJob) => {
              const job = localizeJob(rawJob, language);
              return (
              <Card key={job.id} padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-700 flex items-center justify-center shrink-0">
                    <ProfessionIcon profession={job.category} size={18} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-ink-900 truncate">{job.title}</h3>
                      <Badge variant={job.status === 'open' ? 'success' : 'default'}>
                        {job.status === 'open' ? 'Open' : job.status}
                      </Badge>
                      {job.isDemo && <Badge>Demo</Badge>}
                    </div>
                    <p className="text-xs text-ink-500 tabular-nums">
                      {tProfession(job.category)} · {job.location} · ₹{job.budget.toLocaleString('en-IN')} · {new Date(job.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link to={`/hire/post-job?editJobId=${job.id}`}>
                    <Button variant="outline" size="sm">
                      <Pencil size={14} className="mr-1.5" aria-hidden="true" />
                      {t('common.edit')}
                    </Button>
                  </Link>
                  {job.status === 'open' && (
                    confirmCancelJobId === job.id ? (
                      <Button variant="danger" size="sm" onClick={() => handleCancelJob(job)}>
                        Confirm Cancel
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => setConfirmCancelJobId(job.id)}>
                        <XCircle size={14} className="mr-1" aria-hidden="true" />
                        {t('common.cancel')}
                      </Button>
                    )
                  )}
                  <Button size="sm" onClick={() => setMatchingJob(job)}>
                    <Sparkles size={14} className="mr-1.5" aria-hidden="true" />
                    {t('hire.viewMatches')}
                  </Button>
                </div>
              </Card>
              );
            })
          )}
        </div>
      )}

      {/* Worker Detail Modal */}
      {selectedWorker && (
        <WorkerDetailModal
          worker={selectedWorker}
          onClose={() => setSelectedWorker(null)}
        />
      )}

      {/* Job Matches Modal */}
      {matchingJob && (
        <JobMatchesModal
          job={matchingJob}
          workers={allWorkers}
          onSelectWorker={(workerId) => handleSelectWorkerForJob(matchingJob, workerId)}
          onClose={() => setMatchingJob(null)}
        />
      )}
    </div>
  );
}

function WorkerCard({ worker: rawWorker, onClick }: { worker: Worker; onClick: () => void }) {
  const { language, t, tProfession } = useLanguage();
  const worker = localizeWorker(rawWorker, language);
  return (
    <Card hover padding="md" onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}>
      <div className="flex gap-3.5">
        <div className="w-11 h-11 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
          <ProfessionIcon profession={worker.profession} size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-semibold text-ink-900 truncate">{worker.name}</h3>
              <p className="text-xs font-medium text-primary-700">
                {tProfession(worker.profession)}
              </p>
            </div>
            <Badge variant={worker.availability === 'available' ? 'success' : worker.availability === 'busy' ? 'warning' : 'error'}>
              {worker.availability === 'available' ? t('hire.available') : worker.availability === 'busy' ? t('hire.busy') : t('hire.unavailable')}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 mt-2.5 text-xs text-ink-500 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} aria-hidden="true" />
              {worker.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={13} aria-hidden="true" />
              {worker.yearsExperience} {t('common.yearsExp')}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-ink-900">
              <IndianRupee size={12} aria-hidden="true" />
              {worker.minimumWage}{t('common.perDay')}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {worker.skills.slice(0, 3).map((skill) => (
              <span key={skill} className="text-[11px] px-2 py-0.5 rounded bg-surface-100 text-ink-700 border border-surface-200">
                {skill}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-surface-200">
            <div className="flex items-center gap-1.5">
              <StarRating rating={worker.rating} size={13} />
              <span className="text-xs text-ink-500 tabular-nums">
                {worker.rating} ({worker.totalJobs} jobs)
              </span>
            </div>
            <div className="flex items-center gap-2">
              {worker.isDemo && (
                <span className="text-[11px] text-ink-500">Demo profile</span>
              )}
              <ChevronRight size={16} className="text-ink-500" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function WorkerDetailModal({ worker: rawWorker, onClose }: { worker: Worker; onClose: () => void }) {
  const { language, tProfession } = useLanguage();
  const worker = localizeWorker(rawWorker, language);
  return (
    <Modal isOpen title="Worker Profile" onClose={onClose}>
      <div className="space-y-5">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <ProfessionIcon profession={worker.profession} size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-ink-900">{worker.name}</h3>
              {worker.isDemo && <Badge>Simulated Demo</Badge>}
            </div>
            <p className="text-sm text-primary-700 font-semibold">{tProfession(worker.profession)}</p>
            <div className="flex items-center gap-2 mt-1">
              <StarRating rating={worker.rating} size={14} />
              <span className="text-xs text-ink-500 tabular-nums">{worker.rating} · {worker.totalJobs} jobs completed</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Location</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{worker.location}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Service Radius</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{worker.serviceRadius} km</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Experience</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{worker.yearsExperience} years</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500">Minimum Daily Rate</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">₹{worker.minimumWage}</p>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-2">Skills</h4>
          <div className="flex flex-wrap gap-1.5">
            {worker.skills.map((s) => (
              <Badge key={s} variant="success">{s}</Badge>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1.5">Introduction</h4>
          <p className="text-sm text-ink-700 leading-relaxed">{worker.introduction}</p>
        </div>

        {(worker.portfolio?.length ?? 0) > 0 && (
          <PortfolioManager worker={worker} editable={false} />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1.5">Spoken Languages</h4>
            <div className="flex flex-wrap gap-1.5">
              {worker.languages.map((l) => {
                const m = LANGUAGE_REGISTRY[l];
                return <Badge key={l}>{m ? `${m.nativeName} (${m.englishName})` : l}</Badge>;
              })}
            </div>
          </div>
          <Badge
            variant={worker.availability === 'available' ? 'success' : worker.availability === 'busy' ? 'warning' : 'error'}
            size="md"
          >
            {worker.availability === 'available' ? 'Available Now' : worker.availability === 'busy' ? 'Currently Busy' : 'Unavailable'}
          </Badge>
        </div>

        <div className="pt-3 border-t border-surface-200">
          <Link to={`/hire/post-job?workerId=${worker.id}`}>
            <Button fullWidth size="lg">
              <Briefcase size={17} className="mr-2" aria-hidden="true" />
              Post Job &amp; Request {worker.name.split(' ')[0]}
            </Button>
          </Link>
        </div>
      </div>
    </Modal>
  );
}

function JobMatchesModal({
  job,
  workers,
  onSelectWorker,
  onClose,
}: {
  job: Job;
  workers: Worker[];
  onSelectWorker: (workerId: string) => void;
  onClose: () => void;
}) {
  const matches = matchWorkersToJob(job, workers);

  return (
    <Modal isOpen title={`Matches for "${job.title}"`} onClose={onClose} size="lg">
      <div className="space-y-4">
        <p className="text-xs text-ink-500">
          Ranked across skill fit, distance to {job.location}, availability, ₹{job.budget.toLocaleString('en-IN')} budget fit, and experience.
        </p>
        <div className="space-y-3">
          {matches.slice(0, 5).map((m) => {
            const w = workers.find((x) => x.id === m.workerId);
            if (!w) return null;
            const label = getMatchLabel(m.score);
            return (
              <div key={w.id} className="p-3.5 rounded-lg border border-surface-300 bg-surface-50 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink-900">{w.name}</span>
                      <Badge variant={m.score >= 60 ? 'success' : 'warning'}>
                        <span className="tabular-nums">{m.score}%</span> · {label.text}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-500 mt-0.5 tabular-nums">
                      {PROFESSION_LABELS[w.profession]} · {w.location} · ₹{w.minimumWage}/day
                    </p>
                  </div>
                  <Button size="sm" onClick={() => onSelectWorker(w.id)}>
                    Select Worker
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-ink-700">
                  {m.reasons.map((r) => (
                    <div key={r.factor} className="bg-white px-2.5 py-1.5 rounded border border-surface-200">
                      <span className="font-semibold">{r.label} ({r.score}%):</span> {r.detail}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
