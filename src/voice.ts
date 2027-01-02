import { Capacitor } from "@capacitor/core";
import { startNativeSpeechRecognition } from "./nativeRuntime";

export function resolveSpeechLanguage(preferredLanguage?: string, deviceLanguage?: string): string {
  const language = String(preferredLanguage || "").trim().toLowerCase();
  const languageMap: Record<string, string> = {
    english: "en-IN", malayalam: "ml-IN", hindi: "hi-IN", tamil: "ta-IN",
    arabic: "ar-SA", spanish: "es-ES", french: "fr-FR", german: "de-DE",
    "auto detect": deviceLanguage || "en-IN", auto: deviceLanguage || "en-IN",
  };
  return languageMap[language] || (language.includes("-") ? language : deviceLanguage || "en-IN");
}

export function detectSpeechLanguage(text: string, fallback = "en-IN"): string {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  return fallback;
}

type SpeechAlternativeLike = { transcript: string; confidence?: number };
type SpeechResultLike = { isFinal?: boolean; 0?: SpeechAlternativeLike };
type SpeechEventLike = { resultIndex: number; results: ArrayLike<SpeechResultLike> };
type RecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onsoundstart: (() => void) | null;
  onsoundend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type RecognitionConstructor = new () => RecognitionLike;

export type VoiceSessionHandlers = {
  onText: (text: string, detectedLanguage: string, confidence?: number) => void;
  onPartialText?: (text: string, detectedLanguage: string) => void;
  onSpeechStart?: () => void;
  onAudioLevel?: (level: number) => void;
  onLanguage?: (language: string) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
};

/** Native SpeechRecognizer is preferred on Android; browser recognition is a fallback elsewhere. */
export function startVoiceSession(handlers: VoiceSessionHandlers, preferredLanguage = "Auto detect", silenceMs = 1050): () => void {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    let stopped = false;
    let nativeStop: (() => void) | null = null;
    let pending = "";
    let lastPartial = "";
    let detected = resolveSpeechLanguage(preferredLanguage, navigator.language);
    startNativeSpeechRecognition(detected, {
      onText: (text, isFinal, confidence) => {
        if (stopped) return;
        if (!isFinal) {
          if (text && text !== lastPartial) { lastPartial = text; handlers.onSpeechStart?.(); }
          if (text) handlers.onPartialText?.(text, detected);
          return;
        }
        const value = text.trim();
        lastPartial = "";
        handlers.onPartialText?.("", detected);
        if (!value) return;
        if (/^(auto|auto detect)$/i.test(preferredLanguage.trim())) detected = detectSpeechLanguage(value, detected);
        handlers.onLanguage?.(detected);
        handlers.onText(value, detected, confidence);
      },
      onSpeechStart: () => { handlers.onSpeechStart?.(); handlers.onAudioLevel?.(0.72); },
      onAudioLevel: level => handlers.onAudioLevel?.(level),
      onSessionStopped: () => {
        if (stopped) return;
        stopped = true;
        nativeStop?.();
        handlers.onAudioLevel?.(0);
        handlers.onEnd?.();
      },
      onError: (message, fatal) => {
        if (stopped) return;
        handlers.onError(message);
        if (fatal) { stopped = true; nativeStop?.(); handlers.onAudioLevel?.(0); handlers.onEnd?.(); }
      },
    }).then(stop => { if (stopped) stop(); else nativeStop = stop; }).catch(error => {
      if (stopped) return;
      stopped = true;
      handlers.onAudioLevel?.(0);
      handlers.onError(error instanceof Error ? error.message : "Android speech recognition failed.");
      handlers.onEnd?.();
    });
    return () => { if (stopped) return; stopped = true; nativeStop?.(); handlers.onEnd?.(); };
  }

  const w = window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) {
    handlers.onAudioLevel?.(0);
    handlers.onError("Speech recognition is unavailable in this browser. Use a supported Android speech service or type your message.");
    handlers.onEnd?.();
    return () => {};
  }
  let stopped = false, starting = false, endNotified = false;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let turnTimer: ReturnType<typeof setTimeout> | undefined;
  let pending = "";
  let pendingConfidence: number | undefined;
  let detected = resolveSpeechLanguage(preferredLanguage, navigator.language);
  const automatic = /^(auto|auto detect)$/i.test(preferredLanguage.trim());
  let recognition: RecognitionLike | null = null;
  const clearTurn = () => { if (turnTimer) clearTimeout(turnTimer); turnTimer = undefined; };
  const clearRestart = () => { if (restartTimer) clearTimeout(restartTimer); restartTimer = undefined; };
  const notifyEnd = () => {
    if (endNotified) return;
    endNotified = true;
    handlers.onEnd?.();
  };
  const stopLifecycle = () => {
    if (!stopped) stopped = true;
    clearTurn();
    clearRestart();
    handlers.onAudioLevel?.(0);
    try { recognition?.abort(); } catch { /* recognizer may already have ended */ }
    notifyEnd();
  };
  const finishTurn = () => {
    clearTurn();
    const text = pending.trim();
    const confidence = pendingConfidence;
    pending = "";
    pendingConfidence = undefined;
    handlers.onPartialText?.("", detected);
    handlers.onAudioLevel?.(0);
    if (text && !stopped && (confidence === undefined || confidence >= 0.25)) handlers.onText(text, detected, confidence);
  };
  const begin = () => {
    if (stopped || starting) return;
    starting = true;
    const current = new Recognition();
    recognition = current;
    current.lang = detected;
    current.continuous = true;
    current.interimResults = true;
    current.maxAlternatives = 1;
    current.onspeechstart = () => { handlers.onSpeechStart?.(); handlers.onAudioLevel?.(0.72); };
    current.onspeechend = () => {
      handlers.onAudioLevel?.(0);
      if (pending.trim()) { clearTurn(); turnTimer = setTimeout(finishTurn, silenceMs); }
    };
    current.onsoundstart = () => handlers.onAudioLevel?.(0.48);
    current.onsoundend = () => handlers.onAudioLevel?.(0);
    current.onresult = event => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const phrase = result?.[0]?.transcript || "";
        if (result?.isFinal) { pending += `${phrase} `; if (typeof result?.[0]?.confidence === "number") pendingConfidence = result[0].confidence; } else interim += phrase;
      }
      const sample = `${pending} ${interim}`.trim();
      if (automatic && sample) {
        const nextLanguage = detectSpeechLanguage(sample, detected);
        if (nextLanguage !== detected) { detected = nextLanguage; handlers.onLanguage?.(detected); }
      }
      handlers.onPartialText?.(sample, detected);
      if (pending.trim()) { clearTurn(); turnTimer = setTimeout(finishTurn, silenceMs); }
    };
    current.onerror = event => {
      if (stopped) return;
      if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
        stopLifecycle();
        handlers.onError("Microphone permission was denied. Allow microphone access in Settings and retry.");
      } else if (event?.error !== "no-speech" && event?.error !== "aborted") {
        handlers.onAudioLevel?.(0);
        handlers.onError(`Voice recognition issue: ${event?.error || "unknown error"}. Reconnecting…`);
      }
    };
    current.onend = () => {
      starting = false;
      if (pending.trim() && !stopped) finishTurn();
      if (!stopped) restartTimer = setTimeout(begin, 300);
      else notifyEnd();
    };
    try { current.start(); }
    catch {
      starting = false;
      if (!stopped) restartTimer = setTimeout(begin, 700);
    }
  };
  begin();
  return () => {
    if (stopped) return;
    stopped = true;
    clearTurn();
    clearRestart();
    handlers.onAudioLevel?.(0);
    try { recognition?.stop(); } catch { /* recognition may already be stopped */ }
    notifyEnd();
  };
}

export function startVoiceCapture(onText: (text: string) => void, onError: (message: string) => void, onEnd: () => void, preferredLanguage?: string): () => void {
  let stop = () => {};
  stop = startVoiceSession({ onText: text => { onText(text); stop(); }, onError, onEnd }, preferredLanguage, 500);
  return stop;
}
