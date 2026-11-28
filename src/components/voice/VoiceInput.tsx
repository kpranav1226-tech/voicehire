// ============================================================
// VoiceHire — Reusable Multilingual Voice-First Input Component
// Syncs with active app language, supports 12 Indian languages +
// English, voice permission errors, retry, editing, & fallback.
// ============================================================

import { useState } from 'react';
import {
  Mic,
  Square,
  RotateCcw,
  Check,
  AlertCircle,
  Keyboard,
  Info,
  RefreshCw,
} from 'lucide-react';
import { useVoice, SPEECH_LANG_CODES } from '../../hooks/useVoice';
import { useLanguage } from '../../i18n/useLanguage.ts';
import { SUPPORTED_LANGUAGES } from '../../i18n/languages.ts';
import type { Language } from '../../types/index.ts';
import { Button } from '../ui/Button';
import { TextArea } from '../ui/TextArea';

interface VoiceInputProps {
  onComplete: (text: string) => void;
  placeholder?: string;
  label?: string;
  confirmLabel?: string;
  language?: Language;
  initialValue?: string;
  examples?: string[];
}

export function VoiceInput({
  onComplete,
  placeholder = 'Tap the microphone and speak naturally...',
  label = 'Speak Your Request',
  confirmLabel = 'Use Transcript',
  language: propLanguage,
  initialValue = '',
  examples = [],
}: VoiceInputProps) {
  const { language: appLanguage, t } = useLanguage();
  const {
    isSupported,
    status,
    transcript,
    interimTranscript,
    error,
    permissionDenied,
    speechServiceUnavailable,
    startListening,
    stopListening,
    resetTranscript,
    setTranscript,
  } = useVoice();

  const [customLang, setCustomLang] = useState<{ base: Language; chosen: Language } | null>(null);
  const [useTyping, setUseTyping] = useState(!isSupported);
  const [typedText, setTypedText] = useState(initialValue);
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);

  const selectedLang = propLanguage ?? (customLang?.base === appLanguage ? customLang.chosen : appLanguage);

  const switchToTyping = () => {
    const merged = transcript || typedText || initialValue;
    setTypedText(merged);
    if (status === 'listening' || status === 'processing') {
      stopListening();
    }
    setUseTyping(true);
  };

  const switchToVoice = () => {
    if (typedText.trim()) {
      setTranscript(typedText.trim());
    }
    setUseTyping(false);
  };

  if (useTyping || !isSupported) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-ink-900">{label}</label>
          {isSupported && (
            <button
              type="button"
              onClick={switchToVoice}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-primary-700 bg-primary-50 border border-primary-200 hover:bg-primary-100 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Mic size={14} aria-hidden="true" />
              {t('voice.switchToMic')}
            </button>
          )}
        </div>

        {!isSupported && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-accent-amber-light border border-amber-200 text-xs text-amber-900">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{t('voice.unsupported')}</p>
          </div>
        )}

        <TextArea
          value={typedText}
          onChange={(e) => setTypedText(e.target.value)}
          placeholder={placeholder}
          rows={4}
        />

        {examples.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Sample phrases (tap to fill)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {examples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setTypedText(ex)}
                  className="text-left text-xs px-2.5 py-1.5 rounded-md bg-surface-100 border border-surface-300 text-ink-700 hover:border-primary-600 hover:text-primary-800 cursor-pointer"
                >
                  &ldquo;{ex}&rdquo;
                </button>
              ))}
            </div>
          </div>
        )}

        <Button
          onClick={() => onComplete(typedText.trim())}
          disabled={!typedText.trim()}
          size="md"
          fullWidth
        >
          <Check size={16} className="mr-2" aria-hidden="true" />
          {confirmLabel}
        </Button>
      </div>
    );
  }

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const activeTranscript = transcript || (initialValue && status === 'idle' && !isEditingTranscript ? initialValue : '');
  const hasTranscript = isEditingTranscript || Boolean(activeTranscript.trim() || interimTranscript.trim());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink-900">{label}</span>
        <div className="flex items-center gap-2">
          <select
            aria-label="Speech recognition language"
            value={selectedLang}
            onChange={(e) => setCustomLang({ base: appLanguage, chosen: e.target.value as Language })}
            disabled={isListening || isProcessing}
            className="min-h-[38px] text-xs font-medium px-2.5 py-1.5 rounded-lg border border-surface-300 bg-white text-ink-800 cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((meta) => (
              <option key={meta.id} value={meta.id}>
                {meta.nativeName} ({meta.englishName})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={switchToTyping}
            className="min-h-[38px] px-3 text-xs font-medium text-ink-700 hover:bg-surface-100 rounded-lg border border-surface-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Keyboard size={14} aria-hidden="true" />
            {t('voice.typeFallback')}
          </button>
        </div>
      </div>

      {/* Prominent Voice Capture Zone */}
      <div
        className={`rounded-xl border p-6 sm:p-7 flex flex-col items-center text-center transition-colors
          ${isListening
            ? 'bg-accent-red-light/55 border-red-200'
            : 'bg-surface-100 border-surface-300'
          }`}
      >
        <button
          type="button"
          onClick={() => {
            if (isListening) {
              stopListening();
            } else {
              startListening(selectedLang);
            }
          }}
          aria-label={isListening ? t('voice.stopListening') : t('voice.tapToSpeak')}
          className={`w-20 h-20 rounded-full flex items-center justify-center transition-colors cursor-pointer
            ${isListening
              ? 'bg-accent-red text-white hover:bg-red-800'
              : 'bg-primary-700 text-white hover:bg-primary-800'
            }`}
        >
          {isListening ? (
            <Square size={26} fill="currentColor" aria-hidden="true" />
          ) : (
            <Mic size={32} aria-hidden="true" />
          )}
        </button>

        {isListening && (
          <div className="flex items-center justify-center gap-1.5 h-6 mt-3.5" aria-hidden="true">
            <span className="w-1 h-4 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '0ms' }} />
            <span className="w-1 h-6 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '150ms' }} />
            <span className="w-1 h-3.5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '300ms' }} />
            <span className="w-1 h-6 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '120ms' }} />
            <span className="w-1 h-4 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '240ms' }} />
          </div>
        )}

        <p className="mt-3.5 text-base font-semibold text-ink-900">
          {isListening
            ? t('voice.listening')
            : isProcessing
              ? 'Requesting microphone access...'
              : status === 'error'
                ? t('voice.retry')
                : t('voice.tapToSpeak')}
        </p>

        <p className="mt-1 text-xs text-ink-500 max-w-md">
          Web Speech Locale: {SPEECH_LANG_CODES[selectedLang]}. Support varies by browser, OS, and regional accent.
        </p>

        {isListening && (
          <Button
            variant="danger"
            size="sm"
            onClick={stopListening}
            className="mt-3"
          >
            <Square size={13} fill="currentColor" className="mr-1.5" aria-hidden="true" />
            {t('voice.stopListening')}
          </Button>
        )}
      </div>

      {/* Permission / Recognition Errors */}
      {error && (
        <div
          className={`p-3.5 rounded-lg border text-sm space-y-2.5 ${
            speechServiceUnavailable
              ? 'bg-accent-amber-light border-amber-200 text-amber-900'
              : 'bg-accent-red-light border-red-200 text-red-800'
          }`}
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
          <div className="flex flex-wrap gap-2 pl-6">
            {!permissionDenied && !speechServiceUnavailable && (
              <Button size="sm" variant="outline" onClick={() => startListening(selectedLang)}>
                <RefreshCw size={13} className="mr-1.5" aria-hidden="true" />
                {t('voice.retry')}
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={switchToTyping}>
              <Keyboard size={13} className="mr-1.5" aria-hidden="true" />
              {t('voice.typeFallback')}
            </Button>
          </div>
        </div>
      )}

      {/* Live Interim + Editable Transcript */}
      {hasTranscript && (
        <div className="space-y-3 pt-1">
          {interimTranscript && (
            <div className="p-3.5 rounded-lg bg-white border border-surface-300 text-sm text-ink-700">
              <span className="text-[11px] uppercase tracking-wider text-ink-500 font-semibold block mb-1">
                Live Speech Preview
              </span>
              {activeTranscript}{' '}
              <span className="text-ink-500 italic">{interimTranscript}</span>
            </div>
          )}

          <TextArea
            label="Transcript (edit if needed before continuing)"
            value={isEditingTranscript ? transcript : (transcript || initialValue)}
            onChange={(e) => {
              setIsEditingTranscript(true);
              setTranscript(e.target.value);
            }}
            rows={3}
          />

          <div className="flex flex-col-reverse sm:flex-row gap-2.5">
            <Button
              variant="outline"
              onClick={() => {
                setIsEditingTranscript(false);
                resetTranscript();
              }}
              size="md"
              className="sm:w-auto"
            >
              <RotateCcw size={15} className="mr-1.5" aria-hidden="true" />
              {t('voice.retry')}
            </Button>
            <Button
              onClick={() => onComplete((isEditingTranscript ? transcript : (transcript || initialValue)).trim())}
              disabled={!(isEditingTranscript ? transcript : (transcript || initialValue)).trim()}
              size="md"
              fullWidth
            >
              <Check size={16} className="mr-2" aria-hidden="true" />
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}

      {/* Helpful Example Phrases */}
      {!hasTranscript && examples.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
            Example phrases (speak or tap to fill)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setTranscript(ex)}
                className="text-left text-xs px-3 py-1.5 rounded-lg bg-white border border-surface-300 text-ink-700 hover:border-primary-600 hover:text-primary-800 cursor-pointer transition-colors"
              >
                &ldquo;{ex}&rdquo;
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
