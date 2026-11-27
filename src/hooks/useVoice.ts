// ============================================================
// VoiceHire — Voice Interaction Hook
// ============================================================
// Uses browser-native Web Speech API (SpeechRecognition / webkitSpeechRecognition).
// Falls back gracefully when unsupported or when permissions fail.

import { useState, useCallback, useRef, useEffect } from 'react';
import type { Language } from '../types/index.ts';
import { getSpeechLocaleForLanguage } from '../i18n/languages.ts';

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as SpeechRecognitionConstructor | null;
}

export type VoiceStatus = 'idle' | 'listening' | 'processing' | 'error' | 'unsupported';

export const SPEECH_LANG_CODES: Record<Language, string> = {
  telugu: 'te-IN',
  hindi: 'hi-IN',
  tamil: 'ta-IN',
  kannada: 'kn-IN',
  malayalam: 'ml-IN',
  bengali: 'bn-IN',
  marathi: 'mr-IN',
  gujarati: 'gu-IN',
  punjabi: 'pa-IN',
  odia: 'or-IN',
  assamese: 'as-IN',
  urdu: 'ur-IN',
  english: 'en-IN',
};

export interface UseVoiceResult {
  isSupported: boolean;
  status: VoiceStatus;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  permissionDenied: boolean;
  startListening: (lang?: Language | string) => void;
  stopListening: () => void;
  resetTranscript: () => void;
  setTranscript: (text: string) => void;
}

export function useVoice(): UseVoiceResult {
  const SpeechRecognition = getSpeechRecognition();
  const isSupported = SpeechRecognition !== null;

  const [status, setStatus] = useState<VoiceStatus>(
    isSupported ? 'idle' : 'unsupported'
  );
  const [transcript, setTranscriptState] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  // Preserves text accumulated prior to the current startListening() call
  const baseTranscriptRef = useRef('');

  const setTranscript = useCallback((text: string) => {
    baseTranscriptRef.current = text;
    setTranscriptState(text);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore if already stopped
      }
      recognitionRef.current = null;
    }
    setStatus(isSupported ? 'idle' : 'unsupported');
    setInterimTranscript('');
  }, [isSupported]);

  const startListening = useCallback(
    (lang: Language | string = 'english') => {
      if (!SpeechRecognition) {
        setStatus('unsupported');
        setError('Browser speech recognition is not supported here. Please use the typed input below.');
        return;
      }

      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }

      baseTranscriptRef.current = transcript.trim();
      setError(null);
      setPermissionDenied(false);

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = getSpeechLocaleForLanguage(lang as Language);

      recognition.onstart = () => {
        setStatus('listening');
        setError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let sessionFinal = '';
        let sessionInterim = '';

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            sessionFinal += (sessionFinal ? ' ' : '') + text.trim();
          } else {
            sessionInterim += (sessionInterim ? ' ' : '') + text.trim();
          }
        }

        const combinedFinal = [baseTranscriptRef.current, sessionFinal]
          .filter(Boolean)
          .join(' ')
          .trim();

        setTranscriptState(combinedFinal);
        setInterimTranscript(sessionInterim);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        if (event.error === 'aborted') {
          return;
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setPermissionDenied(true);
          setError('Microphone permission was denied. Allow microphone access in browser settings or type below.');
        } else if (event.error === 'audio-capture') {
          setError('No working microphone was detected on this device. You can type your request instead.');
        } else if (event.error === 'no-speech') {
          setError('No speech was heard. Tap the microphone to try again or type below.');
        } else if (event.error === 'language-not-supported') {
          setError('Selected language is not supported by this browser speech service. Try English or type below.');
        } else if (event.error === 'network') {
          setError('Speech service network error. Check connectivity or use typed input.');
        } else {
          setError(`Speech recognition stopped (${event.error}). Please retry or type instead.`);
        }
        setStatus('error');
        setInterimTranscript('');
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setInterimTranscript('');
        setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };

      recognitionRef.current = recognition;
      setStatus('processing');

      try {
        recognition.start();
      } catch {
        setError('Could not start microphone recognition. Please allow permissions or type instead.');
        setStatus('error');
      }
    },
    [SpeechRecognition, transcript]
  );

  const resetTranscript = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    baseTranscriptRef.current = '';
    setTranscriptState('');
    setInterimTranscript('');
    setError(null);
    setPermissionDenied(false);
    setStatus(isSupported ? 'idle' : 'unsupported');
  }, [isSupported]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  return {
    isSupported,
    status,
    transcript,
    interimTranscript,
    error,
    permissionDenied,
    startListening,
    stopListening,
    resetTranscript,
    setTranscript,
  };
}
