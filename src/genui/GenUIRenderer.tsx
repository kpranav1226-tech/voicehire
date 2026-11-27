// ============================================================
// VoiceHire — Constrained Component Registry Renderer
// Renders allow-listed UI blocks emitted by the GenUI Planner
// ============================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check, Code2, MapPin, Calendar, IndianRupee,
  ArrowRight, Briefcase, Sparkles, UserCheck
} from 'lucide-react';
import type { GenUISurfaceSpec, GenUIBlock } from './types.ts';
import type { Profession, Worker, Job, Language } from '../types/index.ts';
import { PROFESSION_LABELS, BOOKING_STATUS_LABELS } from '../types/index.ts';
import { LANGUAGE_REGISTRY } from '../i18n/languages.ts';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { StarRating } from '../components/ui/StarRating';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import { ProgressBar } from '../components/ui/ProgressBar';
import { getMatchLabel } from '../engine/matching.ts';
import { createBooking, selectWorkerForBooking, acceptBooking, getBookingProgress } from '../engine/booking.ts';
import { saveJob, saveWorker, setCurrentUser, generateId, getCurrentUser, getJobById, getWorkerById } from '../store/index.ts';

interface GenUIRendererProps {
  spec: GenUISurfaceSpec;
  onRefineUtterance: (appendText: string) => void;
  onApplyJobDraftToForm?: (draft: {
    title: string;
    category: Profession | '';
    description: string;
    location: string;
    preferredDate: string;
    budget: number;
    materialsProvided: boolean;
  }) => void;
}

export function GenUIRenderer({
  spec,
  onRefineUtterance,
  onApplyJobDraftToForm,
}: GenUIRendererProps) {
  const [showSchema, setShowSchema] = useState(false);

  return (
    <div className="space-y-4">
      {spec.blocks.map((block) => (
        <RenderBlock
          key={`${block.id}-${spec.utterance}`}
          block={block}
          spec={spec}
          showSchema={showSchema}
          onToggleSchema={() => setShowSchema(!showSchema)}
          onRefineUtterance={onRefineUtterance}
          onApplyJobDraftToForm={onApplyJobDraftToForm}
        />
      ))}

      {showSchema && (
        <div className="bg-ink-900 text-surface-100 rounded-xl p-4 border border-ink-700 overflow-x-auto">
          <div className="flex items-center justify-between mb-2 text-xs text-surface-300">
            <span className="font-semibold uppercase tracking-wider">
              Constrained GenUI Payload (Component + Query Registry)
            </span>
            <span>Queries: {spec.queriesExecuted.join(', ') || 'none'}</span>
          </div>
          <pre className="text-xs leading-relaxed whitespace-pre-wrap">
            {JSON.stringify(
              {
                intent: spec.intent,
                queriesExecuted: spec.queriesExecuted,
                entities: spec.entities,
                components: spec.blocks.map((b) => ({
                  id: b.id,
                  component: b.component,
                  ...('queryRef' in b ? { queryRef: b.queryRef } : {}),
                })),
              },
              null,
              2
            )}
          </pre>
        </div>
      )}
    </div>
  );
}

function RenderBlock({
  block,
  spec,
  showSchema,
  onToggleSchema,
  onRefineUtterance,
  onApplyJobDraftToForm,
}: {
  block: GenUIBlock;
  spec: GenUISurfaceSpec;
  showSchema: boolean;
  onToggleSchema: () => void;
  onRefineUtterance: (appendText: string) => void;
  onApplyJobDraftToForm?: GenUIRendererProps['onApplyJobDraftToForm'];
}) {
  switch (block.component) {
    case 'intent_summary': {
      const { headline, entities } = block.props;
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-surface-300">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary-700">
                <Sparkles size={13} aria-hidden="true" />
                {headline}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {entities.profession && (
                <Badge variant="success">Trade: {PROFESSION_LABELS[entities.profession]}</Badge>
              )}
              {entities.location && (
                <Badge variant="default">Area: {entities.location}</Badge>
              )}
              {entities.budget && (
                <Badge variant="default">Budget: ₹{entities.budget.toLocaleString('en-IN')}</Badge>
              )}
              {entities.dailyWage && (
                <Badge variant="default">Rate: ₹{entities.dailyWage}/day</Badge>
              )}
              {entities.preferredDate && (
                <Badge variant="default">Date: {entities.preferredDate}</Badge>
              )}
              {entities.materialsProvided !== undefined && (
                <Badge variant="info">
                  {entities.materialsProvided ? 'Materials provided' : 'Materials needed'}
                </Badge>
              )}
              {spec.queriesExecuted.map((q) => (
                <Badge key={q} variant="default">Query: {q}</Badge>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSchema}
            className="min-h-[34px] px-2.5 py-1 rounded-md border border-surface-300 bg-white text-xs font-medium text-ink-700 hover:bg-surface-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Code2 size={14} aria-hidden="true" />
            {showSchema ? 'Hide UI Schema' : 'Inspect UI Schema'}
          </button>
        </div>
      );
    }

    case 'clarification_chips': {
      return (
        <div className="bg-surface-100 border border-surface-300 rounded-xl p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-700">
            Quick Tap to Refine (Optional)
          </p>
          <div className="space-y-2.5">
            {block.props.groups.map((group) => (
              <div key={group.slot} className="space-y-1.5">
                <p className="text-xs text-ink-500 font-medium">{group.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.options.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onRefineUtterance(opt.appendText)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-white border border-surface-300 text-xs font-medium text-ink-900 hover:border-primary-600 hover:text-primary-700 transition-colors cursor-pointer"
                    >
                      + {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'job_draft': {
      return (
        <JobDraftBlockView
          initialDraft={block.props.draft}
          onApplyToForm={onApplyJobDraftToForm}
        />
      );
    }

    case 'worker_reg_draft': {
      return <WorkerRegDraftBlockView initialDraft={block.props.draft} />;
    }

    case 'matched_workers': {
      return (
        <MatchedWorkersBlockView
          title={block.props.title}
          matches={block.props.matches}
          workers={block.props.workers}
          syntheticJob={block.props.syntheticJob}
        />
      );
    }

    case 'worker_directory': {
      return (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink-900">{block.props.title}</h3>
            <Link to="/hire" className="text-xs font-semibold text-primary-700 hover:underline">
              Open full directory
            </Link>
          </div>
          {block.props.workers.length === 0 ? (
            <p className="text-sm text-ink-500 py-3">
              No workers matched those exact criteria. Try clearing a locality or budget filter.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {block.props.workers.slice(0, 4).map((w) => (
                <div key={w.id} className="p-3.5 rounded-lg border border-surface-200 bg-surface-50 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-md bg-primary-50 text-primary-700 flex items-center justify-center shrink-0">
                        <ProfessionIcon profession={w.profession} size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-900 truncate">{w.name}</p>
                        <p className="text-xs text-primary-700">{PROFESSION_LABELS[w.profession]}</p>
                      </div>
                    </div>
                    <Badge variant={w.availability === 'available' ? 'success' : 'warning'}>
                      {w.availability}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs text-ink-500 tabular-nums">
                    <span>{w.location}</span>
                    <span className="font-semibold text-ink-900">₹{w.minimumWage}/day</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      );
    }

    case 'open_jobs': {
      return <OpenJobsBlockView title={block.props.title} jobs={block.props.jobs} matchScores={block.props.matchScores} />;
    }

    case 'booking_list': {
      return (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink-900">{block.props.title}</h3>
            <Link to="/bookings" className="text-xs font-semibold text-primary-700 hover:underline">
              Manage all bookings
            </Link>
          </div>
          <div className="space-y-2.5">
            {block.props.bookings.slice(0, 3).map((b) => {
              const job = getJobById(b.jobId);
              const worker = getWorkerById(b.workerId);
              return (
                <div key={b.id} className="p-3.5 rounded-lg border border-surface-200 bg-surface-50 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-900">{job?.title ?? 'Job Booking'}</p>
                    <Badge variant={b.status === 'completion_confirmed' ? 'success' : 'warning'}>
                      {BOOKING_STATUS_LABELS[b.status]}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-500">
                    Worker: {worker?.name ?? 'Assigned'} {b.agreedPrice ? `· ₹${b.agreedPrice.toLocaleString('en-IN')}` : ''}
                  </p>
                  <ProgressBar value={getBookingProgress(b.status)} showPercent />
                </div>
              );
            })}
          </div>
        </Card>
      );
    }
  }
}

function JobDraftBlockView({
  initialDraft,
  onApplyToForm,
}: {
  initialDraft: {
    title: string;
    category: Profession | '';
    description: string;
    location: string;
    preferredDate: string;
    budget: number;
    materialsProvided: boolean;
  };
  onApplyToForm?: GenUIRendererProps['onApplyJobDraftToForm'];
}) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initialDraft);
  const [publishedJobId, setPublishedJobId] = useState<string | null>(null);

  const professionOptions = Object.entries(PROFESSION_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  function handlePublishNow() {
    const job: Job = {
      id: generateId('j'),
      customerId: getCurrentUser()?.id ?? 'current_user',
      title: draft.title.trim() || 'Local Skilled Work Request',
      category: (draft.category || 'electrician') as Profession,
      description: draft.description.trim(),
      location: draft.location.trim() || 'Chittoor Town',
      preferredDate: draft.preferredDate,
      budget: Number(draft.budget) || 3000,
      materialsProvided: draft.materialsProvided,
      requirements: '',
      status: 'open',
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    saveJob(job);
    setPublishedJobId(job.id);
  }

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink-900 flex items-center gap-2">
          <Briefcase size={15} className="text-primary-700" aria-hidden="true" />
          Generated Job Card (Editable)
        </h3>
        {publishedJobId && <Badge variant="success">Published to Chittoor Feed</Badge>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Job Title"
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <Select
          label="Trade"
          options={professionOptions}
          placeholder="Select trade"
          value={draft.category}
          onChange={(e) => setDraft({ ...draft, category: e.target.value as Profession | '' })}
        />
        <Input
          label="Locality"
          value={draft.location}
          onChange={(e) => setDraft({ ...draft, location: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-2.5">
          <Input
            label="Budget (₹)"
            type="number"
            value={draft.budget}
            onChange={(e) => setDraft({ ...draft, budget: Number(e.target.value) })}
          />
          <Input
            label="Date"
            type="date"
            value={draft.preferredDate}
            onChange={(e) => setDraft({ ...draft, preferredDate: e.target.value })}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.materialsProvided}
            onChange={(e) => setDraft({ ...draft, materialsProvided: e.target.checked })}
            className="w-4 h-4 rounded border-surface-400 text-primary-700"
          />
          Materials provided on site
        </label>

        <div className="flex flex-wrap gap-2">
          {onApplyToForm ? (
            <Button size="sm" variant="outline" onClick={() => onApplyToForm(draft)}>
              Fill Full Form Below
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/hire/post-job')}
            >
              Open Full Form
            </Button>
          )}
          {!publishedJobId ? (
            <Button size="sm" onClick={handlePublishNow}>
              <Check size={15} className="mr-1.5" aria-hidden="true" />
              Publish Job
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => navigate('/hire')}>
              View in Posted Jobs
              <ArrowRight size={14} className="ml-1.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function WorkerRegDraftBlockView({
  initialDraft,
}: {
  initialDraft: {
    name: string;
    phone: string;
    profession: Profession | '';
    skills: string[];
    yearsExperience: number;
    location: string;
    minimumWage: number;
    languages: Language[];
    introduction: string;
  };
}) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initialDraft);
  const [saved, setSaved] = useState(false);

  const professionOptions = Object.entries(PROFESSION_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  function handleSaveWorker() {
    if (!draft.name.trim() || !draft.phone.trim()) return;
    const worker: Worker = {
      id: generateId('w'),
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      profession: (draft.profession || 'electrician') as Profession,
      skills: draft.skills.length > 0 ? draft.skills : ['General Service'],
      yearsExperience: Number(draft.yearsExperience) || 1,
      location: draft.location.trim() || 'Chittoor Town',
      serviceRadius: 15,
      minimumWage: Number(draft.minimumWage) || 700,
      availability: 'available',
      languages: draft.languages,
      introduction: draft.introduction,
      rating: 0,
      totalJobs: 0,
      joinedDate: 'Today',
      isDemo: false,
    };
    saveWorker(worker);
    setCurrentUser({ id: worker.id, role: 'worker', name: worker.name });
    setSaved(true);
  }

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink-900 flex items-center gap-2">
          <UserCheck size={16} className="text-primary-700" aria-hidden="true" />
          Generated Worker Resume Card
        </h3>
        {saved && <Badge variant="success">Profile Published</Badge>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Full Name"
          placeholder="Enter your name"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <Input
          label="Phone Number"
          placeholder="+91 9876543210"
          value={draft.phone}
          onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
        />
        <Select
          label="Trade"
          options={professionOptions}
          placeholder="Select trade"
          value={draft.profession}
          onChange={(e) => setDraft({ ...draft, profession: e.target.value as Profession | '' })}
        />
        <Input
          label="Locality"
          value={draft.location}
          onChange={(e) => setDraft({ ...draft, location: e.target.value })}
        />
        <Input
          label="Experience (Years)"
          type="number"
          value={draft.yearsExperience}
          onChange={(e) => setDraft({ ...draft, yearsExperience: Number(e.target.value) })}
        />
        <Input
          label="Minimum Daily Rate (₹)"
          type="number"
          value={draft.minimumWage}
          onChange={(e) => setDraft({ ...draft, minimumWage: Number(e.target.value) })}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {draft.languages.map((l) => {
          const m = LANGUAGE_REGISTRY[l];
          return <Badge key={l}>{m ? `${m.nativeName} (${m.englishName})` : l}</Badge>;
        })}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => navigate('/profile?register=worker')}>
          Open Full Form
        </Button>
        {!saved ? (
          <Button
            size="sm"
            disabled={!draft.name.trim() || !draft.phone.trim()}
            onClick={handleSaveWorker}
          >
            <Check size={15} className="mr-1.5" aria-hidden="true" />
            Save Worker Profile
          </Button>
        ) : (
          <Button size="sm" onClick={() => navigate('/profile')}>
            Open Worker Dashboard
            <ArrowRight size={14} className="ml-1.5" aria-hidden="true" />
          </Button>
        )}
      </div>
    </Card>
  );
}

function MatchedWorkersBlockView({
  title,
  matches,
  workers,
  syntheticJob,
}: {
  title: string;
  matches: { workerId: string; score: number; reasons: { factor: string; label: string; score: number; detail: string }[] }[];
  workers: Worker[];
  syntheticJob: Job;
}) {
  const navigate = useNavigate();

  function handleSelectAndBook(workerId: string) {
    const persistedJob: Job = {
      ...syntheticJob,
      id: generateId('j'),
    };
    saveJob(persistedJob);
    const customerId = getCurrentUser()?.id ?? 'c1';
    const booking = createBooking(persistedJob.id, workerId, customerId);
    selectWorkerForBooking(booking.id, workerId);
    navigate('/bookings');
  }

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink-900">{title}</h3>
        <span className="text-xs text-ink-500">Select to initiate booking</span>
      </div>

      <div className="space-y-2.5">
        {matches.map((m) => {
          const worker = workers.find((w) => w.id === m.workerId);
          if (!worker) return null;
          const label = getMatchLabel(m.score);

          return (
            <div key={worker.id} className="p-3.5 rounded-lg border border-surface-200 bg-surface-50 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                    <ProfessionIcon profession={worker.profession} size={17} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink-900">{worker.name}</span>
                      <Badge variant={m.score >= 60 ? 'success' : 'warning'}>
                        <span className="tabular-nums">{m.score}%</span> · {label.text}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500 mt-0.5 tabular-nums">
                      <span>{PROFESSION_LABELS[worker.profession]}</span>
                      <span>·</span>
                      <span>{worker.location}</span>
                      <span>·</span>
                      <span>₹{worker.minimumWage}/day</span>
                      <span>·</span>
                      <StarRating rating={worker.rating} size={11} />
                    </div>
                  </div>
                </div>
                <Button size="sm" onClick={() => handleSelectAndBook(worker.id)} className="shrink-0">
                  Select &amp; Book
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {m.reasons.map((r) => (
                  <span key={r.factor} title={r.detail} className="text-[11px] px-2 py-0.5 rounded bg-white border border-surface-200 text-ink-700 tabular-nums">
                    {r.label}: {r.score}%
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function OpenJobsBlockView({
  title,
  jobs,
  matchScores,
}: {
  title: string;
  jobs: Job[];
  matchScores: Record<string, number>;
}) {
  const navigate = useNavigate();
  const [acceptedIds, setAcceptedIds] = useState<Record<string, boolean>>({});

  function handleAccept(job: Job) {
    const currentUser = getCurrentUser();
    const workerId = currentUser?.role === 'worker' ? currentUser.id : 'w1';
    const booking = createBooking(job.id, workerId, job.customerId);
    selectWorkerForBooking(booking.id, workerId);
    acceptBooking(booking.id);
    setAcceptedIds((prev) => ({ ...prev, [job.id]: true }));
  }

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink-900">{title}</h3>
        <Link to="/find-work" className="text-xs font-semibold text-primary-700 hover:underline">
          Browse all jobs
        </Link>
      </div>
      {jobs.length === 0 ? (
        <p className="text-sm text-ink-500 py-3">No open jobs matched this trade right now.</p>
      ) : (
        <div className="space-y-2.5">
          {jobs.slice(0, 4).map((job) => {
            const score = matchScores[job.id];
            const isAccepted = acceptedIds[job.id];
            return (
              <div key={job.id} className="p-3.5 rounded-lg border border-surface-200 bg-surface-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink-900">{job.title}</span>
                    {score !== undefined && (
                      <Badge variant={score >= 60 ? 'success' : 'warning'}>{score}% Match</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-500 tabular-nums">
                    <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> {job.location}</span>
                    <span className="inline-flex items-center gap-1"><Calendar size={12} aria-hidden="true" /> {job.preferredDate}</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-ink-900"><IndianRupee size={12} aria-hidden="true" /> {job.budget.toLocaleString('en-IN')}</span>
                  </div>
                </div>
                {isAccepted ? (
                  <Button size="sm" variant="secondary" onClick={() => navigate('/bookings')}>
                    View Booking
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => handleAccept(job)} className="shrink-0">
                    Accept Job
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
