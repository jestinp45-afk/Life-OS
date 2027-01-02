import { describe, expect, it } from "vitest";
import { parseVoiceControlCommand, shouldAcceptVoiceInterruption } from "../src/voiceAudio";
import { createMemory, upsertMemory } from "../src/memory";
import { NAV } from "../src/data";

describe("Phase 4 voice control and interruption safety", () => {
  it("recognises explicit local stop, pause and resume commands", () => {
    expect(parseVoiceControlCommand("Stop! ")).toBe("stop");
    expect(parseVoiceControlCommand("pause listening")).toBe("pause");
    expect(parseVoiceControlCommand("Continue voice.")).toBe("resume");
  });

  it("does not intercept ordinary sentences containing control words", () => {
    expect(parseVoiceControlCommand("I need to stop by the shop")).toBeNull();
    expect(parseVoiceControlCommand("Please wait for my message")).toBeNull();
  });

  it("requires confident non-echo speech before interrupting assistant playback", () => {
    expect(shouldAcceptVoiceInterruption("stop", "I can help you stop now", 0.9)).toBe(false);
    expect(shouldAcceptVoiceInterruption("Can you pause that", "Here is your summary", 0.21)).toBe(false);
    expect(shouldAcceptVoiceInterruption("Can you pause that", "Here is your summary")).toBe(false);
    expect(shouldAcceptVoiceInterruption("hello", "Here is your summary", 0.98)).toBe(false);
    expect(shouldAcceptVoiceInterruption("Can you pause that", "Here is your summary", 0.82)).toBe(true);
    expect(shouldAcceptVoiceInterruption("Stop", "Here is your summary", 0.62)).toBe(true);
    expect(shouldAcceptVoiceInterruption("Stop speaking please", "Here is your summary", 0.92)).toBe(true);
  });
});

describe("Phase 4 local memory deduplication", () => {
  it("updates a normalised exact duplicate without changing its identity", () => {
    const original = createMemory("Prefers early-morning study", "preference", "private");
    const result = upsertMemory([original], createMemory("PREFERS early morning study!", "preference", "private"));
    expect(result.updatedExisting).toBe(true);
    expect(result.memories).toHaveLength(1);
    expect(result.memories[0].id).toBe(original.id);
    expect(result.memories[0].updatedAt).toBeTruthy();
  });

  it("keeps sensitive memories local when a duplicate is updated", () => {
    const original = createMemory("Private health detail", "other", "private", { sensitive: true });
    const result = upsertMemory([original], createMemory("Private health detail", "other", "shareable"));
    expect(result.memories).toHaveLength(1);
    expect(result.memories[0].sensitive).toBe(true);
    expect(result.memories[0].allowRemoteUse).toBe(false);
  });

  it("keeps separate categories distinct and exposes only three primary destinations", () => {
    const original = createMemory("Study in the morning", "routine", "private");
    const result = upsertMemory([original], createMemory("Study in the morning", "preference", "private"));
    expect(result.memories).toHaveLength(2);
    expect(NAV.map(([, label]) => label)).toEqual(["AI Companion", "My Life", "Settings"]);
  });
});
