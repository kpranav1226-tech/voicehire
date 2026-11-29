// ============================================================
// VoiceHire — Clickable Location Indicator & Quick Switcher Modal
// Displays "📍 City, State" or "📍 All India" and opens the
// Pan-India LocationSelectorPanel when tapped.
// ============================================================

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { LocationSelectorPanel } from './LocationSelectorPanel';
import { formatSavedLocationLabel, type SavedUserLocation } from '../../engine/location.ts';
import { getSavedLocation } from '../../store/index.ts';

interface LocationIndicatorProps {
  compact?: boolean;
  className?: string;
}

export function LocationIndicator({ compact = false, className = '' }: LocationIndicatorProps) {
  const [savedLoc, setSavedLoc] = useState<SavedUserLocation>(() => getSavedLocation());
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const onLocUpdate = () => setSavedLoc(getSavedLocation());
    window.addEventListener('voicehire:location-updated', onLocUpdate);
    return () => window.removeEventListener('voicehire:location-updated', onLocUpdate);
  }, []);

  const label = formatSavedLocationLabel(savedLoc);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-surface-300 bg-white hover:border-primary-500 transition-colors cursor-pointer ${
          compact ? 'px-2.5 py-1 text-[11px] font-medium text-ink-700' : 'px-3 py-1.5 text-xs font-semibold text-ink-800'
        } ${className}`}
        title="Change location"
      >
        <MapPin size={compact ? 12 : 14} className="text-primary-700 shrink-0" aria-hidden="true" />
        <span className="truncate max-w-[180px]">{label}</span>
      </button>

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Choose Your Location across India" size="lg">
        <LocationSelectorPanel
          showSkip={false}
          continueLabel="Save Location"
          onContinue={(loc) => {
            setSavedLoc(loc);
            setIsOpen(false);
          }}
        />
      </Modal>
    </>
  );
}
