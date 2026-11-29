// ============================================================
// VoiceHire — Pan-India Location Selection Panel
// Supports:
//   1. Use my current location (GPS only on tap, honest fallback)
//   2. Searchable State dropdown (all 36 States & UTs)
//   3. Searchable City dropdown populated from selected state
//   4. Optional Area / Locality input
//   5. Voice location selection in any supported language
//   6. Skip for now / Search across India
//   7. Continue button
// ============================================================

import { useMemo, useState } from 'react';
import { MapPin, Navigation, Mic, Square, Search, Globe, ArrowRight, Check } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import {
  INDIA_STATES_AND_UTS,
  POPULAR_INDIAN_CITIES,
  parseLocationFromSpeech,
} from '../../data/indiaLocations.ts';
import {
  requestBrowserGeolocation,
  type SavedUserLocation,
} from '../../engine/location.ts';
import { getSavedLocation, saveUserLocation } from '../../store/index.ts';
import { useVoice } from '../../hooks/useVoice';
import { useLanguage } from '../../i18n/useLanguage.ts';

interface LocationSelectorPanelProps {
  onContinue: (loc: SavedUserLocation) => void;
  onSkip?: () => void;
  showSkip?: boolean;
  continueLabel?: string;
}

export function LocationSelectorPanel({
  onContinue,
  onSkip,
  showSkip = true,
  continueLabel = 'Continue',
}: LocationSelectorPanelProps) {
  const { language } = useLanguage();
  const initial = useMemo(() => getSavedLocation(), []);

  const [selectedState, setSelectedState] = useState(initial.state ?? '');
  const [selectedCity, setSelectedCity] = useState(initial.city ?? '');
  const [locality, setLocality] = useState(initial.locality ?? '');
  const [stateSearch, setStateSearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [voiceInput, setVoiceInput] = useState('');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'granted' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState('');
  const [detectedCoords, setDetectedCoords] = useState(initial.coords);

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return INDIA_STATES_AND_UTS;
    return INDIA_STATES_AND_UTS.filter(
      (s) =>
        s.state.toLowerCase().includes(q) ||
        (s.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false)
    );
  }, [stateSearch]);

  const availableCities = useMemo(() => {
    if (selectedState) {
      const entry = INDIA_STATES_AND_UTS.find((s) => s.state === selectedState);
      return entry?.cities ?? [];
    }
    return POPULAR_INDIAN_CITIES.map((p) => p.city);
  }, [selectedState]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return availableCities;
    return availableCities.filter((c) => c.toLowerCase().includes(q));
  }, [availableCities, citySearch]);

  const applyVoiceText = (raw: string) => {
    setVoiceInput(raw);
    const parsed = parseLocationFromSpeech(raw);
    if (parsed.isAllIndia) {
      setSelectedState('');
      setSelectedCity('');
      setLocality('');
      setGpsMessage('Selected: All India');
      return;
    }
    if (parsed.state) setSelectedState(parsed.state);
    if (parsed.city) setSelectedCity(parsed.city);
    if (parsed.locality) setLocality(parsed.locality);
  };

  const { isSupported: micSupported, status: micStatus, startListening, stopListening } = useVoice({
    mode: 'tap_to_talk',
    onFinalUtterance: (spoken) => {
      applyVoiceText(spoken);
    },
  });

  async function handleUseCurrentLocation() {
    setGpsStatus('loading');
    setGpsMessage('');
    const res = await requestBrowserGeolocation();
    if (res.status === 'granted') {
      setGpsStatus('granted');
      setDetectedCoords(res.coords);
      if (res.state) setSelectedState(res.state);
      if (res.city) setSelectedCity(res.city);
      setGpsMessage(
        res.city
          ? `Detected near ${res.city}, ${res.state}`
          : `GPS coordinates captured (${res.coords?.lat.toFixed(2)}, ${res.coords?.lng.toFixed(2)}). Please confirm your city below.`
      );
    } else {
      setGpsStatus('error');
      setGpsMessage(res.error ?? 'Could not access location. Please select your state and city.');
    }
  }

  function handleContinue() {
    const hasLoc = Boolean(selectedCity || selectedState || locality.trim());
    const saved: SavedUserLocation = hasLoc
      ? {
          state: selectedState || undefined,
          city: selectedCity || undefined,
          locality: locality.trim() || undefined,
          coords: detectedCoords,
          source: gpsStatus === 'granted' ? 'gps' : voiceInput.trim() ? 'voice' : 'manual',
          scope: selectedCity ? 'local' : selectedState ? 'state' : 'india',
        }
      : {
          source: 'skipped',
          scope: 'india',
        };
    saveUserLocation(saved);
    onContinue(saved);
  }

  function handleSkip() {
    const skipped: SavedUserLocation = { source: 'skipped', scope: 'india' };
    saveUserLocation(skipped);
    if (onSkip) {
      onSkip();
    } else {
      onContinue(skipped);
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Use My Current Location + Popular Cities */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          onClick={handleUseCurrentLocation}
          disabled={gpsStatus === 'loading'}
        >
          <Navigation size={15} className="mr-1.5 text-primary-700" aria-hidden="true" />
          {gpsStatus === 'loading' ? 'Detecting location...' : 'Use my current location'}
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setSelectedState('');
            setSelectedCity('');
            setLocality('');
            setGpsMessage('Browsing jobs across all of India');
          }}
        >
          <Globe size={15} className="mr-1.5 text-primary-700" aria-hidden="true" />
          Search across India
        </Button>
      </div>

      {gpsMessage && (
        <p
          className={`text-xs px-3 py-2 rounded-lg border ${
            gpsStatus === 'error'
              ? 'bg-amber-50 text-amber-900 border-amber-200'
              : 'bg-primary-50 text-primary-900 border-primary-200'
          }`}
        >
          {gpsMessage}
        </p>
      )}

      {/* Quick Popular Cities */}
      <div>
        <p className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2">
          Popular Cities Across India
        </p>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_INDIAN_CITIES.slice(0, 8).map((item) => {
            const active = selectedCity === item.city && selectedState === item.state;
            return (
              <button
                key={item.city}
                type="button"
                onClick={() => {
                  setSelectedState(item.state);
                  setSelectedCity(item.city);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary-700 text-white border-primary-800'
                    : 'bg-surface-50 text-ink-800 border-surface-300 hover:border-primary-500'
                }`}
              >
                {item.city}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2 & 3. Searchable State & City */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-ink-700">
            Select State / UT
          </label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-ink-400" aria-hidden="true" />
            <input
              type="text"
              value={stateSearch}
              onChange={(e) => setStateSearch(e.target.value)}
              placeholder="Search state..."
              aria-label="Search state"
              className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-surface-300 bg-white focus:outline-none focus:border-primary-600"
            />
          </div>
          <select
            aria-label="Select State"
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setSelectedCity('');
            }}
            className="w-full px-3 py-2 text-sm rounded-lg border border-surface-300 bg-white focus:outline-none focus:border-primary-600"
          >
            <option value="">All States (Pan-India)</option>
            {filteredStates.map((s) => (
              <option key={s.state} value={s.state}>
                {s.state}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-ink-700">
            Select City
          </label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-ink-400" aria-hidden="true" />
            <input
              type="text"
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder="Search city..."
              aria-label="Search city"
              className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-surface-300 bg-white focus:outline-none focus:border-primary-600"
            />
          </div>
          <select
            aria-label="Select City"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-surface-300 bg-white focus:outline-none focus:border-primary-600"
          >
            <option value="">All Cities</option>
            {filteredCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Optional Area / Locality */}
      <Input
        label="Area / Locality (Optional)"
        value={locality}
        onChange={(e) => setLocality(e.target.value)}
        placeholder="e.g., Madhapur, Indiranagar, Andheri West..."
      />

      {/* 5. Voice Location Selection */}
      <div className="p-3.5 rounded-xl bg-surface-100 border border-surface-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-700">
            Voice Location (e.g. &quot;I live in Hyderabad&quot; or &quot;My location is Bengaluru&quot;)
          </span>
          {micSupported && (
            <Button
              type="button"
              size="sm"
              variant={micStatus === 'listening' ? 'secondary' : 'outline'}
              onClick={() => (micStatus === 'listening' ? stopListening() : startListening(language))}
            >
              {micStatus === 'listening' ? (
                <>
                  <Square size={12} className="mr-1.5" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Mic size={13} className="mr-1.5" aria-hidden="true" />
                  Speak City
                </>
              )}
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={voiceInput}
            onChange={(e) => setVoiceInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyVoiceText(voiceInput);
              }
            }}
            placeholder='Try typing or speaking: "I live in Hyderabad"'
            aria-label="Voice or text location command"
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-surface-300 bg-white focus:outline-none focus:border-primary-600"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => applyVoiceText(voiceInput)}
          >
            <Check size={14} className="mr-1" aria-hidden="true" />
            Apply
          </Button>
        </div>
      </div>

      {/* Selected Summary */}
      {(selectedCity || selectedState) && (
        <div className="flex items-center gap-2 text-xs font-medium text-primary-800 bg-primary-50 border border-primary-200 px-3 py-2 rounded-lg">
          <MapPin size={14} aria-hidden="true" />
          <span>
            Selected: {[locality.trim(), selectedCity, selectedState].filter(Boolean).join(', ')}
          </span>
        </div>
      )}

      {/* 6 & 7. Skip for now & Continue */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {showSkip ? (
          <Button type="button" variant="ghost" onClick={handleSkip}>
            Skip for now
          </Button>
        ) : (
          <div />
        )}
        <Button type="button" onClick={handleContinue}>
          {continueLabel}
          <ArrowRight size={16} className="ml-1.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
