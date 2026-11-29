// ============================================================
// VoiceHire — Navigation & Layout Components
// ============================================================

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  Search,
  Users,
  Calendar,
  User,
  Plus,
  WifiOff,
} from 'lucide-react';
import { getCurrentUser, getWorkers } from '../../store/index.ts';
import { useLanguage } from '../../i18n/useLanguage.ts';
import type { TranslationKey } from '../../i18n/types.ts';
import { LanguageTriggerButton, GlobalLanguageModal } from '../voice/LanguageSwitcher';
import { FloatingVoiceAssistant } from '../voice/FloatingVoiceAssistant';

const NAV_ITEMS: { path: string; labelKey: TranslationKey; icon: typeof Home }[] = [
  { path: '/', labelKey: 'nav.home', icon: Home },
  { path: '/find-work', labelKey: 'nav.findWork', icon: Search },
  { path: '/hire', labelKey: 'nav.hire', icon: Users },
  { path: '/bookings', labelKey: 'nav.bookings', icon: Calendar },
  { path: '/profile', labelKey: 'nav.profile', icon: User },
];

function isRouteActive(pathname: string, itemPath: string): boolean {
  if (itemPath === '/') return pathname === '/';
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

export function Header() {
  const location = useLocation();
  const currentUser = getCurrentUser();
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-surface-300">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between min-h-[68px] sm:min-h-[124px] py-2 gap-2 sm:gap-3">
          {/* Brand */}
          <Link to="/" className="flex items-center shrink-0 min-w-0">
            <img
              src="/voicehire-logo.jpg"
              alt="VoiceHire — Speak · Hire · Get Work Done"
              className="h-12 max-w-[165px] sm:max-w-none sm:h-24 md:h-[116px] w-auto object-contain rounded-xl"
            />
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-0.5 xl:gap-1 h-full">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = isRouteActive(location.pathname, item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`relative flex items-center gap-1.5 px-2.5 xl:px-3 h-full text-xs xl:text-sm font-medium whitespace-nowrap transition-colors
                    ${isActive
                      ? 'text-primary-700 font-semibold'
                      : 'text-ink-500 hover:text-ink-900'
                    }`}
                >
                  <Icon size={15} className="shrink-0" aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-2.5 right-2.5 xl:left-3 xl:right-3 h-0.5 bg-primary-700 rounded-t-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Context Controls (Global Language + Post Job) */}
          <div className="flex items-center gap-2 shrink-0">
            {currentUser && (
              <Link
                to="/profile"
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-100 border border-surface-300 text-xs font-medium text-ink-700 hover:border-surface-400 transition-colors whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-primary-600" aria-hidden="true" />
                {currentUser.name}
              </Link>
            )}
            <LanguageTriggerButton />
            <Link
              to="/hire/post-job"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-primary-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap hover:bg-primary-800 transition-colors"
            >
              <Plus size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{t('nav.postJob')}</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const location = useLocation();
  const { t } = useLanguage();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-surface-300 lg:hidden"
    >
      <div className="grid grid-cols-5 h-16">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = isRouteActive(location.pathname, item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`relative flex flex-col items-center justify-center gap-1 transition-colors
                ${isActive ? 'text-primary-700' : 'text-ink-500 hover:text-ink-900'}`}
            >
              {isActive && (
                <span className="absolute top-0 left-4 right-4 h-0.5 bg-primary-700 rounded-b-full" />
              )}
              <Icon size={20} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
              <span className={`text-[10px] leading-none truncate max-w-[68px] ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {t(item.labelKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Footer() {
  const { t } = useLanguage();
  const availableStates = Array.from(
    new Set(
      getWorkers()
        .map((w) => w.state)
        .filter((s): s is string => Boolean(s))
    )
  ).sort((a, b) => a.localeCompare(b));

  return (
    <footer className="border-t border-surface-300 bg-surface-100 mt-12 mb-16 lg:mb-0">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <img
              src="/voicehire-logo.jpg"
              alt="VoiceHire — Speak · Hire · Get Work Done"
              className="h-28 sm:h-32 w-auto object-contain rounded-xl mb-3"
            />
            <p className="text-ink-500 mt-1 leading-relaxed">
              {t('home.heroSubtitle')}
            </p>
          </div>

          <div>
            <p className="font-semibold text-ink-900 mb-2">{t('nav.home')}</p>
            <ul className="space-y-1.5 text-ink-500">
              <li><Link to="/hire" className="hover:text-primary-700 transition-colors">{t('nav.hire')}</Link></li>
              <li><Link to="/hire/post-job" className="hover:text-primary-700 transition-colors">{t('nav.postJob')}</Link></li>
              <li><Link to="/find-work" className="hover:text-primary-700 transition-colors">{t('nav.findWork')}</Link></li>
              <li><Link to="/bookings" className="hover:text-primary-700 transition-colors">{t('nav.bookings')}</Link></li>
              <li><Link to="/language" className="hover:text-primary-700 transition-colors">{t('nav.language')}</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-semibold text-ink-900 mb-2">
              Available Across India ({availableStates.length} States & UTs)
            </p>
            <p className="text-ink-500 leading-relaxed">
              {availableStates.join(', ')}.
            </p>
            <p className="text-xs text-ink-500 mt-2 pt-2 border-t border-surface-300">
              {t('common.footerNotice')}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function OfflineNotice() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="bg-accent-amber-light border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2"
    >
      <WifiOff size={14} className="shrink-0" aria-hidden="true" />
      <span>
        You are offline. Local profiles and saved bookings still work; speech recognition may require an internet connection — typed fallback is ready.
      </span>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface-50 text-ink-900">
      <Header />
      <OfflineNotice />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
      <Footer />
      <BottomNav />
      <GlobalLanguageModal />
      <FloatingVoiceAssistant />
    </div>
  );
}
