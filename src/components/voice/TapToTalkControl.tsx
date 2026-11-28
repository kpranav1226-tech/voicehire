// ============================================================
// VoiceHire — Reusable ChatGPT-Style Tap-to-Talk Control
// Single large microphone button with fast single-utterance STT,
// live interim transcript, speaking state, and typed fallback.
// ============================================================

import { useState } from 'react';
import {
  Mic,
  Square,
  Volume2,
  AlertCircle,
  Keyboard,
  RotateCcw,
  Check,
  X,
  Loader2,
  Send,
} from 'lucide-react';
import { useVoice, SPEECH_LANG_CODES } from '../../hooks/useVoice';
import { useLanguage } from '../../i18n/useLanguage.ts';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface TapToTalkControlProps {
  /** Short question or status currently shown/asked by the assistant */
  prompt: string;
  /** Brief acknowledgement or feedback from last turn */
  feedback?: string | null;
  isSpeaking?: boolean;
  confirmationRequired?: boolean;
  onConfirm?: () => void;
  onCancelConfirmation?: () => void;
  onRepeat?: () => void;
  onStopSpeaking?: () => void;
  onUtterance: (text: string) => void;
  placeholder?: string;
  examples?: string[];
  compact?: boolean;
}

export function TapToTalkControl({
  prompt,
  feedback,
  isSpeaking = false,
  confirmationRequired = false,
  onConfirm,
  onCancelConfirmation,
  onRepeat,
  onStopSpeaking,
  onUtterance,
  placeholder = 'Or type your answer...',
  examples = [],
  compact = false,
}: TapToTalkControlProps) {
  const { language, t } = useLanguage();
  const [typedText, setTypedText] = useState('');
  const [showTyping, setShowTyping] = useState(false);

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
  } = useVoice({
    mode: 'tap_to_talk',
    onFinalUtterance: (finalText) => {
      onUtterance(finalText);
    },
  });

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const liveSpeech = `${transcript}${interimTranscript ? ` ${interimTranscript}` : ''}`.trim();

  function handleMicTap() {
    if (isSpeaking) {
      onStopSpeaking?.();
    }
    if (isListening) {
      stopListening();
    } else {
      resetTranscript();
      startListening(language);
    }
  }

  function handleTypedSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = typedText.trim();
    if (!cleaned) return;
    setTypedText('');
    onUtterance(cleaned);
  }

  const stateLabel = isListening
    ? t('voice.listening')
    : isProcessing
      ? 'Starting mic...'
      : isSpeaking
        ? 'Speaking...'
        : confirmationRequired
          ? 'Please confirm'
          : t('voice.tapToSpeak');

  return (
    <div className={`rounded-xl border border-surface-300 bg-surface-100 ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-4`}>
      {/* Assistant Question & Playback Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 flex-1 min-w-0">
          <p className="text-sm sm:text-base font-semibold text-ink-900 leading-snug">
            {prompt}
          </p>
          {feedback && (
            <p className="text-xs text-primary-800 font-medium">
              {feedback}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSpeaking && onStopSpeaking && (
            <Button type="button" size="sm" variant="danger" onClick={onStopSpeaking}>
              <Square size={12} fill="currentColor" className="mr-1" aria-hidden="true" />
              Stop
            </Button>
          )}
          {!isSpeaking && onRepeat && (
            <Button type="button" size="sm" variant="outline" onClick={onRepeat} aria-label="Repeat question">
              <Volume2 size={13} className="mr-1" aria-hidden="true" />
              Repeat
            </Button>
          )}
          {isSupported && (
            <button
              type="button"
              onClick={() => setShowTyping((v) => !v)}
              aria-label={t('voice.typeFallback')}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-surface-300 bg-white text-xs font-medium text-ink-700 hover:bg-surface-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <Keyboard size={13} aria-hidden="true" />
              <span className="hidden sm:inline">{t('voice.typeFallback')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Central One-Tap Microphone Button */}
      {isSupported && !speechServiceUnavailable && (
        <div className="flex flex-col items-center text-center py-1">
          <button
            type="button"
            onClick={handleMicTap}
            aria-label={stateLabel}
            className={`${compact ? 'w-16 h-16' : 'w-20 h-20'} rounded-full flex items-center justify-center transition-colors cursor-pointer
              ${isListening
                ? 'bg-accent-red text-white hover:bg-red-800'
                : isSpeaking
                  ? 'bg-primary-600 text-white hover:bg-primary-700'
                  : 'bg-primary-700 text-white hover:bg-primary-800'
              }`}
          >
            {isListening ? (
              <Square size={24} fill="currentColor" aria-hidden="true" />
            ) : isProcessing ? (
              <Loader2 size={28} className="animate-spin" aria-hidden="true" />
            ) : isSpeaking ? (
              <Volume2 size={28} aria-hidden="true" />
            ) : (
              <Mic size={compact ? 26 : 30} aria-hidden="true" />
            )}
          </button>

          {isListening && (
            <div className="flex items-center justify-center gap-1.5 h-5 mt-2.5" aria-hidden="true">
              <span className="w-1 h-4 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '0ms' }} />
              <span className="w-1 h-5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '120ms' }} />
              <span className="w-1 h-3.5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '240ms' }} />
              <span className="w-1 h-5 bg-accent-red rounded-full animate-voice-bar" style={{ animationDelay: '180ms' }} />
            </div>
          )}

          <p className="mt-2.5 text-xs font-semibold text-ink-800">
            {stateLabel}
            <span className="font-normal text-ink-500 ml-1.5">({SPEECH_LANG_CODES[language]})</span>
          </p>

          {liveSpeech && (
            <p className="mt-2 text-xs text-ink-800 bg-white px-3 py-1.5 rounded-lg border border-surface-300 max-w-md">
              &ldquo;{liveSpeech}&rdquo;
            </p>
          )}
        </div>
      )}

      {/* Confirmation Required Action Bar */}
      {confirmationRequired && onConfirm && (
        <div className="p-3.5 rounded-lg bg-accent-amber-light border border-amber-200 flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs font-semibold text-amber-900">
            Confirm before submitting?
          </span>
          <div className="flex items-center gap-2">
            {onCancelConfirmation && (
              <Button type="button" size="sm" variant="outline" onClick={onCancelConfirmation}>
                <X size={13} className="mr-1" aria-hidden="true" />
                {t('common.cancel')}
              </Button>
            )}
            <Button type="button" size="sm" onClick={onConfirm}>
              <Check size={13} className="mr-1" aria-hidden="true" />
              {t('common.confirm')}
            </Button>
          </div>
        </div>
      )}

      {/* Error / Unsupported Feedback */}
      {(!isSupported || error) && (
        <div
          className={`p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
            !isSupported || speechServiceUnavailable
              ? 'bg-accent-amber-light border-amber-200 text-amber-900'
              : 'bg-accent-red-light border-red-200 text-red-800'
          }`}
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error || t('voice.unsupported')}</span>
          </div>
          {isSupported && !permissionDenied && !speechServiceUnavailable && (
            <Button type="button" size="sm" variant="outline" onClick={handleMicTap}>
              <RotateCcw size={12} className="mr-1" aria-hidden="true" />
              {t('voice.retry')}
            </Button>
          )}
        </div>
      )}

      {/* Typed Fallback (Always visible when unsupported/unavailable/toggled) */}
      {(!isSupported || speechServiceUnavailable || showTyping) && (
        <form onSubmit={handleTypedSubmit} className="flex gap-2">
          <div className="flex-1">
            <Input
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
            />
          </div>
          <Button type="submit" size="md" disabled={!typedText.trim()}>
            <Send size={15} className="mr-1.5" aria-hidden="true" />
            {t('common.confirm')}
          </Button>
        </form>
      )}

      {/* Quick Tap Phrases */}
      {examples.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => onUtterance(ex)}
              className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-white border border-surface-300 text-ink-700 hover:border-primary-600 hover:text-primary-800 cursor-pointer transition-colors"
            >
              &ldquo;{ex}&rdquo;
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
