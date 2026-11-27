// ============================================================
// VoiceHire — Booking State Engine
// ============================================================

import type { Booking, BookingStatus } from '../types/index.ts';
import { VALID_TRANSITIONS } from '../types/index.ts';
import { saveBooking, getBookingById, saveJob, getJobById, generateId } from '../store/index.ts';

export class BookingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BookingError';
  }
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionBooking(
  bookingId: string,
  newStatus: BookingStatus,
  updates?: Partial<Booking>
): Booking {
  const booking = getBookingById(bookingId);
  if (!booking) {
    throw new BookingError(`Booking ${bookingId} not found`);
  }

  if (!canTransition(booking.status, newStatus)) {
    throw new BookingError(
      `Cannot transition from "${booking.status}" to "${newStatus}"`
    );
  }

  const updated: Booking = {
    ...booking,
    ...updates,
    status: newStatus,
  };

  // Auto-set timestamps
  if (newStatus === 'work_started' && !updated.startedAt) {
    updated.startedAt = new Date().toISOString();
  }
  if (newStatus === 'work_completed' && !updated.completedAt) {
    updated.completedAt = new Date().toISOString();
  }

  saveBooking(updated);

  // Update job status when booking is confirmed
  if (newStatus === 'booking_confirmed') {
    const job = getJobById(booking.jobId);
    if (job) {
      saveJob({ ...job, status: 'assigned' });
    }
  }

  // Update job status when work is confirmed complete
  if (newStatus === 'completion_confirmed') {
    const job = getJobById(booking.jobId);
    if (job) {
      saveJob({ ...job, status: 'completed' });
    }
  }

  return updated;
}

export function createBooking(
  jobId: string,
  workerId: string,
  customerId: string
): Booking {
  const booking: Booking = {
    id: generateId('b'),
    jobId,
    workerId,
    customerId,
    status: 'posted',
    createdAt: new Date().toISOString(),
    isDemo: false,
  };

  saveBooking(booking);
  return booking;
}

export function selectWorkerForBooking(bookingId: string, workerId: string): Booking {
  return transitionBooking(bookingId, 'worker_selected', { workerId });
}

export function acceptBooking(bookingId: string): Booking {
  return transitionBooking(bookingId, 'worker_accepted');
}

export function confirmScope(
  bookingId: string,
  agreedPrice: number,
  agreedScope: string,
  confirmedDate: string
): Booking {
  if (agreedPrice <= 0) {
    throw new BookingError('Agreed price must be positive');
  }
  if (!agreedScope.trim()) {
    throw new BookingError('Agreed scope is required');
  }
  if (!confirmedDate) {
    throw new BookingError('Confirmed date is required');
  }

  return transitionBooking(bookingId, 'scope_confirmed', {
    agreedPrice,
    agreedScope,
    confirmedDate,
  });
}

export function confirmBooking(bookingId: string): Booking {
  return transitionBooking(bookingId, 'booking_confirmed');
}

export function startWork(bookingId: string): Booking {
  return transitionBooking(bookingId, 'work_started');
}

export function completeWork(bookingId: string): Booking {
  return transitionBooking(bookingId, 'work_completed');
}

export function confirmCompletion(
  bookingId: string,
  feedback?: { rating: number; comment: string }
): Booking {
  if (feedback) {
    if (feedback.rating < 1 || feedback.rating > 5) {
      throw new BookingError('Rating must be between 1 and 5');
    }
  }
  return transitionBooking(bookingId, 'completion_confirmed', { feedback });
}

export function getBookingProgress(status: BookingStatus): number {
  const statusOrder: BookingStatus[] = [
    'posted',
    'worker_selected',
    'worker_accepted',
    'scope_confirmed',
    'booking_confirmed',
    'work_started',
    'work_completed',
    'completion_confirmed',
  ];
  const idx = statusOrder.indexOf(status);
  return Math.round(((idx + 1) / statusOrder.length) * 100);
}
