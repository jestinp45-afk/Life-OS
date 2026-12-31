import { describe, expect, it } from "vitest";
import { normaliseActivityLevel, normaliseSpeechRms, outputActivityFromSpeechProgress, shouldStopVoiceOnBackground } from "../src/voiceAudio";

describe("Phase 4 Companion voice activity", () => {
  it("clamps Android RMS values to a safe visual range", () => {
    expect(normaliseSpeechRms(-100)).toBe(0);
    expect(normaliseSpeechRms(50)).toBe(1);
    expect(normaliseSpeechRms(Number.NaN)).toBe(0);
  });

  it("clamps activity values and tolerates invalid input", () => {
    expect(normaliseActivityLevel(-1)).toBe(0);
    expect(normaliseActivityLevel(2)).toBe(1);
    expect(normaliseActivityLevel(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("stops voice in the background unless the user explicitly allowed continuation", () => {
    expect(shouldStopVoiceOnBackground(true, false)).toBe(true);
    expect(shouldStopVoiceOnBackground(true, true)).toBe(false);
    expect(shouldStopVoiceOnBackground(false, false)).toBe(false);
  });

  it("produces a bounded response animation envelope from speech progress", () => {
    expect(outputActivityFromSpeechProgress(0, 0)).toBe(0.35);
    expect(outputActivityFromSpeechProgress(5, 10)).toBeCloseTo(0.82, 2);
    expect(outputActivityFromSpeechProgress(10, 10)).toBeCloseTo(0.32, 2);
    expect(outputActivityFromSpeechProgress(100, 10)).toBeCloseTo(0.32, 2);
  });
});
