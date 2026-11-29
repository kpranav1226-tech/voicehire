// ============================================================
// VoiceHire — Persistent, Movable Website-Wide AI Voice Assistant
// Draggable via mouse, touch, or keyboard arrows; persists position
// across navigation and reloads; opens compact conversational panel.
// ============================================================

import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  Square,
  Volume2,
  RotateCcw,
  X,
  Check,
  Send,
  AlertCircle,
  Loader2,
  Globe,
  Move,
} from 'lucide-react';
import { useAssistant } from '../../assistant/useAssistant.ts';
import { useLanguage } from '../../i18n/useLanguage.ts';
import { Button } from '../ui/Button';
import { LocationIndicator } from './LocationIndicator';

const POS_STORAGE_KEY = 'voicehire_floating_mic_pos';
const BUTTON_SIZE = 56;

interface Position {
  x: number;
  y: number;
}

function getDefaultPosition(): Position {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  const bottomOffset = window.innerWidth < 768 ? 84 : 24;
  return {
    x: Math.max(16, window.innerWidth - BUTTON_SIZE - 20),
    y: Math.max(80, window.innerHeight - BUTTON_SIZE - bottomOffset),
  };
}

function clampPosition(pos: Position): Position {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(12, window.innerWidth - BUTTON_SIZE - 12);
  const bottomMargin = window.innerWidth < 768 ? 76 : 20;
  const maxY = Math.max(76, window.innerHeight - BUTTON_SIZE - bottomMargin);
  return {
    x: Math.min(Math.max(12, pos.x), maxX),
    y: Math.min(Math.max(72, pos.y), maxY),
  };
}

function loadSavedPosition(): Position {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Position;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPosition(parsed);
      }
    }
  } catch {
    // ignore corrupted position
  }
  return getDefaultPosition();
}

export function FloatingVoiceAssistant() {
  const {
    isOpen,
    openAssistant,
    closeAssistant,
    state,
    messages,
    transcript,
    interimTranscript,
    error,
    speechSupported,
    speechServiceUnavailable,
    permissionDenied,
    autoListen,
    setAutoListen,
    pendingConfirmation,
    pendingProposal,
    activeWorkflow,
    startMic,
    stopMic,
    submitUtterance,
    isPaused,
    pauseSpeakingNow,
    resumeSpeakingNow,
    stopSpeakingNow,
    repeatLast,
    cancelPending,
    confirmPending,
    rejectPending,
    confirmWorkflow,
    cancelWorkflow,
  } = useAssistant();

  const { languageMeta, t } = useLanguage();
  const [position, setPosition] = useState<Position>(loadSavedPosition);
  const [typedCommand, setTypedCommand] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // Adapt position on viewport resize
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  function savePosition(next: Position) {
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleResetPosition() {
    const def = getDefaultPosition();
    setPosition(def);
    savePosition(def);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: position.x,
      origY: position.y,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      setIsDragging(true);
    }
    if (drag.moved) {
      setPosition(clampPosition({ x: drag.origX + dx, y: drag.origY + dy }));
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);

    if (drag.moved) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const finalPos = clampPosition({ x: drag.origX + dx, y: drag.origY + dy });
      setPosition(finalPos);
      savePosition(finalPos);
    } else {
      // Genuine tap -> toggle assistant open or start listening
      if (!isOpen) {
        openAssistant();
      } else {
        closeAssistant();
      }
    }
  }

  function handleKeyNudge(e: React.KeyboardEvent<HTMLButtonElement>) {
    const step = 24;
    let next: Position | null = null;
    if (e.key === 'ArrowLeft') next = clampPosition({ x: position.x - step, y: position.y });
    if (e.key === 'ArrowRight') next = clampPosition({ x: position.x + step, y: position.y });
    if (e.key === 'ArrowUp') next = clampPosition({ x: position.x, y: position.y - step });
    if (e.key === 'ArrowDown') next = clampPosition({ x: position.x, y: position.y + step });
    if (next) {
      e.preventDefault();
      setPosition(next);
      savePosition(next);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = typedCommand.trim();
    if (!cleaned) return;
    setTypedCommand('');
    void submitUtterance(cleaned);
  }

  const isListening = state === 'listening';
  const isSpeaking = state === 'speaking';
  const isProcessing = state === 'processing';
  const liveSpeech = `${transcript}${interimTranscript ? ` ${interimTranscript}` : ''}`.trim();

  return (
    <>
      {/* Persistent Movable Floating VoiceHire Microphone Button */}
      <button
        type="button"
        data-testid="floating-voice-mic"
        aria-label="VoiceHire AI Assistant (tap to open, drag or arrow keys to move)"
        aria-expanded={isOpen}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyNudge}
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
          touchAction: 'none',
        }}
        className={`fixed z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-lg border-2 border-white transition-colors select-none
          ${isDragging ? 'cursor-grabbing scale-105' : 'cursor-pointer'}
          ${isListening
            ? 'bg-accent-red text-white'
            : isSpeaking
              ? 'bg-primary-600 text-white'
              : 'bg-primary-700 text-white hover:bg-primary-800'
          }`}
      >
        {isListening && (
          <span className="absolute inset-0 rounded-full bg-accent-red/35 animate-ping pointer-events-none" aria-hidden="true" />
        )}
        {isListening ? (
          <Square size={20} fill="currentColor" aria-hidden="true" />
        ) : isSpeaking ? (
          <Volume2 size={22} aria-hidden="true" />
        ) : (
          <Mic size={24} aria-hidden="true" />
        )}
      </button>

      {/* Lightweight Conversational AI Assistant Panel */}
      {isOpen && (
        <section
          aria-label="VoiceHire Assistant"
          data-testid="floating-assistant-panel"
          className="fixed z-50 bottom-20 lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 sm:w-[370px] bg-white rounded-2xl border border-surface-300 shadow-2xl overflow-hidden flex flex-col max-h-[min(520px,calc(100vh-120px))]"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-primary-800 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <Mic size={15} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-none truncate">VoiceHire Assistant</p>
                <p className="text-[11px] text-primary-100 mt-0.5 truncate">
                  {isListening
                    ? 'Listening...'
                    : isProcessing
                      ? 'Thinking...'
                      : isSpeaking
                        ? 'Speaking...'
                        : pendingConfirmation || pendingProposal
                          ? 'Confirmation required'
                          : 'Ready to help'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Link
                to="/language"
                onClick={closeAssistant}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-[11px] font-medium"
                title="Change language"
              >
                <Globe size={12} aria-hidden="true" />
                <span>{languageMeta.nativeName}</span>
              </Link>
              <button
                type="button"
                onClick={handleResetPosition}
                title="Reset microphone position"
                aria-label="Reset microphone position"
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <Move size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={closeAssistant}
                aria-label="Close assistant"
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="px-3.5 py-2 bg-surface-100 border-b border-surface-200 flex items-center justify-between gap-2">
            <LocationIndicator compact />
            <span className="text-[11px] text-ink-500">Tap to switch city</span>
          </div>

          {/* Conversation Transcript */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-surface-50 text-xs sm:text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-primary-700 text-white rounded-br-sm'
                      : 'bg-white border border-surface-300 text-ink-900 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {liveSpeech && isListening && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-xl px-3 py-2 bg-primary-100 text-primary-900 italic">
                  {liveSpeech}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Active Multi-Turn Workflow Preview */}
          {activeWorkflow && (
            <div className="px-3.5 py-2.5 bg-primary-50 border-t border-primary-200 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-primary-900">
                  {activeWorkflow.type === 'worker_registration'
                    ? 'Worker Registration'
                    : activeWorkflow.type === 'customer_registration'
                      ? 'Customer Registration'
                      : 'Post a Job'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={cancelWorkflow}
                    className="px-2 py-0.5 rounded border border-surface-300 bg-white text-ink-700 hover:bg-surface-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  {activeWorkflow.awaitingConfirm && (
                    <button
                      type="button"
                      onClick={confirmWorkflow}
                      className="px-2 py-0.5 rounded bg-primary-700 text-white font-semibold hover:bg-primary-800 cursor-pointer"
                    >
                      {activeWorkflow.type === 'job_posting' ? 'Publish' : 'Confirm'}
                    </button>
                  )}
                </div>
              </div>
              {activeWorkflow.type === 'worker_registration' && (
                <p className="text-ink-700 leading-snug">
                  Name: <strong>{activeWorkflow.draft.name || '—'}</strong> · Trade:{' '}
                  <strong>{activeWorkflow.draft.profession || '—'}</strong> · Area:{' '}
                  <strong>{activeWorkflow.draft.locality || '—'}</strong> · Exp:{' '}
                  <strong>{activeWorkflow.draft.experience ? `${activeWorkflow.draft.experience} yrs` : '—'}</strong> · Phone:{' '}
                  <strong>{activeWorkflow.draft.phone || '—'}</strong>
                </p>
              )}
              {activeWorkflow.type === 'customer_registration' && (
                <p className="text-ink-700 leading-snug">
                  Name: <strong>{activeWorkflow.draft.name || '—'}</strong> · Phone:{' '}
                  <strong>{activeWorkflow.draft.phone || '—'}</strong> · Area:{' '}
                  <strong>{activeWorkflow.draft.location || '—'}</strong>
                </p>
              )}
              {activeWorkflow.type === 'job_posting' && (
                <p className="text-ink-700 leading-snug">
                  Trade: <strong>{activeWorkflow.draft.category || '—'}</strong> · Area:{' '}
                  <strong>{activeWorkflow.draft.location || '—'}</strong> · Date:{' '}
                  <strong>{activeWorkflow.draft.preferredDate || '—'}</strong> · Budget:{' '}
                  <strong>{activeWorkflow.draft.budget ? `₹${activeWorkflow.draft.budget}` : '—'}</strong>
                </p>
              )}
            </div>
          )}

          {/* Confirmation / Proposal Banner */}
          {(pendingConfirmation || pendingProposal) && (
            <div className="px-3.5 py-2.5 bg-accent-amber-light border-t border-amber-200 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-900">
                {pendingConfirmation ? 'Confirm this action?' : `Open ${pendingProposal?.label}?`}
              </span>
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={rejectPending}>
                  {t('common.cancel')}
                </Button>
                <Button size="sm" onClick={confirmPending}>
                  <Check size={13} className="mr-1" aria-hidden="true" />
                  {t('common.confirm')}
                </Button>
              </div>
            </div>
          )}

          {/* Error Notice */}
          {error && (
            <div
              className={`px-3.5 py-2 border-t text-[11px] flex items-start gap-1.5 ${
                speechServiceUnavailable
                  ? 'bg-accent-amber-light border-amber-200 text-amber-900'
                  : 'bg-accent-red-light border-red-200 text-red-800'
              }`}
              role="alert"
            >
              <AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Tap-to-Talk & Playback Controls */}
          <div className="p-3 bg-white border-t border-surface-300 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              {speechSupported && !speechServiceUnavailable ? (
                <Button
                  type="button"
                  size="sm"
                  variant={isListening ? 'danger' : 'primary'}
                  onClick={isListening ? stopMic : startMic}
                  disabled={permissionDenied}
                >
                  {isListening ? (
                    <><Square size={12} fill="currentColor" className="mr-1.5" aria-hidden="true" />Stop Mic</>
                  ) : isProcessing ? (
                    <><Loader2 size={13} className="mr-1.5 animate-spin" aria-hidden="true" />Thinking</>
                  ) : (
                    <><Mic size={13} className="mr-1.5" aria-hidden="true" />Tap to Speak</>
                  )}
                </Button>
              ) : (
                <span className="text-[11px] text-ink-500">Type a command below</span>
              )}

              <div className="flex items-center gap-1">
                {speechSupported && !speechServiceUnavailable && (
                  <button
                    type="button"
                    onClick={() => setAutoListen(!autoListen)}
                    title="Auto-listen after assistant replies"
                    className={`px-2 py-1 rounded text-[10px] font-semibold border cursor-pointer ${
                      autoListen
                        ? 'bg-primary-50 border-primary-200 text-primary-800'
                        : 'bg-surface-50 border-surface-300 text-ink-500'
                    }`}
                  >
                    Auto-listen: {autoListen ? 'On' : 'Off'}
                  </button>
                )}
                {isSpeaking && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={isPaused ? resumeSpeakingNow : pauseSpeakingNow}
                      aria-label={isPaused ? 'Resume speaking' : 'Pause speaking'}
                    >
                      {isPaused ? 'Resume' : 'Pause'}
                    </Button>
                    <Button type="button" size="sm" variant="danger" onClick={stopSpeakingNow} aria-label="Stop speaking">
                      <Square size={11} fill="currentColor" className="mr-1" aria-hidden="true" />
                      Stop
                    </Button>
                  </>
                )}
                <Button type="button" size="sm" variant="ghost" onClick={repeatLast} aria-label="Repeat response" title="Repeat">
                  <RotateCcw size={13} aria-hidden="true" />
                </Button>
                {(isListening || pendingConfirmation || pendingProposal) && (
                  <Button type="button" size="sm" variant="ghost" onClick={cancelPending}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>

            <form onSubmit={handleFormSubmit} className="flex gap-1.5">
              <input
                type="text"
                value={typedCommand}
                onChange={(e) => setTypedCommand(e.target.value)}
                placeholder='Ask or say: "Show painter jobs", "Open bookings"...'
                aria-label="Type a command for VoiceHire Assistant"
                className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-lg border border-surface-300 bg-surface-50 text-xs text-ink-900 focus:bg-white focus:border-primary-600 focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={!typedCommand.trim()} aria-label="Send command">
                <Send size={13} aria-hidden="true" />
              </Button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
