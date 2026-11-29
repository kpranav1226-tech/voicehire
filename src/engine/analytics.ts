// ============================================================
// VoiceHire — Honest Worker Profile Analytics Engine
// Computes metrics strictly from real Worker, Job, and Booking
// records. Never invents profile views or fake graph values.
// ============================================================

import type { Booking, Job, Worker } from '../types/index.ts';

export interface WorkerReviewItem {
  bookingId: string;
  rating: number;
  comment: string;
  date: string;
}

export interface WorkerAnalyticsReport {
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  pendingAcceptanceBookings: number;
  averageRating: number | null;
  reviewCount: number;
  reviews: WorkerReviewItem[];
  portfolioCount: number;
  completenessPercent: number;
  missingFields: string[];
  matchingOpenJobsCount: number;
  recommendations: string[];
  untrackedMetricsNote: string;
}

export function computeWorkerAnalytics(
  worker: Worker,
  workerBookings: Booking[],
  openJobs: Job[]
): WorkerAnalyticsReport {
  const completed = workerBookings.filter(
    (b) => b.status === 'work_completed' || b.status === 'completion_confirmed'
  );
  const pendingAcceptance = workerBookings.filter((b) => b.status === 'worker_selected');
  const active = workerBookings.filter(
    (b) =>
      b.status === 'worker_accepted' ||
      b.status === 'scope_confirmed' ||
      b.status === 'booking_confirmed' ||
      b.status === 'work_started'
  );

  const reviews: WorkerReviewItem[] = workerBookings
    .filter((b) => b.feedback && b.feedback.rating > 0)
    .map((b) => ({
      bookingId: b.id,
      rating: b.feedback!.rating,
      comment: b.feedback!.comment,
      date: b.completedAt ?? b.createdAt,
    }));

  const averageRating =
    reviews.length > 0
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
      : worker.rating > 0
        ? worker.rating
        : null;

  const portfolioCount = worker.portfolio?.length ?? 0;

  // Profile completeness out of 7 real fields
  const missingFields: string[] = [];
  if (!worker.name.trim()) missingFields.push('name');
  if (!worker.phone.trim()) missingFields.push('phone');
  if (!worker.location.trim()) missingFields.push('location');
  if (worker.skills.length < 2) missingFields.push('skills');
  if (!worker.introduction.trim() || worker.introduction.trim().length < 15) missingFields.push('introduction');
  if (!worker.profilePhotoUrl) missingFields.push('profilePhoto');
  if (portfolioCount === 0) missingFields.push('portfolio');

  const completenessPercent = Math.round(((7 - missingFields.length) / 7) * 100);
  const matchingOpenJobsCount = openJobs.filter((j) => j.category === worker.profession).length;

  const recommendations: string[] = [];
  if (!worker.profilePhotoUrl) {
    recommendations.push('Upload a clear profile photo so hirers can recognize you.');
  }
  if (portfolioCount === 0) {
    recommendations.push('Add at least one completed work entry to your portfolio.');
  }
  if (worker.skills.length < 3) {
    recommendations.push('Add more specific trade skills to improve job matching.');
  }
  if (!worker.introduction.trim() || worker.introduction.trim().length < 15) {
    recommendations.push('Write a short introduction describing your work experience.');
  }
  if (worker.availability !== 'available') {
    recommendations.push('Set your availability to Available when you are ready for new jobs.');
  }

  return {
    totalBookings: workerBookings.length,
    activeBookings: active.length,
    completedBookings: completed.length,
    pendingAcceptanceBookings: pendingAcceptance.length,
    averageRating,
    reviewCount: reviews.length,
    reviews,
    portfolioCount,
    completenessPercent,
    missingFields,
    matchingOpenJobsCount,
    recommendations,
    untrackedMetricsNote:
      'Profile views, search impressions, and contact clicks are not tracked yet in this browser-only prototype.',
  };
}
