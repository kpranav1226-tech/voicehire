// ============================================================
// VoiceHire — Home Page (Multilingual Voice-First Landing)
// ============================================================

import { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic, Search, Briefcase, ArrowRight,
  MapPin, ChevronRight, Globe
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import { GenUIComposer } from '../components/voice/GenUIComposer';
import { VoiceOnboarding } from '../components/voice/VoiceOnboarding';
import {
  getWorkers,
  getOpenJobs,
  getCurrentUser,
  isOnboardingSkipped,
  setOnboardingSkipped,
} from '../store/index.ts';
import { PROFESSION_LABELS } from '../types/index.ts';
import type { Profession } from '../types/index.ts';
import { useLanguage } from '../i18n/useLanguage.ts';
import { INDIAN_LANGUAGES } from '../i18n/languages.ts';

const PROFESSIONS = Object.keys(PROFESSION_LABELS) as Profession[];

export function HomePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [quickQuery, setQuickQuery] = useState('');
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => isOnboardingSkipped());
  const { language, setLanguage, openSwitcher, t, tProfession } = useLanguage();

  const currentUser = getCurrentUser();
  const forceSetup = searchParams.get('setup') === 'voice';
  const showOnboarding = forceSetup || (!currentUser && !onboardingDismissed);

  const workers = useMemo(() => getWorkers(), []);
  const openJobs = useMemo(() => getOpenJobs(), []);

  const countsByProfession = useMemo(() => {
    const counts: Record<Profession, number> = {
      electrician: 0,
      plumber: 0,
      painter: 0,
      carpenter: 0,
      decorator: 0,
      household_helper: 0,
    };
    for (const w of workers) {
      counts[w.profession] = (counts[w.profession] || 0) + 1;
    }
    return counts;
  }, [workers]);

  if (showOnboarding) {
    return (
      <VoiceOnboarding
        onSkipToMarketplace={() => {
          setOnboardingSkipped(true);
          setOnboardingDismissed(true);
          if (forceSetup) {
            setSearchParams({});
          }
        }}
      />
    );
  }

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    navigate(trimmed ? `/hire?q=${encodeURIComponent(trimmed)}` : '/hire');
  }

  const featuredLanguages = INDIAN_LANGUAGES.slice(0, 6);

  return (
    <div className="space-y-10 sm:space-y-14">
      {/* Immediate Native-Script Multilingual Access Strip */}
      <section
        aria-label={t('nav.language')}
        className="bg-white rounded-xl border border-surface-300 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-700 shrink-0">
          <Globe size={15} className="text-primary-700" aria-hidden="true" />
          <span>{t('home.chooseLangBanner')}:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {featuredLanguages.map((item) => {
            const active = language === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLanguage(item.id, true)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer
                  ${active
                    ? 'bg-primary-700 text-white border-primary-800'
                    : 'bg-surface-50 text-ink-800 border-surface-300 hover:border-primary-500'
                  }`}
              >
                {item.nativeName}
              </button>
            );
          })}
          <button
            type="button"
            onClick={openSwitcher}
            className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold bg-primary-50 text-primary-800 border border-primary-200 hover:bg-primary-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Mic size={13} aria-hidden="true" />
            <span>+6 / Voice Switch</span>
          </button>
          {!currentUser && (
            <button
              type="button"
              onClick={() => {
                setOnboardingSkipped(false);
                setOnboardingDismissed(false);
              }}
              className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold bg-primary-700 text-white hover:bg-primary-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic size={13} aria-hidden="true" />
              <span>Voice Setup</span>
            </button>
          )}
        </div>
      </section>

      {/* Asymmetric Editorial + Directory Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-700">
            <MapPin size={14} aria-hidden="true" />
            <span>{t('home.eyebrow')}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-ink-900 leading-[1.12] tracking-[-0.02em]">
            {t('home.heroTitle')}
            <span className="block text-primary-700 mt-1">
              {t('home.heroAccent')}
            </span>
          </h1>

          <p className="text-base sm:text-lg text-ink-700 max-w-xl leading-relaxed">
            {t('home.heroSubtitle')}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link to="/hire">
              <Button size="lg" className="w-full sm:w-auto">
                <Search size={18} className="mr-2" aria-hidden="true" />
                {t('home.browseWorkers')} ({workers.length})
              </Button>
            </Link>
            <Link to="/find-work">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                <Briefcase size={18} className="mr-2" aria-hidden="true" />
                {t('home.findWorkBtn')} ({openJobs.length})
              </Button>
            </Link>
          </div>

          <div className="pt-3 border-t border-surface-300 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-500">
            <span className="font-semibold text-ink-700">{t('nav.area')}:</span>
            <span>Chittoor Town</span>
            <span aria-hidden="true">·</span>
            <span>Tirupati Road</span>
            <span aria-hidden="true">·</span>
            <span>Kuppam</span>
            <span aria-hidden="true">·</span>
            <span>Palamaner</span>
            <span aria-hidden="true">·</span>
            <span>Puttur</span>
            <span aria-hidden="true">·</span>
            <span>Madanapalle</span>
          </div>
        </div>

        {/* Right: Utilitarian Trade Directory Card */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-surface-300 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink-900">{t('home.quickLookup')}</h2>
            <span className="text-xs text-ink-500 tabular-nums">{workers.length} {t('home.profilesCount')}</span>
          </div>

          <form onSubmit={handleQuickSearch} className="flex gap-2 mb-4">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden="true" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={t('home.searchPlaceholder')}
                aria-label={t('home.quickLookup')}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-surface-300 bg-surface-50 text-sm text-ink-900 placeholder:text-ink-500/70 focus:bg-white focus:border-primary-600 focus:outline-none"
              />
            </div>
            <Button type="submit" size="md">{t('home.searchBtn')}</Button>
          </form>

          <div className="divide-y divide-surface-200 border-t border-surface-200">
            {PROFESSIONS.map((key) => (
              <Link
                key={key}
                to={`/hire?profession=${key}`}
                className="flex items-center justify-between py-2.5 px-1.5 -mx-1.5 rounded-md hover:bg-surface-100 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-primary-50 text-primary-700 flex items-center justify-center shrink-0">
                    <ProfessionIcon profession={key} size={17} />
                  </span>
                  <span className="text-sm font-medium text-ink-900">{tProfession(key)}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-ink-500 tabular-nums">
                  <span>{countsByProfession[key]} {t('home.availableCount')}</span>
                  <ChevronRight size={15} className="text-ink-500 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Constrained Generative UI Workspace */}
      <section aria-label="Voice and natural language intent composer">
        <GenUIComposer />
      </section>

      {/* Hairline-Ruled 3-Step Workflow Strip */}
      <section className="border-y border-surface-300 py-8 sm:py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">{t('home.howItWorks')}</p>
            <h2 className="font-display text-2xl font-semibold text-ink-900 mt-1">
              {t('home.howHeading')}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          <div className="space-y-2">
            <span className="text-xs font-bold text-primary-700 tabular-nums tracking-wider">01</span>
            <h3 className="text-base font-semibold text-ink-900">{t('home.step1Title')}</h3>
            <p className="text-sm text-ink-700 leading-relaxed">{t('home.step1Desc')}</p>
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold text-primary-700 tabular-nums tracking-wider">02</span>
            <h3 className="text-base font-semibold text-ink-900">{t('home.step2Title')}</h3>
            <p className="text-sm text-ink-700 leading-relaxed">{t('home.step2Desc')}</p>
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold text-primary-700 tabular-nums tracking-wider">03</span>
            <h3 className="text-base font-semibold text-ink-900">{t('home.step3Title')}</h3>
            <p className="text-sm text-ink-700 leading-relaxed">{t('home.step3Desc')}</p>
          </div>
        </div>
      </section>

      {/* Two Clear Action Paths */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-surface-300 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-ink-900">
              {t('home.forCustomersTitle')}
            </h2>
            <p className="text-sm text-ink-700 leading-relaxed">
              {t('home.forCustomersDesc')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/hire/post-job">
              <Button size="md">
                {t('home.postJobBtn')}
                <ArrowRight size={16} className="ml-2" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/hire">
              <Button variant="ghost" size="md">{t('home.browseWorkers')}</Button>
            </Link>
          </div>
        </div>

        <div className="bg-primary-800 rounded-xl border border-primary-900 p-6 text-white flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-white">
              {t('home.forWorkersTitle')}
            </h2>
            <p className="text-sm text-primary-100 leading-relaxed">
              {t('home.forWorkersDesc')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/profile?register=worker">
              <Button variant="secondary" size="md">
                {t('home.registerWorkerBtn')}
                <ArrowRight size={16} className="ml-2" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/find-work">
              <Button
                variant="ghost"
                size="md"
                className="text-primary-100 hover:text-white hover:bg-primary-700"
              >
                {t('home.findWorkBtn')}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
