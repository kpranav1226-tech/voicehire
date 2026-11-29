// ============================================================
// VoiceHire — My Bookings Page
// ============================================================

import { useState } from 'react';
import {
  Calendar, CheckCircle, ChevronDown, ChevronUp,
  Star, AlertCircle, RotateCcw
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { TextArea } from '../components/ui/TextArea';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StarRating } from '../components/ui/StarRating';
import { WorkLocationCard } from '../components/booking/WorkLocationCard';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { ProfessionIcon } from '../components/ui/ProfessionIcon';
import {
  getBookings, getCurrentUser, getJobById, getWorkerById
} from '../store/index.ts';
import {
  BOOKING_STATUS_LABELS, BOOKING_STATUS_ORDER
} from '../types/index.ts';
import { useLanguage } from '../i18n/useLanguage.ts';
import type { Booking, BookingStatus } from '../types/index.ts';
import {
  transitionBooking, getBookingProgress, confirmScope,
  confirmBooking, startWork, completeWork, confirmCompletion,
  BookingError
} from '../engine/booking.ts';

function getNextStepGuidance(status: BookingStatus): string {
  switch (status) {
    case 'posted':
      return 'Customer: select a matched worker';
    case 'worker_selected':
      return 'Worker: accept or decline request';
    case 'worker_accepted':
      return 'Agree on scope, ₹ rate, and date';
    case 'scope_confirmed':
      return 'Customer: confirm final booking';
    case 'booking_confirmed':
      return 'Worker: mark when work begins';
    case 'work_started':
      return 'Worker: mark work as complete';
    case 'work_completed':
      return 'Customer: verify & submit rating';
    case 'completion_confirmed':
      return 'Completed';
  }
}

export function BookingsPage() {
  const { t, speakConfirmation } = useLanguage();
  const initialBookings = getBookings();
  const firstActive = initialBookings.find((b) => b.status !== 'completion_confirmed');

  const [bookings, setBookings] = useState(initialBookings);
  const [expandedId, setExpandedId] = useState<string | null>(firstActive?.id ?? null);
  const [scopeModal, setScopeModal] = useState<string | null>(null);
  const [feedbackModal, setFeedbackModal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function refreshBookings() {
    setBookings(getBookings());
  }

  function handleTransition(action: () => void) {
    try {
      setError(null);
      action();
      refreshBookings();
    } catch (e) {
      if (e instanceof BookingError) {
        setError(e.message);
      } else {
        setError('An unexpected error occurred while updating the booking.');
      }
    }
  }

  const activeBookings = bookings.filter((b) => b.status !== 'completion_confirmed');
  const completedBookings = bookings.filter((b) => b.status === 'completion_confirmed');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
          {t('bookings.title')}
        </h1>
        <p className="text-sm text-ink-500 mt-1">
          {t('bookings.subtitle')}
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-accent-red-light border border-red-200 text-red-800" role="alert">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {bookings.length === 0 ? (
        <EmptyState
          icon={<Calendar size={24} />}
          title="No bookings yet"
          description="Post a job or accept open work to start a booking."
        />
      ) : (
        <>
          {activeBookings.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                {t('bookings.active')} ({activeBookings.length})
              </h2>
              {activeBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  isExpanded={expandedId === booking.id}
                  onToggle={() => setExpandedId(expandedId === booking.id ? null : booking.id)}
                  onAction={(action, isConfirm) => handleTransition(() => {
                    action();
                    if (isConfirm) speakConfirmation('bookings.confirmedTts');
                  })}
                  onScopeConfirm={() => setScopeModal(booking.id)}
                  onFeedback={() => setFeedbackModal(booking.id)}
                />
              ))}
            </section>
          )}

          {completedBookings.length > 0 && (
            <section className="space-y-3 pt-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                {t('bookings.completed')} ({completedBookings.length})
              </h2>
              {completedBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  isExpanded={expandedId === booking.id}
                  onToggle={() => setExpandedId(expandedId === booking.id ? null : booking.id)}
                  onAction={() => {}}
                  onScopeConfirm={() => {}}
                  onFeedback={() => {}}
                />
              ))}
            </section>
          )}
        </>
      )}

      {scopeModal && (
        <ScopeModal
          bookingId={scopeModal}
          onClose={() => { setScopeModal(null); refreshBookings(); }}
        />
      )}

      {feedbackModal && (
        <FeedbackModal
          bookingId={feedbackModal}
          onClose={() => { setFeedbackModal(null); refreshBookings(); }}
        />
      )}
    </div>
  );
}

function BookingCard({
  booking,
  isExpanded,
  onToggle,
  onAction,
  onScopeConfirm,
  onFeedback,
}: {
  booking: Booking;
  isExpanded: boolean;
  onToggle: () => void;
  onAction: (action: () => void, isConfirm?: boolean) => void;
  onScopeConfirm: () => void;
  onFeedback: () => void;
}) {
  const { t } = useLanguage();
  const job = getJobById(booking.jobId);
  const worker = getWorkerById(booking.workerId);
  const progress = getBookingProgress(booking.status);

  const statusVariant = (): 'success' | 'warning' | 'info' | 'default' => {
    if (booking.status === 'completion_confirmed') return 'success';
    if (booking.status === 'work_started' || booking.status === 'work_completed') return 'info';
    if (booking.status === 'booking_confirmed') return 'success';
    return 'warning';
  };

  return (
    <Card padding="none">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="w-full text-left p-4 sm:p-5 hover:bg-surface-50 transition-colors rounded-xl cursor-pointer"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {job && (
              <div className="w-10 h-10 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0 mt-0.5">
                <ProfessionIcon profession={job.category} size={18} />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h3 className="font-semibold text-ink-900 truncate">
                  {job?.title || 'Job Booking'}
                </h3>
                <Badge variant={statusVariant()}>
                  {BOOKING_STATUS_LABELS[booking.status]}
                </Badge>
                {booking.isDemo && <Badge>Demo</Badge>}
              </div>
              <p className="text-xs text-ink-500 tabular-nums">
                Worker: <span className="font-medium text-ink-700">{worker?.name || 'Unassigned'}</span>
                {' · '}
                {booking.confirmedDate
                  ? new Date(booking.confirmedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'Date pending'}
                {' · '}
                {getNextStepGuidance(booking.status)}
              </p>
            </div>
          </div>
          <span className="text-ink-500 shrink-0 mt-1">
            {isExpanded ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
          </span>
        </div>

        <div className="mt-3.5">
          <ProgressBar value={progress} label="Lifecycle Progress" />
        </div>
      </button>

      {isExpanded && (
        <div className="px-4 sm:px-5 pb-5 border-t border-surface-200 pt-4 space-y-5">
          {/* Stepper Timeline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            {BOOKING_STATUS_ORDER.map((s, i) => {
              const currentIdx = BOOKING_STATUS_ORDER.indexOf(booking.status);
              const isDone = i <= currentIdx;
              const isCurrent = i === currentIdx;

              return (
                <div
                  key={s}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs
                    ${isCurrent
                      ? 'border-primary-600 bg-primary-50 text-primary-800 font-semibold'
                      : isDone
                        ? 'border-surface-300 bg-surface-50 text-ink-900'
                        : 'border-surface-200 bg-white text-ink-500'
                    }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 tabular-nums text-[11px] font-semibold
                      ${isDone ? 'bg-primary-700 text-white' : 'bg-surface-200 text-ink-500'}`}
                  >
                    {isDone ? <CheckCircle size={12} aria-hidden="true" /> : i + 1}
                  </span>
                  <span className="leading-tight">{BOOKING_STATUS_LABELS[s]}</span>
                </div>
              );
            })}
          </div>

          {/* Scope & Agreed Price */}
          {booking.agreedPrice !== undefined && (
            <div className="p-3.5 rounded-lg bg-surface-100 border border-surface-200 space-y-1.5 text-sm">
              <p className="text-ink-900 tabular-nums">
                <span className="font-semibold">Agreed Price:</span> ₹{booking.agreedPrice.toLocaleString('en-IN')}
              </p>
              {booking.agreedScope && (
                <p className="text-ink-700">
                  <span className="font-semibold text-ink-900">Scope:</span> {booking.agreedScope}
                </p>
              )}
              {booking.confirmedDate && (
                <p className="text-ink-700 tabular-nums">
                  <span className="font-semibold text-ink-900">Confirmed Date:</span>{' '}
                  {new Date(booking.confirmedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              )}
            </div>
          )}

          {/* Feedback */}
          {booking.feedback && (
            <div className="p-3.5 rounded-lg bg-primary-50 border border-primary-200 space-y-1.5">
              <div className="flex items-center gap-2">
                <StarRating rating={booking.feedback.rating} size={15} />
                <span className="text-xs font-semibold text-primary-800 tabular-nums">
                  {booking.feedback.rating} / 5 Rating
                </span>
              </div>
              {booking.feedback.comment && (
                <p className="text-sm text-ink-700">{booking.feedback.comment}</p>
              )}
            </div>
          )}

          {/* Secure Workplace Location Sharing */}
          <WorkLocationCard
            booking={booking}
            viewerRole={getCurrentUser()?.role ?? 'customer'}
            viewerId={getCurrentUser()?.id ?? booking.customerId}
            onUpdated={() => onAction(() => {})}
          />

          {/* State Transition Controls */}
          {booking.status !== 'completion_confirmed' && (
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              {booking.status === 'worker_selected' && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => onAction(() => transitionBooking(booking.id, 'posted'))}
                    fullWidth
                  >
                    <RotateCcw size={15} className="mr-1.5" aria-hidden="true" />
                    {t('bookings.declineBtn')}
                  </Button>
                  <Button
                    onClick={() => onAction(() => transitionBooking(booking.id, 'worker_accepted'))}
                    fullWidth
                  >
                    {t('bookings.acceptBtn')}
                  </Button>
                </>
              )}
              {booking.status === 'worker_accepted' && (
                <Button onClick={onScopeConfirm} fullWidth>
                  {t('bookings.agreeScopeBtn')}
                </Button>
              )}
              {booking.status === 'scope_confirmed' && (
                <Button onClick={() => onAction(() => confirmBooking(booking.id), true)} fullWidth>
                  <CheckCircle size={16} className="mr-2" aria-hidden="true" />
                  {t('bookings.confirmBtn')}
                </Button>
              )}
              {booking.status === 'booking_confirmed' && (
                <Button onClick={() => onAction(() => startWork(booking.id))} fullWidth>
                  {t('bookings.startWorkBtn')}
                </Button>
              )}
              {booking.status === 'work_started' && (
                <Button onClick={() => onAction(() => completeWork(booking.id))} fullWidth>
                  {t('bookings.completeWorkBtn')}
                </Button>
              )}
              {booking.status === 'work_completed' && (
                <Button onClick={onFeedback} fullWidth>
                  <Star size={16} className="mr-2" aria-hidden="true" />
                  {t('bookings.rateBtn')}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function ScopeModal({ bookingId, onClose }: { bookingId: string; onClose: () => void }) {
  const [price, setPrice] = useState('');
  const [scope, setScope] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      confirmScope(bookingId, Number(price), scope, date);
      onClose();
    } catch (err) {
      setError(err instanceof BookingError ? err.message : 'Error confirming scope');
    }
  }

  return (
    <Modal isOpen title="Confirm Scope, Price & Date" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <p className="text-sm text-accent-red" role="alert">{error}</p>}
        <Input
          label="Agreed Price (₹)"
          type="number"
          placeholder="e.g., 5000"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <TextArea
          label="Agreed Scope of Work"
          placeholder="List exact tasks, materials included, and finish expectations..."
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        />
        <Input
          label="Confirmed Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <Button type="submit" fullWidth>
          <CheckCircle size={16} className="mr-2" aria-hidden="true" />
          Save Scope &amp; Price
        </Button>
      </form>
    </Modal>
  );
}

function FeedbackModal({ bookingId, onClose }: { bookingId: string; onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (rating === 0) {
        setError('Please select a star rating before confirming');
        return;
      }
      confirmCompletion(bookingId, { rating, comment });
      onClose();
    } catch (err) {
      setError(err instanceof BookingError ? err.message : 'Error submitting feedback');
    }
  }

  return (
    <Modal isOpen title="Confirm Completion & Rate" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <p className="text-sm text-accent-red" role="alert">{error}</p>}
        <div className="text-center py-3 bg-surface-100 rounded-lg border border-surface-200">
          <p className="text-xs font-medium text-ink-700 mb-2">How was the completed work?</p>
          <StarRating rating={rating} size={28} interactive onChange={setRating} />
          <p className="text-xs text-ink-500 mt-1.5 tabular-nums">
            {rating === 0 ? 'Tap stars to rate' : `${rating} out of 5 stars`}
          </p>
        </div>
        <TextArea
          label="Feedback Comments (optional)"
          placeholder="Punctuality, cleanliness, workmanship..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <Button type="submit" fullWidth>
          <CheckCircle size={16} className="mr-2" aria-hidden="true" />
          Confirm Completion
        </Button>
      </form>
    </Modal>
  );
}
