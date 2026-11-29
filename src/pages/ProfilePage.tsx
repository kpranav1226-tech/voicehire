// ============================================================
// VoiceHire — Profile & Role Selection Page
// ============================================================

import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  User, Mic, MapPin, Briefcase, Clock,
  IndianRupee, Edit2, Save, RotateCcw, ArrowRight, Pencil, Globe
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { TextArea } from '../components/ui/TextArea';
import { StarRating } from '../components/ui/StarRating';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import { VoiceInput } from '../components/voice/VoiceInput';
import { extractEntitiesFromText } from '../genui/planner.ts';
import {
  getCurrentUser, setCurrentUser, saveWorker, getWorkerById,
  generateId, saveCustomer, resetDemoData, getBookingsForWorker, getJobById,
  getJobs, getBookings, getOpenJobs
} from '../store/index.ts';
import { PortfolioManager } from '../components/profile/PortfolioManager';
import { AnalyticsDashboard } from '../components/profile/AnalyticsDashboard';
import { readValidatedImageFile } from '../engine/imageUpload.ts';
import {
  PROFESSION_LABELS, BOOKING_STATUS_LABELS
} from '../types/index.ts';
import { SUPPORTED_LANGUAGES, LANGUAGE_REGISTRY } from '../i18n/languages.ts';
import { useLanguage } from '../i18n/useLanguage.ts';
import type { Worker, Profession, Language, Availability } from '../types/index.ts';

type ProfileMode = 'choose' | 'view' | 'register' | 'edit';

export function ProfilePage() {
  const [searchParams] = useSearchParams();
  const registerAs = searchParams.get('register');
  const currentUser = getCurrentUser();

  const [mode, setMode] = useState<ProfileMode>(
    registerAs === 'worker' ? 'register' : currentUser ? 'view' : 'choose'
  );
  const [workerData, setWorkerData] = useState<Worker | null>(
    currentUser?.role === 'worker' ? getWorkerById(currentUser.id) ?? null : null
  );

  if (mode === 'register') {
    return (
      <WorkerRegistration
        onCancel={() => setMode(currentUser ? 'view' : 'choose')}
        onComplete={(worker) => {
          setWorkerData(worker);
          setMode('view');
        }}
      />
    );
  }

  if (mode === 'view' && workerData) {
    return <WorkerProfile worker={workerData} onEdit={() => setMode('edit')} />;
  }

  if (mode === 'edit' && workerData) {
    return (
      <WorkerRegistration
        existingWorker={workerData}
        onCancel={() => setMode('view')}
        onComplete={(worker) => {
          setWorkerData(worker);
          setMode('view');
        }}
      />
    );
  }

  if (mode === 'view' && currentUser?.role === 'customer') {
    return <CustomerProfile user={currentUser} />;
  }

  return (
    <RoleSelection
      onSelect={(role) => {
        if (role === 'worker') {
          setMode('register');
        } else {
          const id = generateId('c');
          saveCustomer({ id, name: 'Chittoor Household', phone: '', location: 'Chittoor Town', isDemo: false });
          setCurrentUser({ id, role: 'customer', name: 'Chittoor Household' });
          setMode('view');
        }
      }}
      onDemoSignIn={(role) => {
        if (role === 'worker') {
          const demoWorker = getWorkerById('w1');
          if (demoWorker) {
            setCurrentUser({ id: demoWorker.id, role: 'worker', name: demoWorker.name });
            setWorkerData(demoWorker);
            setMode('view');
          }
        } else {
          setCurrentUser({ id: 'c1', role: 'customer', name: 'Srinivas Rao (Demo)' });
          setMode('view');
        }
      }}
    />
  );
}

function RoleSelection({
  onSelect,
  onDemoSignIn,
}: {
  onSelect: (role: 'worker' | 'customer') => void;
  onDemoSignIn: (role: 'worker' | 'customer') => void;
}) {
  const { t, languageMeta, openSwitcher } = useLanguage();

  return (
    <div className="max-w-xl mx-auto space-y-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
            {t('profile.chooseRole')}
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            Register a new profile or jump straight into a simulated Chittoor demo account.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={openSwitcher}>
          <Globe size={14} className="mr-1.5" aria-hidden="true" />
          {languageMeta.nativeName}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card hover padding="md" onClick={() => onSelect('worker')} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect('worker'); } }}>
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center">
              <Briefcase size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold text-ink-900">{t('profile.workerCardTitle')}</h2>
              <p className="text-xs text-ink-500 mt-1 leading-relaxed">
                Record your spoken introduction, set your daily rate, and accept nearby jobs.
              </p>
            </div>
            <span className="inline-flex items-center text-xs font-semibold text-primary-700">
              {t('home.registerWorkerBtn')} <ArrowRight size={14} className="ml-1" aria-hidden="true" />
            </span>
          </div>
        </Card>

        <Card hover padding="md" onClick={() => onSelect('customer')} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect('customer'); } }}>
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-lg bg-accent-blue-light border border-blue-200 text-blue-700 flex items-center justify-center">
              <User size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold text-ink-900">{t('profile.customerCardTitle')}</h2>
              <p className="text-xs text-ink-500 mt-1 leading-relaxed">
                Post repair or helper jobs, inspect worker match breakdowns, and confirm bookings.
              </p>
            </div>
            <span className="inline-flex items-center text-xs font-semibold text-blue-700">
              {t('profile.customerDashboard')} <ArrowRight size={14} className="ml-1" aria-hidden="true" />
            </span>
          </div>
        </Card>
      </div>

      {/* Quick Demo Accounts for Evaluation */}
      <div className="bg-surface-100 border border-surface-300 rounded-xl p-4 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
          Quick Demo Sign-In (Simulated Data)
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Button variant="outline" size="sm" onClick={() => onDemoSignIn('worker')} fullWidth>
            Demo Worker: Ramesh Kumar
          </Button>
          <Button variant="outline" size="sm" onClick={() => onDemoSignIn('customer')} fullWidth>
            Demo Customer: Srinivas Rao
          </Button>
        </div>
      </div>

      <div className="text-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            resetDemoData();
            window.location.reload();
          }}
        >
          <RotateCcw size={14} className="mr-1.5" aria-hidden="true" />
          Reset All Demo Data
        </Button>
      </div>
    </div>
  );
}

function WorkerRegistration({
  existingWorker,
  onCancel,
  onComplete,
}: {
  existingWorker?: Worker;
  onCancel: () => void;
  onComplete: (worker: Worker) => void;
}) {
  const [step, setStep] = useState<'form' | 'voice' | 'preview'>('form');
  const [form, setForm] = useState({
    name: existingWorker?.name || '',
    phone: existingWorker?.phone || '',
    profession: existingWorker?.profession || '',
    skills: existingWorker?.skills.join(', ') || '',
    yearsExperience: existingWorker?.yearsExperience.toString() || '',
    location: existingWorker?.location || '',
    serviceRadius: existingWorker?.serviceRadius.toString() || '15',
    minimumWage: existingWorker?.minimumWage.toString() || '',
    availability: existingWorker?.availability || 'available',
    languages: existingWorker?.languages || ['telugu'],
    introduction: existingWorker?.introduction || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate(): boolean {
    const e: Record<string, string> = {};
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (!form.name.trim()) e.name = 'Name is required';
    if (phoneDigits.length < 10) e.phone = 'Enter a valid 10-digit phone number';
    if (!form.profession) e.profession = 'Select a trade';
    if (!form.skills.trim()) e.skills = 'Enter at least one skill';
    if (form.yearsExperience === '' || Number(form.yearsExperience) < 0) e.yearsExperience = 'Enter valid experience';
    if (!form.location.trim()) e.location = 'Location is required';
    if (!form.minimumWage || Number(form.minimumWage) <= 0) e.minimumWage = 'Enter valid daily rate';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleVoiceIntro(text: string) {
    const extracted = extractEntitiesFromText(text);
    setForm((prev) => ({
      ...prev,
      introduction: text,
      name: prev.name || extracted.name || '',
      phone: prev.phone || extracted.phone || '',
      profession: prev.profession || extracted.profession || '',
      skills: prev.skills || (extracted.skills?.join(', ') ?? ''),
      yearsExperience: prev.yearsExperience || (extracted.yearsExperience !== undefined ? String(extracted.yearsExperience) : ''),
      location: prev.location || extracted.location || '',
      minimumWage: prev.minimumWage || (extracted.dailyWage !== undefined ? String(extracted.dailyWage) : extracted.budget !== undefined ? String(extracted.budget) : ''),
      languages: extracted.languages && extracted.languages.length > 0 ? extracted.languages : prev.languages,
    }));
    setStep('form');
  }

  function handlePreview() {
    if (!validate()) return;
    setStep('preview');
  }

  function handleSave() {
    const worker: Worker = {
      id: existingWorker?.id || generateId('w'),
      name: form.name.trim(),
      phone: form.phone.trim(),
      profession: form.profession as Profession,
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      yearsExperience: Number(form.yearsExperience),
      location: form.location.trim(),
      serviceRadius: Number(form.serviceRadius) || 15,
      minimumWage: Number(form.minimumWage),
      availability: form.availability as Availability,
      languages: form.languages as Language[],
      introduction: form.introduction.trim(),
      rating: existingWorker?.rating || 0,
      totalJobs: existingWorker?.totalJobs || 0,
      joinedDate: existingWorker?.joinedDate || 'Today',
      isDemo: existingWorker?.isDemo ?? false,
    };

    saveWorker(worker);
    setCurrentUser({ id: worker.id, role: 'worker', name: worker.name });
    onComplete(worker);
  }

  const professionOptions = Object.entries(PROFESSION_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  const languageOptions = SUPPORTED_LANGUAGES.map((meta) => ({
    value: meta.id,
    label: `${meta.nativeName} (${meta.englishName})`,
  }));

  if (step === 'voice') {
    return (
      <div className="max-w-xl mx-auto space-y-5">
        <button
          type="button"
          onClick={() => setStep('form')}
          className="text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
        >
          ← Back to registration form
        </button>
        <Card padding="lg">
          <h2 className="font-display text-xl font-semibold text-ink-900 mb-1">Spoken Introduction</h2>
          <p className="text-sm text-ink-500 mb-5">
            Speak naturally about your work, years of experience, and areas you cover in Chittoor.
          </p>
          <VoiceInput
            onComplete={handleVoiceIntro}
            placeholder="Tell customers about your trade and skills..."
            label="Voice Introduction"
            initialValue={form.introduction}
          />
        </Card>
      </div>
    );
  }

  if (step === 'preview') {
    const previewWorker: Worker = {
      id: 'preview',
      name: form.name,
      phone: form.phone,
      profession: form.profession as Profession,
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      yearsExperience: Number(form.yearsExperience),
      location: form.location,
      serviceRadius: Number(form.serviceRadius) || 15,
      minimumWage: Number(form.minimumWage),
      availability: form.availability as Availability,
      languages: form.languages as Language[],
      introduction: form.introduction,
      rating: existingWorker?.rating || 0,
      totalJobs: existingWorker?.totalJobs || 0,
      joinedDate: existingWorker?.joinedDate || 'Today',
      isDemo: false,
    };

    return (
      <div className="max-w-xl mx-auto space-y-5">
        <button
          type="button"
          onClick={() => setStep('form')}
          className="text-sm font-medium text-ink-700 hover:text-ink-900 cursor-pointer"
        >
          ← Back to edit
        </button>
        <h2 className="font-display text-2xl font-semibold text-ink-900">Preview Worker Profile</h2>
        <WorkerProfileCard worker={previewWorker} />
        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <Button variant="outline" onClick={() => setStep('form')} fullWidth>
            Edit Details
          </Button>
          <Button onClick={handleSave} fullWidth>
            <Save size={16} className="mr-2" aria-hidden="true" />
            {existingWorker ? 'Save Changes' : 'Publish Profile'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
            {existingWorker ? 'Edit Worker Profile' : 'Worker Registration'}
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            {existingWorker ? 'Update your availability, daily rate, or voice intro.' : 'Register your trade so local households can find and book you.'}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Back
        </Button>
      </div>

      <Card padding="lg">
        <div className="space-y-5">
          <Input
            label="Full Name"
            placeholder="e.g., Ramesh Kumar"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={errors.name}
          />

          <Input
            label="Phone Number"
            type="tel"
            placeholder="e.g., +91 9876543210"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            error={errors.phone}
          />

          <Select
            label="Trade / Profession"
            options={professionOptions}
            placeholder="Select your trade"
            value={form.profession}
            onChange={(e) => setForm({ ...form, profession: e.target.value })}
            error={errors.profession}
          />

          <Input
            label="Specific Skills"
            placeholder="e.g., Wiring, Fan Installation, MCB Repair"
            helperText="Separate multiple skills with commas"
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
            error={errors.skills}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Years of Experience"
              type="number"
              placeholder="e.g., 5"
              value={form.yearsExperience}
              onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })}
              error={errors.yearsExperience}
            />
            <Input
              label="Minimum Daily Rate (₹)"
              type="number"
              placeholder="e.g., 800"
              value={form.minimumWage}
              onChange={(e) => setForm({ ...form, minimumWage: e.target.value })}
              error={errors.minimumWage}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Home Locality"
              placeholder="e.g., Chittoor Town"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              error={errors.location}
            />
            <Input
              label="Service Radius (km)"
              type="number"
              placeholder="e.g., 15"
              value={form.serviceRadius}
              onChange={(e) => setForm({ ...form, serviceRadius: e.target.value })}
            />
          </div>

          <Select
            label="Current Availability"
            options={[
              { value: 'available', label: 'Available for Work' },
              { value: 'busy', label: 'Currently Busy' },
              { value: 'unavailable', label: 'Not Available' },
            ]}
            value={form.availability}
            onChange={(e) => setForm({ ...form, availability: e.target.value as Availability })}
          />

          <div>
            <label className="block text-sm font-medium text-ink-700 mb-2">Spoken Languages</label>
            <div className="flex flex-wrap gap-2">
              {languageOptions.map((lang) => {
                const isSelected = form.languages.includes(lang.value as Language);
                return (
                  <button
                    key={lang.value}
                    type="button"
                    onClick={() => {
                      setForm({
                        ...form,
                        languages: isSelected
                          ? form.languages.filter((l) => l !== lang.value)
                          : [...form.languages, lang.value as Language],
                      });
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer
                      ${isSelected
                        ? 'bg-primary-700 text-white border-primary-800'
                        : 'bg-surface-100 text-ink-700 border-surface-300 hover:bg-surface-200'
                      }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="worker-intro" className="text-sm font-medium text-ink-700">
                Personal Introduction
              </label>
              <button
                type="button"
                onClick={() => setStep('voice')}
                className="text-xs font-semibold text-primary-700 hover:text-primary-800 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary-50 border border-primary-200 cursor-pointer transition-colors"
              >
                <Mic size={13} aria-hidden="true" />
                Record voice intro
              </button>
            </div>
            <TextArea
              id="worker-intro"
              placeholder="Tell households about your experience and reliability..."
              value={form.introduction}
              onChange={(e) => setForm({ ...form, introduction: e.target.value })}
              rows={4}
            />
          </div>
        </div>
      </Card>

      <Button onClick={handlePreview} fullWidth size="lg">
        Preview Profile
      </Button>
    </div>
  );
}

function WorkerProfileCard({ worker }: { worker: Worker }) {
  return (
    <Card padding="lg">
      <div className="space-y-5">
        <div className="flex items-start gap-4">
          {worker.profilePhotoUrl ? (
            <img
              src={worker.profilePhotoUrl}
              alt={worker.name}
              className="w-14 h-14 rounded-xl object-cover border border-surface-300 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
              <ProfessionIcon profession={worker.profession} size={24} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-ink-900">{worker.name}</h3>
              {worker.isDemo && <Badge>Demo</Badge>}
            </div>
            <p className="text-sm text-primary-700 font-semibold">{PROFESSION_LABELS[worker.profession]}</p>
            {worker.totalJobs > 0 && (
              <div className="flex items-center gap-2 mt-1">
                <StarRating rating={worker.rating} size={14} />
                <span className="text-xs text-ink-500 tabular-nums">{worker.rating} · {worker.totalJobs} jobs</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500 inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> Location</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{worker.location}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500 inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" /> Experience</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{worker.yearsExperience} years</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500 inline-flex items-center gap-1"><IndianRupee size={12} aria-hidden="true" /> Daily Rate</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">₹{worker.minimumWage}+</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs text-ink-500 inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> Service Radius</p>
            <p className="text-sm font-semibold text-ink-900 mt-0.5">{worker.serviceRadius} km</p>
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

        {worker.introduction && (
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-1.5">Voice Introduction</h4>
            <p className="text-sm text-ink-700 leading-relaxed">{worker.introduction}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {worker.languages.map((l) => {
              const m = LANGUAGE_REGISTRY[l];
              return <Badge key={l}>{m ? `${m.nativeName} (${m.englishName})` : l}</Badge>;
            })}
          </div>
          <Badge
            variant={worker.availability === 'available' ? 'success' : worker.availability === 'busy' ? 'warning' : 'error'}
            size="md"
          >
            {worker.availability === 'available' ? 'Available' : worker.availability === 'busy' ? 'Busy' : 'Unavailable'}
          </Badge>
        </div>
      </div>
    </Card>
  );
}

function CustomerProfile({ user }: { user: { id: string; role: 'worker' | 'customer'; name: string } }) {
  const { t, languageMeta, openSwitcher } = useLanguage();
  const jobs = getJobs();
  const bookings = getBookings();
  const myJobs = jobs.filter((j) => j.customerId === user.id || j.customerId === 'current_user');
  const myBookings = bookings.filter((b) => b.customerId === user.id || b.customerId === 'current_user' || b.isDemo);

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
            {t('profile.customerDashboard')}
          </h1>
          <p className="text-sm text-ink-500 mt-0.5">Signed in as {user.name}</p>
        </div>
        <Link to="/hire/post-job">
          <Button size="sm">
            <Briefcase size={15} className="mr-1.5" aria-hidden="true" />
            {t('nav.postJob')}
          </Button>
        </Link>
      </div>

      {/* Language & Voice Settings */}
      <Card padding="md" className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
            {t('profile.languageSettings')}
          </p>
          <p className="text-sm font-semibold text-ink-900 mt-0.5">
            {languageMeta.nativeName} ({languageMeta.englishName} · {languageMeta.speechLocale})
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={openSwitcher}>
          <Globe size={14} className="mr-1.5" aria-hidden="true" />
          {t('nav.language')}
        </Button>
      </Card>

      <div className="grid grid-cols-2 gap-3 tabular-nums">
        <Card padding="md" className="bg-primary-50 border-primary-200">
          <p className="text-xs font-medium text-primary-700">Your Posted Jobs</p>
          <p className="text-2xl font-bold text-primary-900 mt-0.5">{myJobs.length}</p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-ink-500">Tracked Bookings</p>
          <p className="text-2xl font-bold text-ink-900 mt-0.5">{myBookings.length}</p>
        </Card>
      </div>

      <Card padding="md">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-ink-900">Posted Job Requests</h2>
          <Link to="/hire" className="text-xs font-semibold text-primary-700 hover:underline">
            View all &amp; matches
          </Link>
        </div>
        {myJobs.length === 0 ? (
          <p className="text-sm text-ink-500 py-2">
            You haven&apos;t posted any jobs yet. Click &ldquo;Post a Job&rdquo; to find matching workers.
          </p>
        ) : (
          <div className="divide-y divide-surface-200">
            {myJobs.map((j) => (
              <div key={j.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900 truncate">{j.title}</p>
                  <p className="text-xs text-ink-500 tabular-nums">
                    {j.location} · ₹{j.budget.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={j.status === 'open' ? 'success' : 'default'}>{j.status}</Badge>
                  <Link to={`/hire/post-job?editJobId=${j.id}`} aria-label={`Edit ${j.title}`}>
                    <Button variant="ghost" size="sm">
                      <Pencil size={14} aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="flex gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCurrentUser(null);
            window.location.reload();
          }}
          fullWidth
        >
          Switch Account
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            resetDemoData();
            setCurrentUser(null);
            window.location.reload();
          }}
          fullWidth
        >
          <RotateCcw size={14} className="mr-1.5" aria-hidden="true" />
          Reset Demo Data
        </Button>
      </div>
    </div>
  );
}

function WorkerProfile({ worker: initialWorker, onEdit }: { worker: Worker; onEdit: () => void }) {
  const { t, languageMeta, openSwitcher } = useLanguage();
  const [worker, setWorker] = useState<Worker>(initialWorker);
  const [photoError, setPhotoError] = useState('');
  const workerBookings = getBookingsForWorker(worker.id);
  const completedBookings = workerBookings.filter((b) => b.status === 'completion_confirmed');
  const activeBookings = workerBookings.filter((b) => b.status !== 'completion_confirmed');

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await readValidatedImageFile(file);
    if (!res.ok || !res.dataUrl) {
      setPhotoError(res.error ?? 'Failed to upload image.');
      return;
    }
    setPhotoError('');
    const updated = { ...worker, profilePhotoUrl: res.dataUrl };
    saveWorker(updated);
    setWorker(updated);
  }

  function handleRemovePhoto() {
    const updated = { ...worker, profilePhotoUrl: undefined };
    saveWorker(updated);
    setWorker(updated);
    setPhotoError('');
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
          {t('profile.workerDashboard')}
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <Link to="/find-work">
            <Button size="sm">
              <Mic size={14} className="mr-1.5" aria-hidden="true" />
              {t('nav.findWork')}
            </Button>
          </Link>
          <Button variant="outline" onClick={onEdit} size="sm">
            <Edit2 size={15} className="mr-1.5" aria-hidden="true" />
            {t('common.edit')}
          </Button>
        </div>
      </div>

      {/* Language & Voice Settings */}
      <Card padding="md" className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
            {t('profile.languageSettings')}
          </p>
          <p className="text-sm font-semibold text-ink-900 mt-0.5">
            {languageMeta.nativeName} ({languageMeta.englishName} · {languageMeta.speechLocale})
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={openSwitcher}>
          <Globe size={14} className="mr-1.5" aria-hidden="true" />
          {t('nav.language')}
        </Button>
      </Card>

      <WorkerProfileCard worker={worker} />

      {/* Profile Photo Upload */}
      <Card padding="md" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-ink-900">Profile Photo</p>
            <p className="text-xs text-ink-500">JPG, PNG, or WebP up to 500 KB</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center px-3 py-1.5 rounded-lg border border-surface-300 bg-white text-xs font-semibold text-ink-800 hover:border-primary-500 cursor-pointer">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="sr-only"
              />
              {worker.profilePhotoUrl ? 'Replace Photo' : 'Upload Photo'}
            </label>
            {worker.profilePhotoUrl && (
              <Button type="button" size="sm" variant="ghost" onClick={handleRemovePhoto}>
                Remove
              </Button>
            )}
          </div>
        </div>
        {photoError && <p className="text-xs text-accent-red font-medium">{photoError}</p>}
      </Card>

      {/* Honest Worker Analytics */}
      <AnalyticsDashboard worker={worker} bookings={workerBookings} openJobs={getOpenJobs()} />

      {/* Work Portfolio */}
      <PortfolioManager
        worker={worker}
        editable
        onSavePortfolio={(nextPortfolio) => {
          const updated = { ...worker, portfolio: nextPortfolio };
          saveWorker(updated);
          setWorker(updated);
        }}
      />

      <Card padding="md">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-ink-900">Work Activity</h2>
          <Link to="/bookings" className="text-xs font-semibold text-primary-700 hover:underline">
            Manage in Bookings
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-4 tabular-nums">
          <div className="p-3 rounded-lg bg-primary-50 border border-primary-200">
            <p className="text-xs font-medium text-primary-700">Active Bookings</p>
            <p className="text-2xl font-bold text-primary-900">{activeBookings.length}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
            <p className="text-xs font-medium text-ink-500">Completed Work</p>
            <p className="text-2xl font-bold text-ink-900">{completedBookings.length}</p>
          </div>
        </div>
        {workerBookings.length > 0 ? (
          <div className="divide-y divide-surface-200">
            {workerBookings.map((b) => {
              const job = getJobById(b.jobId);
              return (
                <div key={b.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-900 truncate">{job?.title ?? 'Job Booking'}</p>
                    {b.feedback && (
                      <p className="text-xs text-ink-500 mt-0.5 tabular-nums">
                        Feedback: {b.feedback.rating}/5 {b.feedback.comment ? `— "${b.feedback.comment}"` : ''}
                      </p>
                    )}
                  </div>
                  <Badge variant={b.status === 'completion_confirmed' ? 'success' : 'warning'}>
                    {BOOKING_STATUS_LABELS[b.status]}
                  </Badge>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-500">
            No bookings assigned yet. Browse <Link to="/find-work" className="text-primary-700 font-semibold hover:underline">Find Work</Link> to accept local requests.
          </p>
        )}
      </Card>

      <div className="flex gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setCurrentUser(null);
            window.location.reload();
          }}
          fullWidth
        >
          Switch Account
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            resetDemoData();
            setCurrentUser(null);
            window.location.reload();
          }}
          fullWidth
        >
          <RotateCcw size={14} className="mr-1.5" aria-hidden="true" />
          Reset Demo Data
        </Button>
      </div>
    </div>
  );
}
