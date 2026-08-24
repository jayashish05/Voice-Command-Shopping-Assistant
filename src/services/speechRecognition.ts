import type { LocaleCode } from '../types';

interface BrowserRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface BrowserRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: BrowserRecognitionEvent) => void) | null;
  onerror: ((event: BrowserRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

export function isSpeechRecognitionSupported() {
  const browserWindow = window as SpeechRecognitionWindow;
  return Boolean(browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition);
}

export interface RecognitionCallbacks {
  onStart: () => void;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export function startRecognition(locale: LocaleCode, callbacks: RecognitionCallbacks) {
  const browserWindow = window as SpeechRecognitionWindow;
  const Constructor = browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition;
  if (!Constructor) throw new Error('Voice recognition is not supported in this browser.');

  const recognition = new Constructor();
  recognition.lang = locale;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.onstart = callbacks.onStart;
  recognition.onresult = (event) => {
    const transcript = Array.from({ length: event.results.length }, (_, index) => event.results[index][0]?.transcript ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const lastResult = event.results[event.results.length - 1];
    callbacks.onTranscript(transcript, Boolean(lastResult?.isFinal));
  };
  recognition.onerror = (event) => {
    const messages: Record<string, string> = {
      'not-allowed': 'Microphone access was blocked. You can type a command instead.',
      'no-speech': 'I did not hear anything. Try speaking again.',
      network: 'Voice recognition is unavailable right now. Check your connection.',
    };
    callbacks.onError(messages[event.error] ?? 'Voice recognition stopped unexpectedly.');
  };
  recognition.onend = callbacks.onEnd;
  recognition.start();
  return { stop: () => recognition.stop(), abort: () => recognition.abort() };
}
