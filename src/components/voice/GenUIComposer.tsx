// ============================================================
// VoiceHire — Generative UI Voice & Prompt Composer
// Converts spoken/typed intent into live interactive components
// ============================================================

import { useState } from 'react';
import { Mic, Square, Send, RotateCcw, AlertCircle, Sparkles } from 'lucide-react';
import { useVoice } from '../../hooks/useVoice';
import { useLanguage } from '../../i18n/useLanguage.ts';
import { SUPPORTED_LANGUAGES, LANGUAGE_REGISTRY } from '../../i18n/languages.ts';
import type { Language, Profession } from '../../types/index.ts';
import { parseUtteranceToGenUI } from '../../genui/planner.ts';
import { parseLanguageCommand } from '../../engine/languageCommands.ts';
import type { GenUISurfaceSpec } from '../../genui/types.ts';
import { GenUIRenderer } from '../../genui/GenUIRenderer.tsx';
import { Button } from '../ui/Button';

const EXAMPLE_INTENTS = [
  'Need an electrician in Chittoor Town tomorrow, budget 4000',
  'Bathroom pipe leak repair in Kuppam, materials provided',
  'I am a carpenter in Puttur with 10 years experience, 900 per day',
  'Find open plumbing jobs near Kuppam',
  'Check my active bookings',
];

interface GenUIComposerProps {
  title?: string;
  subtitle?: string;
  placeholder?: string;
  initialPrompt?: string;
  compactExamples?: boolean;
  onApplyJobDraftToForm?: (draft: {
    title: string;
    category: Profession | '';
    description: string;
    location: string;
    preferredDate: string;
    budget: number;
    materialsProvided: boolean;
  }) => void;
  onSurfaceGenerated?: (spec: GenUISurfaceSpec) => void;
}

export function GenUIComposer({
  title = 'Describe what you need — UI adapts to your intent',
  subtitle = 'Speak or type naturally. VoiceHire composes matching local workers, editable drafts, or booking trackers from our verified component registry.',
  placeholder = 'Try: "Need a plumber in Tirupati Road Chittoor tomorrow, budget 3000, materials provided"',
  initialPrompt = '',
  compactExamples = false,
  onApplyJobDraftToForm,
  onSurfaceGenerated,
}: GenUIComposerProps) {
  const { language: appLanguage, setLanguage: setAppLanguage, t } = useLanguage();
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

  const [customLang, setCustomLang] = useState<{ base: Language; chosen: Language } | null>(null);
  const [textInput, setTextInput] = useState(initialPrompt);
  const [surface, setSurface] = useState<GenUISurfaceSpec | null>(null);
  const [langSwitchNotice, setLangSwitchNotice] = useState<string | null>(null);

  const language = customLang?.base === appLanguage ? customLang.chosen : appLanguage;

  const isListening = status === 'listening';
  const liveValue = isListening
    ? `${transcript}${interimTranscript ? ` ${interimTranscript}` : ''}`.trim()
    : (textInput || transcript);

  function composeFromText(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    // Allow voice/text language-change commands directly here too
    if (/\b(switch|change|use|speak)\b|మాట్లాడండి|बोलो|பேசுங்கள்|ಮಾತನಾಡಿ|बोला|બોલો|ਬੋਲੋ/i.test(trimmed)) {
      const cmd = parseLanguageCommand(trimmed);
      if (cmd.status === 'matched') {
        setAppLanguage(cmd.language, true);
        const meta = LANGUAGE_REGISTRY[cmd.language];
        setLangSwitchNotice(`${meta.nativeName} (${meta.englishName})`);
        setTextInput('');
        return;
      }
    }
    setLangSwitchNotice(null);
    setTextInput(trimmed);
    const nextSpec = parseUtteranceToGenUI(trimmed);
    setSurface(nextSpec);
    onSurfaceGenerated?.(nextSpec);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isListening) {
      stopListening();
    }
    composeFromText(liveValue);
  }

  function handleMicToggle() {
    if (isListening) {
      stopListening();
      const captured = `${transcript} ${interimTranscript}`.trim();
      if (captured) {
        composeFromText(captured);
      }
    } else {
      resetTranscript();
      startListening(language);
    }
  }

  function handleRefine(appendText: string) {
    const base = (surface?.utterance || liveValue).trim();
    const updated = base ? `${base} ${appendText}` : appendText;
    composeFromText(updated);
  }

  function handleReset() {
    resetTranscript();
    setTextInput('');
    setSurface(null);
  }

  return (
    <div className="bg-white rounded-xl border border-surface-300 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary-700">
            <Sparkles size={13} aria-hidden="true" />
            Intent-to-UI Workspace
          </span>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-ink-900 mt-0.5">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-ink-500 mt-1">{subtitle}</p>
          )}
        </div>

        <select
          aria-label="Voice input language"
          value={language}
          onChange={(e) => setCustomLang({ base: appLanguage, chosen: e.target.value as Language })}
          disabled={isListening}
          className="self-start min-h-[36px] text-xs font-medium px-2.5 py-1.5 rounded-md border border-surface-300 bg-surface-50 text-ink-700 shrink-0 cursor-pointer"
        >
          {SUPPORTED_LANGUAGES.map((meta) => (
            <option key={meta.id} value={meta.id}>
              {meta.nativeName} ({meta.englishName})
            </option>
          ))}
        </select>
      </div>

      {/* Unified Voice + Text Input Bar */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1 flex items-center">
          <input
            type="text"
            value={liveValue}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={placeholder}
            aria-label="Speak or describe what you need"
            className={`w-full min-h-[46px] pl-3.5 ${isSupported ? 'pr-12' : 'pr-3.5'} py-2.5 rounded-lg border text-sm sm:text-base text-ink-900 transition-colors
              ${isListening
                ? 'border-red-300 bg-accent-red-light/40'
                : 'border-surface-300 bg-surface-50 focus:bg-white focus:border-primary-600'
              }
              focus:outline-none focus:ring-2 focus:ring-primary-600/15 placeholder:text-ink-500/70`}
          />
          {isSupported && (
            <button
              type="button"
              onClick={handleMicToggle}
              aria-label={isListening ? 'Stop voice capture' : 'Start voice capture'}
              className={`absolute right-1.5 w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer
                ${isListening
                  ? 'bg-accent-red text-white hover:bg-red-800'
                  : 'bg-primary-700 text-white hover:bg-primary-800'
                }`}
            >
              {isListening ? <Square size={14} fill="currentColor" aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
            </button>
          )}
        </div>

        <div className="flex gap-2 shrink-0">
          <Button type="submit" size="md" disabled={!liveValue.trim()}>
            <Send size={15} className="mr-1.5" aria-hidden="true" />
            Generate UI
          </Button>
          {surface && (
            <Button type="button" variant="ghost" size="md" onClick={handleReset} aria-label="Reset generated UI">
              <RotateCcw size={15} aria-hidden="true" />
            </Button>
          )}
        </div>
      </form>

      {isListening && (
        <p className="text-xs font-medium text-accent-red flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent-red inline-block" aria-hidden="true" />
          {t('voice.listening')} ({LANGUAGE_REGISTRY[language].nativeName})
        </p>
      )}

      {langSwitchNotice && (
        <div className="p-3 rounded-lg bg-primary-50 border border-primary-200 text-xs font-semibold text-primary-900" role="status">
          {t('lang.switchedConfirmation')} ({langSwitchNotice})
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-accent-red-light border border-red-200 text-xs text-red-800" role="alert">
          <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {/* Curated Example Prompts */}
      {!surface && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
            Try an intent prompt
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(compactExamples ? EXAMPLE_INTENTS.slice(0, 3) : EXAMPLE_INTENTS).map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => composeFromText(example)}
                className="text-left text-xs px-3 py-1.5 rounded-lg bg-surface-100 border border-surface-300 text-ink-700 hover:border-primary-500 hover:text-primary-800 transition-colors cursor-pointer"
              >
                &ldquo;{example}&rdquo;
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Rendered Constrained Component Tree */}
      {surface && (
        <div className="pt-3 border-t border-surface-300">
          <GenUIRenderer
            spec={surface}
            onRefineUtterance={handleRefine}
            onApplyJobDraftToForm={onApplyJobDraftToForm}
          />
        </div>
      )}
    </div>
  );
}
