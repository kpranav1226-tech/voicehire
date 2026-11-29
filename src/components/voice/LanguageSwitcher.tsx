// ============================================================
// VoiceHire — Global Language Selection & Voice Switcher
// ============================================================

import { useState, useRef, useEffect } from 'react';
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
  listAllSupportedDeviceVoices,
  speakInLanguage,
  stopSpeaking,
  getSpeechSettings,
  saveSpeechSettings,
  resetSpeechSettings,
  getFallbackVoiceURI,
  setFallbackVoiceURI,
  type SpeechSettings,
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
  const [selectedVoicesByLang, setSelectedVoicesByLang] = useState<Partial<Record<Language, string>>>({});
  const [previewingVoiceURI, setPreviewingVoiceURI] = useState<string | null>(null);
  const [showAllSupportedVoices, setShowAllSupportedVoices] = useState(false);
  const [fallbackVoiceURI, setFallbackVoiceURIState] = useState<string>(getFallbackVoiceURI);
  const [speechSettings, setSpeechSettings] = useState<SpeechSettings>(getSpeechSettings);
  const [micTestState, setMicTestState] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [micTestMessage, setMicTestMessage] = useState<string | null>(null);
  const micCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      micCleanupRef.current?.();
    };
  }, []);

  async function handleToggleMicHardwareTest() {
    if (micTestState === 'testing') {
      micCleanupRef.current?.();
      micCleanupRef.current = null;
      setMicTestState('ok');
      setMicTestMessage('Microphone hardware test stopped.');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicTestState('error');
      setMicTestMessage('Microphone API (navigator.mediaDevices) is unavailable in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let rafId = 0;

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        rafId = requestAnimationFrame(tick);
      };
      tick();

      micCleanupRef.current = () => {
        cancelAnimationFrame(rafId);
        stream.getTracks().forEach((tr) => tr.stop());
        void ctx.close();
        setMicLevel(0);
      };

      setMicTestState('testing');
      setMicTestMessage('Microphone permission granted. Speak to verify input level.');
    } catch (err) {
      setMicTestState('error');
      const msg = err instanceof Error ? err.message : 'Permission denied or no microphone detected.';
      setMicTestMessage(`Microphone check failed: ${msg}`);
    }
  }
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
    <div className="space-y-5 overflow-x-hidden">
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

      {/* Speech Output (Text-to-Speech) — Voice Selection, Per-Voice Preview & Quality */}
      {(() => {
        const storedURI = selectedVoicesByLang[language] ?? getPreferredVoiceURI(language) ?? '';
        const activeVoiceItem =
          availableVoices.find((item) => item.voice.voiceURI === storedURI) ?? availableVoices[0];
        const activeVoiceURI = activeVoiceItem?.voice.voiceURI ?? '';
        const isMainPreviewing = previewingVoiceURI !== null && previewingVoiceURI === activeVoiceURI;

        const triggerVoicePreview = (voiceURI: string) => {
          if (previewingVoiceURI === voiceURI) {
            stopSpeaking();
            setPreviewingVoiceURI(null);
            return;
          }
          setPreviewingVoiceURI(voiceURI);
          const started = speakInLanguage(formatVoicePreviewSentence(language), language, {
            voiceURI,
            rate: speechSettings.rate,
            pitch: speechSettings.pitch,
            volume: speechSettings.volume,
            onEnd: () => setPreviewingVoiceURI(null),
            onError: () => setPreviewingVoiceURI(null),
          });
          if (!started) setPreviewingVoiceURI(null);
        };

        return (
          <div className="rounded-xl border border-surface-300 bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  Speech Output (Text-to-Speech)
                </p>
                <p className="text-xs text-ink-700 flex items-center gap-1.5">
                  <Volume2 size={14} className="shrink-0 text-primary-700" aria-hidden="true" />
                  <span>
                    {activeVoiceItem
                      ? `Voice active: ${activeVoiceItem.voice.name} (${activeVoiceItem.voice.lang})`
                      : 'No compatible speech voice is available on this device for this language. Text and voice input may still work. Install a compatible voice if supported by your operating system.'}
                  </span>
                </p>
              </div>
              {activeVoiceItem && (
                <Button
                  type="button"
                  size="sm"
                  variant={isMainPreviewing ? 'danger' : 'outline'}
                  onClick={() => triggerVoicePreview(activeVoiceURI)}
                >
                  {isMainPreviewing ? (
                    <><Square size={12} fill="currentColor" className="mr-1.5" aria-hidden="true" />Stop Preview</>
                  ) : (
                    <><Volume2 size={13} className="mr-1.5" aria-hidden="true" />Preview Voice</>
                  )}
                </Button>
              )}
            </div>

            {availableVoices.length > 0 ? (
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label htmlFor="voice-select" className="text-xs font-medium text-ink-500 shrink-0">
                    Assistant Voice:
                  </label>
                  <select
                    id="voice-select"
                    value={activeVoiceURI}
                    onChange={(e) => {
                      const uri = e.target.value;
                      setSelectedVoicesByLang((prev) => ({ ...prev, [language]: uri }));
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

                {/* Per-voice preview list */}
                <div className="max-h-40 overflow-y-auto rounded-lg border border-surface-200 divide-y divide-surface-200 bg-surface-50">
                  {availableVoices.map((item, idx) => {
                    const isSelected = item.voice.voiceURI === activeVoiceURI;
                    const isRowPlaying = previewingVoiceURI === item.voice.voiceURI;
                    return (
                      <div
                        key={item.voice.voiceURI}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVoicesByLang((prev) => ({ ...prev, [language]: item.voice.voiceURI }));
                            setPreferredVoiceURI(language, item.voice.voiceURI);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span className={`font-medium truncate block ${isSelected ? 'text-primary-800' : 'text-ink-800'}`}>
                            {idx === 0 ? '★ ' : ''}{item.voice.name}{' '}
                            <span className="text-ink-500 font-normal">({item.voice.lang})</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerVoicePreview(item.voice.voiceURI)}
                          aria-label={isRowPlaying ? `Stop ${item.voice.name}` : `Preview ${item.voice.name}`}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 ${
                            isRowPlaying
                              ? 'border-accent-red bg-red-50 text-accent-red'
                              : 'border-surface-300 bg-white text-ink-700 hover:bg-surface-100'
                          }`}
                        >
                          {isRowPlaying ? (
                            <><Square size={10} fill="currentColor" aria-hidden="true" />Stop</>
                          ) : (
                            <><Volume2 size={11} aria-hidden="true" />Preview</>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-amber-900 bg-accent-amber-light border border-amber-200 rounded-lg px-2.5 py-2">
                No compatible speech voice is available on this device for {languageMeta.englishName}. Text and voice input may still work. Install a compatible voice if supported by your operating system (for example, Windows Settings → Time &amp; language → Speech → Add voices, or Android Chrome).
              </p>
            )}

            {/* Grouped Voice Directory across the 13 Supported Languages Only */}
            {(() => {
              const grouped = SUPPORTED_LANGUAGES.map((meta) => ({
                meta,
                voices: listVoicesForLanguage(meta.id),
              }));
              const availableLangCount = grouped.filter((g) => g.voices.length > 0).length;
              return (
                <div className="pt-2 border-t border-surface-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-ink-600">
                      <strong>{availableLangCount}</strong> of <strong>13</strong> supported languages have compatible voices on this device
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllSupportedVoices((v) => !v)}
                      className="text-[11px] font-semibold text-primary-700 hover:underline cursor-pointer shrink-0"
                    >
                      {showAllSupportedVoices ? 'Hide all 13 languages' : 'View all 13 languages'}
                    </button>
                  </div>

                  {showAllSupportedVoices && (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-surface-200 divide-y divide-surface-200 bg-surface-50">
                      {grouped.map(({ meta, voices }) => (
                        <div key={meta.id} className="p-2 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-ink-900">
                              {meta.englishName}{' '}
                              <span className="font-normal text-ink-500">({meta.nativeName} · {meta.speechLocale})</span>
                            </span>
                            <span className={`text-[11px] font-medium ${voices.length > 0 ? 'text-primary-700' : 'text-ink-400'}`}>
                              {voices.length > 0 ? `${voices.length} compatible` : 'No voice'}
                            </span>
                          </div>
                          {voices.length > 0 ? (
                            <div className="space-y-1 pl-2 border-l-2 border-primary-200">
                              {voices.map((item, idx) => {
                                const isPlaying = previewingVoiceURI === item.voice.voiceURI;
                                return (
                                  <div key={item.voice.voiceURI} className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="text-ink-700 truncate flex-1 min-w-0">
                                      {idx === 0 ? '★ ' : ''}{item.voice.name} ({item.voice.lang})
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLanguage(meta.id, false);
                                          setSelectedVoicesByLang((prev) => ({ ...prev, [meta.id]: item.voice.voiceURI }));
                                          setPreferredVoiceURI(meta.id, item.voice.voiceURI);
                                        }}
                                        className={`px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer ${
                                          language === meta.id && activeVoiceURI === item.voice.voiceURI
                                            ? 'border-primary-600 bg-primary-50 text-primary-800'
                                            : 'border-surface-300 bg-white text-ink-700 hover:bg-surface-100'
                                        }`}
                                      >
                                        {language === meta.id && activeVoiceURI === item.voice.voiceURI ? 'Active' : 'Use'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (isPlaying) {
                                            stopSpeaking();
                                            setPreviewingVoiceURI(null);
                                            return;
                                          }
                                          setPreviewingVoiceURI(item.voice.voiceURI);
                                          const started = speakInLanguage(formatVoicePreviewSentence(meta.id), meta.id, {
                                            voiceURI: item.voice.voiceURI,
                                            rate: speechSettings.rate,
                                            pitch: speechSettings.pitch,
                                            volume: speechSettings.volume,
                                            onEnd: () => setPreviewingVoiceURI(null),
                                            onError: () => setPreviewingVoiceURI(null),
                                          });
                                          if (!started) setPreviewingVoiceURI(null);
                                        }}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-surface-300 bg-white text-ink-700 hover:bg-surface-100 cursor-pointer shrink-0"
                                      >
                                        {isPlaying ? (
                                          <><Square size={9} fill="currentColor" aria-hidden="true" />Stop</>
                                        ) : (
                                          <><Volume2 size={10} aria-hidden="true" />Preview</>
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-ink-500 pl-2">
                              No compatible speech voice available on this device.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

        {/* Voice Quality Settings (Rate, Pitch, Volume + Device Fallback + Reset) */}
        <div className="pt-2.5 border-t border-surface-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Voice Quality Settings
            </span>
            <button
              type="button"
              onClick={() => {
                const defaults = resetSpeechSettings();
                setSpeechSettings(defaults);
              }}
              className="text-[11px] font-semibold text-primary-700 hover:underline cursor-pointer"
            >
              Reset to recommended
            </button>
          </div>
          {(() => {
            const deviceVoices = listAllSupportedDeviceVoices();
            if (deviceVoices.length === 0) return null;
            return (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <label htmlFor="fallback-voice-select" className="text-[11px] font-medium text-ink-600 shrink-0">
                  Fallback Voice (if language missing):
                </label>
                <select
                  id="fallback-voice-select"
                  value={fallbackVoiceURI}
                  onChange={(e) => {
                    const uri = e.target.value;
                    setFallbackVoiceURIState(uri);
                    setFallbackVoiceURI(uri);
                  }}
                  className="flex-1 min-w-0 min-h-[34px] text-[11px] px-2 py-1 rounded-lg border border-surface-300 bg-surface-50 text-ink-900 cursor-pointer"
                >
                  <option value="">None — stay silent when language voice is missing</option>
                  <option value="auto">Auto — use best available supported voice on this device</option>
                  {deviceVoices.map((item) => (
                    <option key={item.voice.voiceURI} value={item.voice.voiceURI}>
                      {item.voice.name} ({item.voice.lang})
                    </option>
                  ))}
                </select>
              </div>
            );
          })()}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] text-ink-700">
            <label className="space-y-1 block">
              <div className="flex justify-between tabular-nums">
                <span>Speed</span>
                <span>{speechSettings.rate.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.3"
                step="0.02"
                value={speechSettings.rate}
                onChange={(e) => {
                  const next = { ...speechSettings, rate: Number(e.target.value) };
                  setSpeechSettings(next);
                  saveSpeechSettings(next);
                }}
                className="w-full accent-primary-700 cursor-pointer"
              />
            </label>
            <label className="space-y-1 block">
              <div className="flex justify-between tabular-nums">
                <span>Pitch</span>
                <span>{speechSettings.pitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.85"
                max="1.2"
                step="0.02"
                value={speechSettings.pitch}
                onChange={(e) => {
                  const next = { ...speechSettings, pitch: Number(e.target.value) };
                  setSpeechSettings(next);
                  saveSpeechSettings(next);
                }}
                className="w-full accent-primary-700 cursor-pointer"
              />
            </label>
            <label className="space-y-1 block">
              <div className="flex justify-between tabular-nums">
                <span>Volume</span>
                <span>{Math.round(speechSettings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={speechSettings.volume}
                onChange={(e) => {
                  const next = { ...speechSettings, volume: Number(e.target.value) };
                  setSpeechSettings(next);
                  saveSpeechSettings(next);
                }}
                className="w-full accent-primary-700 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>
        );
      })()}

      {/* Separate Microphone Input Hardware Test (distinct from TTS Output) */}
      <div className="rounded-xl border border-surface-300 bg-white p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-ink-500 min-w-0 flex-1 space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
            Microphone Input Test (Audio &amp; Speech Recognition)
          </p>
          {micTestMessage ? (
            <span className={micTestState === 'error' ? 'text-accent-red font-medium block' : 'text-ink-700 block'}>
              {micTestMessage}
            </span>
          ) : (
            <span className="block">Verify physical microphone access &amp; audio input level separately from speaker output.</span>
          )}
          {micTestState === 'testing' && (
            <div className="mt-1.5 w-full max-w-xs h-1.5 bg-surface-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary-600 transition-all duration-75"
                style={{ width: `${micLevel}%` }}
              />
            </div>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant={micTestState === 'testing' ? 'danger' : 'outline'}
          onClick={handleToggleMicHardwareTest}
        >
          <Mic size={13} className="mr-1.5" aria-hidden="true" />
          {micTestState === 'testing' ? 'Stop Mic Test' : 'Test Microphone'}
        </Button>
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
