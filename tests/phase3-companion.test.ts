import { describe, expect, it } from "vitest";
import { initial } from "../src/data";
import { buildProactiveBrief, buildProactiveConversation } from "../src/agents/proactive";
import { normaliseActivityLevel, outputActivityFromSpeechProgress } from "../src/voiceAudio";

const cloneInitial = () => structuredClone(initial);

describe("Phase 3 Companion experience", () => {
  it("keeps speech-reactive orb activity bounded for all progress positions", () => {
    for (let position = -10; position <= 110; position += 5) {
      const level = outputActivityFromSpeechProgress(position, 100);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
    }
    expect(normaliseActivityLevel(0.42)).toBe(0.42);
  });

  it("builds a daily briefing from available records without changing them", () => {
    const data = cloneInitial();
    const before = structuredClone(data.tasks);
    const brief = buildProactiveBrief(data, "2027-01-01", 1);
    expect(brief.days).toHaveLength(1);
    expect(brief.summary.length).toBeGreaterThan(0);
    expect(data.tasks).toEqual(before);
    expect(brief.limitations.join(" ")).toContain("rule-based");
  });

  it("creates supportive morning and evening prompts that require approval for changes", () => {
    const data = cloneInitial();
    const morning = buildProactiveConversation(data, "morning", new Date("2027-01-01T08:00:00"));
    const evening = buildProactiveConversation(data, "evening", new Date("2027-01-01T20:00:00"));
    expect(morning).toContain("ask one question at a time");
    expect(evening).toContain("supportive, not judgemental");
    expect(morning).toContain("Do not create, move or delete records unless I explicitly approve");
    expect(evening).toContain("ask before changing any records");
  });
});
