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
