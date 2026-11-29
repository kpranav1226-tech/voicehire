// ============================================================
// VoiceHire — Secure Workplace Location Sharing & Map Card
// Only visible to the booking's customer and selected/hired
// worker. Uses OpenStreetMap embed when real coords exist,
// and an honest address card + Maps link otherwise.
// ============================================================

import { useState } from 'react';
import { MapPin, ExternalLink, Navigation, Lock, Check } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import type { Booking, WorkLocation } from '../../types/index.ts';
import { getCoordinatesForLocality, requestBrowserGeolocation } from '../../engine/location.ts';
import { saveBooking } from '../../store/index.ts';

interface WorkLocationCardProps {
  booking: Booking;
  viewerRole: 'worker' | 'customer';
  viewerId: string;
  onUpdated?: (updated: Booking) => void;
}

export function WorkLocationCard({
  booking,
  viewerRole,
  viewerId,
  onUpdated,
}: WorkLocationCardProps) {
  const isAuthorized =
    (viewerRole === 'customer' && (booking.customerId === viewerId || booking.isDemo)) ||
    (viewerRole === 'worker' && (booking.workerId === viewerId || booking.isDemo));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [address, setAddress] = useState(booking.workLocation?.address ?? '');
  const [city, setCity] = useState(booking.workLocation?.city ?? '');
  const [state, setState] = useState(booking.workLocation?.state ?? '');
  const [landmark, setLandmark] = useState(booking.workLocation?.landmark ?? '');
  const [postalCode, setPostalCode] = useState(booking.workLocation?.postalCode ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | undefined>(
    booking.workLocation?.lat !== undefined && booking.workLocation?.lng !== undefined
      ? { lat: booking.workLocation.lat, lng: booking.workLocation.lng }
      : undefined
  );
  const [error, setError] = useState('');

  if (!isAuthorized) {
    return (
      <div className="p-3 rounded-lg bg-surface-100 border border-surface-200 text-xs text-ink-500 flex items-center gap-2">
        <Lock size={13} aria-hidden="true" />
        <span>Exact workplace address is private to the hirer and confirmed worker.</span>
      </div>
    );
  }

  const loc = booking.workLocation;
  const hasCoords = loc?.lat !== undefined && loc?.lng !== undefined;
  const mapsQuery = hasCoords
    ? `${loc.lat},${loc.lng}`
    : loc
      ? encodeURIComponent([loc.address, loc.landmark, loc.city, loc.state, loc.postalCode].filter(Boolean).join(', '))
      : '';

  async function handleDetectGpsPin() {
    setError('');
    const geo = await requestBrowserGeolocation();
    if (geo.status === 'granted' && geo.coords) {
      setCoords(geo.coords);
      if (geo.city && !city) setCity(geo.city);
      if (geo.state && !state) setState(geo.state);
    } else {
      setError(geo.error ?? 'Could not capture GPS pin. Enter the address and city manually.');
    }
  }

  function handleSaveLocation(e: React.FormEvent) {
    e.preventDefault();
    if (!address.trim() || !city.trim()) {
      setError('Please enter both street/house address and city.');
      return;
    }
    const resolvedCoords = coords ?? getCoordinatesForLocality(city) ?? undefined;
    const nextLoc: WorkLocation = {
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      landmark: landmark.trim() || undefined,
      postalCode: postalCode.trim() || undefined,
      ...(resolvedCoords ? { lat: resolvedCoords.lat, lng: resolvedCoords.lng } : {}),
      sharedAt: loc?.sharedAt ?? new Date().toISOString(),
      updatedAt: loc ? new Date().toISOString() : undefined,
      sharedByCustomerId: viewerId,
    };
    const updatedBooking: Booking = { ...booking, workLocation: nextLoc };
    saveBooking(updatedBooking);
    onUpdated?.(updatedBooking);
    setIsModalOpen(false);
  }

  return (
    <Card padding="sm" className="bg-surface-50 border-surface-300 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
          <MapPin size={14} className="text-primary-700" aria-hidden="true" />
          <span>Workplace Location</span>
          {loc ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full">
              <Check size={11} aria-hidden="true" />
              {loc.updatedAt ? 'Updated' : 'Shared'}
            </span>
          ) : (
            <span className="text-[11px] font-normal text-ink-500">Not yet shared</span>
          )}
        </div>

        {viewerRole === 'customer' && (
          <Button type="button" size="sm" variant="outline" onClick={() => setIsModalOpen(true)}>
            {loc ? 'Update Location' : 'Share Work Location'}
          </Button>
        )}
      </div>

      {loc ? (
        <div className="space-y-2">
          <p className="text-xs text-ink-800">
            {[loc.address, loc.landmark ? `Near ${loc.landmark}` : '', loc.city, loc.state, loc.postalCode]
              .filter(Boolean)
              .join(', ')}
          </p>

          {hasCoords && (
            <div className="rounded-lg overflow-hidden border border-surface-300 bg-white">
              <iframe
                title={`Workplace map for ${booking.id}`}
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${loc.lng! - 0.01},${loc.lat! - 0.01},${loc.lng! + 0.01},${loc.lat! + 0.01}&layer=mapnik&marker=${loc.lat},${loc.lng}`}
                className="w-full h-40 border-0"
                loading="lazy"
              />
            </div>
          )}

          {mapsQuery && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 hover:underline"
            >
              <ExternalLink size={12} aria-hidden="true" />
              Open in Google Maps
            </a>
          )}
        </div>
      ) : (
        <p className="text-xs text-ink-500">
          {viewerRole === 'customer'
            ? 'Share the exact address and landmark with the confirmed worker.'
            : 'The hirer has not shared the exact workplace address yet.'}
        </p>
      )}

      {viewerRole === 'customer' && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="Share Exact Workplace Location"
          size="md"
        >
          <form onSubmit={handleSaveLocation} className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-ink-500">Only visible to the confirmed worker.</p>
              <Button type="button" size="sm" variant="outline" onClick={handleDetectGpsPin}>
                <Navigation size={13} className="mr-1.5" aria-hidden="true" />
                Use GPS Pin
              </Button>
            </div>

            <Input
              label="Exact Address / House / Plot"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g., Flat 302, Sri Sai Residency, Road No. 4"
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Hyderabad"
                required
              />
              <Input
                label="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g., Telangana"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Landmark (Optional)"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g., Near Jubilee Hills Checkpost"
              />
              <Input
                label="Postal Code (Optional)"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="e.g., 500033"
              />
            </div>
            {coords && (
              <p className="text-xs text-primary-700 font-medium">
                Map Pin: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </p>
            )}
            {error && <p className="text-xs text-accent-red font-medium">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Share Location with Worker</Button>
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}
