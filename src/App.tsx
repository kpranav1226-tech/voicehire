// ============================================================
// VoiceHire — Application Router, Lazy Loading & Error Boundary
// ============================================================

import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
import { AssistantProvider } from './assistant/AssistantContext.tsx';
import { Layout } from './components/layout/Layout';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { HomePage } from './pages/HomePage';

// Lazy-load secondary routes so mobile devices on slow networks paint Home quickly
const LanguageSelectionPage = lazy(() =>
  import('./pages/LanguageSelectionPage').then((m) => ({ default: m.LanguageSelectionPage }))
);
const FindWorkPage = lazy(() =>
  import('./pages/FindWorkPage').then((m) => ({ default: m.FindWorkPage }))
);
const HireWorkersPage = lazy(() =>
  import('./pages/HireWorkersPage').then((m) => ({ default: m.HireWorkersPage }))
);
const PostJobPage = lazy(() =>
  import('./pages/PostJobPage').then((m) => ({ default: m.PostJobPage }))
);
const BookingsPage = lazy(() =>
  import('./pages/BookingsPage').then((m) => ({ default: m.BookingsPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

function PageLoadingFallback() {
  return (
    <div
      className="py-16 flex flex-col items-center justify-center gap-3 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="w-7 h-7 rounded-full border-2 border-primary-700 border-t-transparent animate-spin" aria-hidden="true" />
      <p className="text-sm text-ink-500 font-medium">Loading...</p>
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <AssistantProvider>
          <Layout>
            <ErrorBoundary>
              <Suspense fallback={<PageLoadingFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/language" element={<LanguageSelectionPage />} />
                  <Route path="/find-work" element={<FindWorkPage />} />
                  <Route path="/hire" element={<HireWorkersPage />} />
                  <Route path="/hire/post-job" element={<PostJobPage />} />
                  <Route path="/bookings" element={<BookingsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="*" element={<HomePage />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </Layout>
        </AssistantProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
