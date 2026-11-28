// ============================================================
// VoiceHire — Global Language Selection & Voice Switcher
// ============================================================

import { useState } from 'react';
import {
  Globe,
  Mic,
  Square,
  Check,
  Volume2,
  VolumeX,
  AlertCircle,
  Send,
} from 'lucide-react';
import type { Language } from '../../types/index.ts';
import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_REGISTRY,
} from '../../i18n/languages.ts';
import { useLanguage } from '../../i18n/useLanguage.ts';
import { useVoice } from '../../hooks/useVoice';
import { parseLanguageCommand } from '../../engine/languageCommands.ts';
import {
  listVoicesForLanguage,
  speakInLanguage,
  stopSpeaking,
} from '../../engine/tts.ts';
import {
  getPreferredVoiceURI,
  setPreferredVoiceURI,
} from '../../engine/speechEngine.ts';
import { formatVoicePreviewSentence } from '../../engine/conversationalFormatter.ts';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

export function LanguageTriggerButton() {
  const { languageMeta, openSwitcher, t } = useLanguage();

  return (
    <button
      type="button"
      onClick={openSwitcher}
      aria-label={`${t('nav.language')}: ${languageMeta.nativeName}`}
      className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-surface-300 bg-surface-50 hover:bg-surface-100 hover:border-surface-400 text-xs sm:text-sm font-medium text-ink-900 transition-colors cursor-pointer shrink-0"
    >
      <Globe size={15} className="text-primary-700 shrink-0" aria-hidden="true" />
      <span className="truncate max-w-[90px]">{languageMeta.nativeName}</span>
    </button>
  );
}

interface LanguageSelectorPanelProps {
  onSelected?: (lang: Language) => void;
}

export function LanguageSelectorPanel({ onSelected }: LanguageSelectorPanelProps) {
  const {
    language,
    languageMeta,
    setLanguage,
    t,
    ttsEnabled,
    setTtsEnabled,
    ttsStatus,
  } = useLanguage();

  const {
    isSupported,
    status,
    transcript,
    interimTranscript,
    error,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoice();

  const [manualCommand, setManualCommand] = useState('');
  const [languageSearch, setLanguageSearch] = useState('');
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => getPreferredVoiceURI(language) ?? '');
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [commandFeedback, setCommandFeedback] = useState<{
    type: 'success' | 'ambiguous' | 'error';
    message: string;
    candidates?: Language[];
  } | null>(null);

  const availableVoices = listVoicesForLanguage(language);

  const isListening = status === 'listening';

  function applyLanguageChoice(nextLang: Language) {
    setLanguage(nextLang, true);
    const meta = LANGUAGE_REGISTRY[nextLang];
    setCommandFeedback({
      type: 'success',
      message: `${meta.nativeName} (${meta.englishName}) — ${meta.speechLocale}`,
    });
    onSelected?.(nextLang);
  }

  function processVoiceCommand(spokenText: string) {
    const res = parseLanguageCommand(spokenText);
    if (res.status === 'matched') {
      applyLanguageChoice(res.language);
    } else if (res.status === 'ambiguous') {
      setCommandFeedback({
        type: 'ambiguous',
        message: t('lang.ambiguousError'),
        candidates: res.candidates,
      });
    } else {
      setCommandFeedback({
        type: 'error',
        message: t('lang.unrecognizedError'),
      });
    }
  }

  function handleVoiceToggle() {
    if (isListening) {
      stopListening();
      const spoken = `${transcript} ${interimTranscript}`.trim();
      if (spoken) {
        processVoiceCommand(spoken);
      }
    } else {
      setCommandFeedback(null);
      resetTranscript();
      // Start voice command listener in current language (browser also often catches English commands)
      startListening(language);
    }
  }

  function handleManualCommandSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCommand.trim()) return;
    processVoiceCommand(manualCommand);
    setManualCommand('');
  }

  return (
    <div className="space-y-5">
      {/* Selected Language Banner */}
      <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-700 block">
            {t('lang.selectedLabel')}
          </span>
          <p className="text-base font-bold text-ink-900">
            {languageMeta.nativeName}{' '}
            <span className="text-sm font-medium text-ink-700">
              ({languageMeta.englishName} · {languageMeta.speechLocale})
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTtsEnabled(!ttsEnabled)}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-primary-200 text-xs font-semibold text-primary-800 hover:bg-primary-100 cursor-pointer"
        >
          {ttsEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
          <span>{t('lang.ttsToggle')}</span>
        </button>
      </div>

      {/* Honest TTS availability indicator + Voice Preview & Selection */}
      <div className="rounded-xl border border-surface-300 bg-white p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-700 flex items-center gap-1.5">
            <Volume2 size={14} className="shrink-0 text-primary-700" aria-hidden="true" />
            <span>
              {ttsStatus.hasNativeVoice
                ? `${t('lang.ttsAvailable')} (${ttsStatus.voiceName})`
                : t('lang.ttsUnavailable')}
            </span>
          </p>
          {availableVoices.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant={isPreviewingVoice ? 'danger' : 'outline'}
              onClick={() => {
                if (isPreviewingVoice) {
                  stopSpeaking();
                  setIsPreviewingVoice(false);
                } else {
                  setIsPreviewingVoice(true);
                  const started = speakInLanguage(
                    formatVoicePreviewSentence(language),
                    language,
                    {
                      voiceURI: selectedVoiceURI || undefined,
                      onEnd: () => setIsPreviewingVoice(false),
                    }
                  );
                  if (!started) setIsPreviewingVoice(false);
                }
              }}
            >
              {isPreviewingVoice ? (
                <><Square size={12} fill="currentColor" className="mr-1.5" aria-hidden="true" />Stop Preview</>
              ) : (
                <><Volume2 size={13} className="mr-1.5" aria-hidden="true" />Preview Voice</>
              )}
            </Button>
          )}
        </div>

        {availableVoices.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label htmlFor="voice-select" className="text-xs font-medium text-ink-500 shrink-0">
              Assistant Voice:
            </label>
            <select
              id="voice-select"
              value={selectedVoiceURI || availableVoices[0].voice.voiceURI}
              onChange={(e) => {
                const uri = e.target.value;
                setSelectedVoiceURI(uri);
                setPreferredVoiceURI(language, uri);
              }}
              className="flex-1 min-h-[38px] text-xs px-2.5 py-1.5 rounded-lg border border-surface-300 bg-surface-50 text-ink-900 cursor-pointer"
            >
              {availableVoices.map((item, idx) => (
                <option key={item.voice.voiceURI} value={item.voice.voiceURI}>
                  {idx === 0 ? '★ ' : ''}
                  {item.voice.name} ({item.voice.lang}) — {item.reason}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Voice Language Switch Box */}
      <div className="rounded-xl border border-surface-300 bg-surface-100 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-ink-900">{t('lang.voicePrompt')}</p>
            <p className="text-xs text-ink-500 mt-0.5">{t('lang.voiceCommandsHint')}</p>
          </div>

          {isSupported && (
            <Button
              type="button"
              variant={isListening ? 'danger' : 'primary'}
              size="md"
              onClick={handleVoiceToggle}
              className="shrink-0"
            >
              {isListening ? (
                <>
                  <Square size={14} fill="currentColor" className="mr-2" aria-hidden="true" />
                  {t('voice.stopListening')}
                </>
              ) : (
                <>
                  <Mic size={16} className="mr-2" aria-hidden="true" />
                  {t('lang.speakCommand')}
                </>
              )}
            </Button>
          )}
        </div>

        {isListening && (
          <p className="text-xs font-semibold text-accent-red">
            {t('lang.listeningCommand')} {interimTranscript && `("${interimTranscript}")`}
          </p>
        )}

        {transcript && !isListening && (
          <p className="text-xs text-ink-700 bg-white px-3 py-2 rounded border border-surface-200">
            Heard: &ldquo;{transcript}&rdquo;
          </p>
        )}

        {error && (
          <p className="text-xs text-red-800 bg-accent-red-light border border-red-200 rounded px-3 py-2 flex items-start gap-1.5" role="alert">
            <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        {/* Typed voice-command fallback */}
        <form onSubmit={handleManualCommandSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={manualCommand}
            onChange={(e) => setManualCommand(e.target.value)}
            placeholder='Type command: "Switch to Telugu" or "हिंदी में बोलो"'
            aria-label="Type a language command"
            className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 rounded-lg border border-surface-300 bg-white text-xs sm:text-sm text-ink-900 focus:border-primary-600 focus:outline-none"
          />
          <Button type="submit" variant="outline" size="sm" disabled={!manualCommand.trim()} className="shrink-0">
            <Send size={13} className="mr-1" aria-hidden="true" />
            {t('common.confirm')}
          </Button>
        </form>

        {/* Feedback / Ambiguity Confirmation */}
        {commandFeedback && (
          <div
            role="status"
            className={`p-3 rounded-lg border text-xs space-y-2
              ${commandFeedback.type === 'success'
                ? 'bg-primary-50 border-primary-200 text-primary-900'
                : 'bg-accent-amber-light border-amber-200 text-amber-900'
              }`}
          >
            <p className="font-semibold">{commandFeedback.message}</p>
            {commandFeedback.candidates && (
              <div className="flex flex-wrap gap-2">
                {commandFeedback.candidates.map((cand) => {
                  const m = LANGUAGE_REGISTRY[cand];
                  return (
                    <Button
                      key={cand}
                      size="sm"
                      variant="outline"
                      onClick={() => applyLanguageChoice(cand)}
                    >
                      {m.nativeName} ({m.englishName})
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Large Native-Script Language Buttons */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
            {t('lang.manualFallback')} (12 Indian Languages + English)
          </p>
          <input
            type="search"
            value={languageSearch}
            onChange={(e) => setLanguageSearch(e.target.value)}
            placeholder="Search language..."
            aria-label="Search languages"
            className="min-h-[36px] px-3 py-1 rounded-lg border border-surface-300 bg-white text-xs text-ink-900 focus:border-primary-600 focus:outline-none sm:w-48"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {SUPPORTED_LANGUAGES.filter((item) => {
            const q = languageSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              item.englishName.toLowerCase().includes(q) ||
              item.nativeName.toLowerCase().includes(q) ||
              item.id.toLowerCase().includes(q)
            );
          }).map((item) => {
            const isActive = item.id === language;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyLanguageChoice(item.id)}
                aria-pressed={isActive}
                className={`min-h-[68px] p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-2
                  ${isActive
                    ? 'bg-primary-700 text-white border-primary-800'
                    : 'bg-white text-ink-900 border-surface-300 hover:border-primary-500 hover:bg-primary-50/40'
                  }`}
              >
                <div className="min-w-0">
                  <span className="text-base font-bold block leading-snug">
                    {item.nativeName}
                  </span>
                  <span className={`text-[11px] block mt-0.5 ${isActive ? 'text-primary-100' : 'text-ink-500'}`}>
                    {item.englishName} · {item.speechLocale}
                  </span>
                </div>
                {isActive && (
                  <span className="w-5 h-5 rounded-full bg-white text-primary-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-1 flex flex-wrap gap-1.5">
        <Badge>Web Speech API</Badge>
        <Badge>{languageMeta.speechLocale}</Badge>
      </div>
    </div>
  );
}

export function GlobalLanguageModal() {
  const { isSwitcherOpen, closeSwitcher, t } = useLanguage();

  return (
    <Modal isOpen={isSwitcherOpen} onClose={closeSwitcher} title={t('lang.title')} size="lg">
      <div className="space-y-4">
        <LanguageSelectorPanel />
        <div className="pt-2 border-t border-surface-200 flex justify-end">
          <Button onClick={closeSwitcher}>{t('common.close')}</Button>
        </div>
      </div>
    </Modal>
  );
}
