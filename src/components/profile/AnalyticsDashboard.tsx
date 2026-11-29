// ============================================================
// VoiceHire — Honest Worker Profile Analytics Dashboard
// Displays strictly real metrics computed from Worker, Job,
// and Booking records. Clearly notes untracked metrics.
// ============================================================

import { BarChart3, Star, Briefcase, CheckCircle2, Info } from 'lucide-react';
import { Card } from '../ui/Card';
import { ProgressBar } from '../ui/ProgressBar';
import { computeWorkerAnalytics } from '../../engine/analytics.ts';
import type { Booking, Job, Worker } from '../../types/index.ts';

interface AnalyticsDashboardProps {
  worker: Worker;
  bookings: Booking[];
  openJobs: Job[];
}

export function AnalyticsDashboard({ worker, bookings, openJobs }: AnalyticsDashboardProps) {
  const report = computeWorkerAnalytics(worker, bookings, openJobs);

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 size={18} className="text-primary-700" aria-hidden="true" />
          <h3 className="text-base font-semibold text-ink-900">Profile Analytics</h3>
        </div>
        <span className="text-xs font-semibold text-primary-700 tabular-nums">
          {report.completenessPercent}% Complete
        </span>
      </div>

      <ProgressBar value={report.completenessPercent} max={100} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
          <p className="text-xs text-ink-500">Bookings / Apps</p>
          <p className="text-lg font-bold text-ink-900 mt-0.5">{report.totalBookings}</p>
        </div>
        <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
          <p className="text-xs text-ink-500">Completed Jobs</p>
          <p className="text-lg font-bold text-primary-700 mt-0.5">{report.completedBookings}</p>
        </div>
        <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
          <p className="text-xs text-ink-500 inline-flex items-center gap-1">
            <Star size={12} aria-hidden="true" /> Rating
          </p>
          <p className="text-lg font-bold text-ink-900 mt-0.5">
            {report.averageRating !== null ? `${report.averageRating} ★` : 'No ratings'}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-surface-100 border border-surface-200">
          <p className="text-xs text-ink-500 inline-flex items-center gap-1">
            <Briefcase size={12} aria-hidden="true" /> Matching Jobs
          </p>
          <p className="text-lg font-bold text-ink-900 mt-0.5">{report.matchingOpenJobsCount}</p>
        </div>
      </div>

      {report.recommendations.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-700">Suggested Improvements</p>
          <ul className="space-y-1 text-xs text-ink-600">
            {report.recommendations.map((rec) => (
              <li key={rec} className="flex items-start gap-1.5">
                <CheckCircle2 size={13} className="text-primary-700 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-ink-500 flex items-start gap-1.5 pt-2 border-t border-surface-200">
        <Info size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>{report.untrackedMetricsNote}</span>
      </p>
    </Card>
  );
}
