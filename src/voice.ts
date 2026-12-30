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

type SpeechAlternativeLike = { transcript: string };
type SpeechResultLike = { isFinal?: boolean; 0?: SpeechAlternativeLike };
type SpeechEventLike = { resultIndex: number; results: ArrayLike<SpeechResultLike> };
type RecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type RecognitionConstructor = new () => RecognitionLike;

export type VoiceSessionHandlers = {
  onText: (text: string, detectedLanguage: string) => void;
  onSpeechStart?: () => void;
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
      onText: (text, isFinal) => {
        if (stopped) return;
        if (!isFinal) {
          if (text && text !== lastPartial) { lastPartial = text; handlers.onSpeechStart?.(); }
          return;
        }
        const value = text.trim();
        lastPartial = "";
        if (!value) return;
        if (/^(auto|auto detect)$/i.test(preferredLanguage.trim())) detected = detectSpeechLanguage(value, detected);
        handlers.onLanguage?.(detected);
        handlers.onText(value, detected);
      },
      onSpeechStart: () => handlers.onSpeechStart?.(),
      onError: (message, fatal) => {
        if (stopped) return;
        handlers.onError(message);
        if (fatal) { stopped = true; nativeStop?.(); handlers.onEnd?.(); }
      },
    }).then(stop => { if (stopped) stop(); else nativeStop = stop; }).catch(error => { if (!stopped) handlers.onError(error instanceof Error ? error.message : "Android speech recognition failed."); });
    return () => { if (stopped) return; stopped = true; nativeStop?.(); handlers.onEnd?.(); };
  }

  const w = window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) {
    handlers.onError("Speech recognition is unavailable in this browser. Use a supported Android speech service or type your message.");
    return () => {};
  }
  let stopped = false, starting = false;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let turnTimer: ReturnType<typeof setTimeout> | undefined;
  let pending = "";
  let detected = resolveSpeechLanguage(preferredLanguage, navigator.language);
  const automatic = /^(auto|auto detect)$/i.test(preferredLanguage.trim());
  let recognition: RecognitionLike | null = null;
  const clearTurn = () => { if (turnTimer) clearTimeout(turnTimer); turnTimer = undefined; };
  const finishTurn = () => { clearTurn(); const text = pending.trim(); pending = ""; if (text && !stopped) handlers.onText(text, detected); };
  const begin = () => {
    if (stopped || starting) return;
    starting = true;
    const current = new Recognition(); recognition = current; current.lang = detected;
    current.continuous = true; current.interimResults = true; current.maxAlternatives = 1;
    current.onspeechstart = () => handlers.onSpeechStart?.();
    current.onspeechend = () => { if (pending.trim()) { clearTurn(); turnTimer = setTimeout(finishTurn, silenceMs); } };
    current.onresult = event => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]; const phrase = result?.[0]?.transcript || "";
        if (result?.isFinal) pending += `${phrase} `; else interim += phrase;
      }
      const sample = `${pending} ${interim}`.trim();
      if (automatic && sample) { const nextLanguage = detectSpeechLanguage(sample, detected); if (nextLanguage !== detected) { detected = nextLanguage; handlers.onLanguage?.(detected); } }
      if (pending.trim()) { clearTurn(); turnTimer = setTimeout(finishTurn, silenceMs); }
    };
    current.onerror = event => {
      if (stopped) return;
      if (event?.error === "not-allowed" || event?.error === "service-not-allowed") { stopped = true; handlers.onError("Microphone permission was denied. Allow microphone access in Settings and retry."); }
      else if (event?.error !== "no-speech" && event?.error !== "aborted") handlers.onError(`Voice recognition issue: ${event?.error || "unknown error"}. Reconnecting…`);
    };
    current.onend = () => { starting = false; if (pending.trim()) finishTurn(); if (!stopped) restartTimer = setTimeout(begin, 300); else handlers.onEnd?.(); };
    try { current.start(); } catch { starting = false; if (!stopped) restartTimer = setTimeout(begin, 700); }
  };
  begin();
  return () => { if (stopped) return; stopped = true; clearTurn(); if (restartTimer) clearTimeout(restartTimer); try { recognition?.stop(); } catch { /* already stopped */ } handlers.onEnd?.(); };
}

export function startVoiceCapture(onText: (text: string) => void, onError: (message: string) => void, onEnd: () => void, preferredLanguage?: string): () => void {
  let stop = () => {};
  stop = startVoiceSession({ onText: text => { onText(text); stop(); }, onError, onEnd }, preferredLanguage, 500);
  return stop;
}
