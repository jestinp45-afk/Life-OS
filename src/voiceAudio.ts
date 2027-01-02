/** Voice input helpers shared by the Companion UI and native bridge. */
export type VoiceAudioCapabilities = {
  platform: string;
  recognizerAvailable: boolean;
  echoCancellerAvailable: boolean;
  noiseSuppressorAvailable: boolean;
  automaticGainControlAvailable: boolean;
  captureLevelMeter: "native-rms" | "speech-activity-estimate" | "unavailable";
  processingOwner: "android-speech-service" | "browser" | "unavailable";
  note: string;
};

/** Android SpeechRecognizer reports a relative RMS dB value, not a calibrated SPL. */
export function normaliseSpeechRms(rmsDb: number): number {
  if (!Number.isFinite(rmsDb)) return 0;
  return Math.max(0, Math.min(1, (rmsDb + 2) / 14));
}

export function normaliseActivityLevel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function shouldStopVoiceOnBackground(voiceActive: boolean, allowBackground: boolean): boolean {
  return voiceActive && !allowBackground;
}

export function outputActivityFromSpeechProgress(position: number, textLength: number): number {
  if (textLength <= 0) return 0.35;
  const progress = Math.max(0, Math.min(1, position / textLength));
  // A gentle non-linear envelope follows TTS range callbacks without claiming to
  // be an acoustic microphone on the speaker output.
  return 0.32 + Math.sin(progress * Math.PI) * 0.5;
}


export type VoiceControlCommand = "stop" | "pause" | "resume";

/** Exact, local voice controls. Longer natural-language sentences remain normal requests. */
export function parseVoiceControlCommand(value: string): VoiceControlCommand | null {
  const command = String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[.!?,;:]+/g, " ").replace(/\s+/g, " ").trim();
  if (/^(stop|stop listening|end voice|end voice session|end voice conversation|goodbye voice)$/.test(command)) return "stop";
  if (/^(pause|pause listening|pause voice|wait)$/.test(command)) return "pause";
  if (/^(resume|resume listening|continue listening|continue voice)$/.test(command)) return "resume";
  return null;
}

/**
 * TTS is not cut off by a raw sound/VAD event. During playback, accept an interruption
 * only when the recognizer returns a confident transcript that is not simply echoing
 * words in the assistant's current output. Missing confidence is treated conservatively.
 */
export function shouldAcceptVoiceInterruption(transcript: string, assistantOutput: string, confidence?: number): boolean {
  const value = String(transcript || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  if (!value) return false;
  if (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0.5) return false;
  const outputWords = new Set(String(assistantOutput || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(word => word.length >= 3));
  const words = value.split(/\s+/).filter(word => word.length >= 3);
  if (words.length && words.every(word => outputWords.has(word))) return false;
  // A single confidently recognised ambient word should not cut TTS. Explicit
  // stop/pause commands remain responsive; ordinary interruptions need a
  // stronger recogniser score and at least two meaningful words.
  if (/^(stop|stop listening|end voice|end voice session|pause|pause listening|pause voice|wait|resume|resume listening)$/i.test(value)) return true;
  return confidence >= 0.75 && words.length >= 2;
}
