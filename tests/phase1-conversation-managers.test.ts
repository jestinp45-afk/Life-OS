import { describe, expect, it } from "vitest";
import { initial, AGENTS } from "../src/data";
import { today } from "../src/dates";
import { runAssistantManagers, buildOpeningBrief, managerDashboard } from "../src/managers";
import { reviewEvidenceAtManager } from "../src/agents/knowledge";

describe("Phase 1 conversation-first intelligence", () => {
  it("coordinates the four managers using all existing specialist agents", () => {
    const cycle = runAssistantManagers(initial);
    expect(cycle.reports.map(report => report.manager)).toEqual([
      "daily-life", "information", "communication", "progress-finance",
    ]);
    const coordinated = new Set(cycle.reports.flatMap(report => report.specialistIds));
    expect(coordinated.size).toBe(AGENTS.length);
    expect([...coordinated].sort()).toEqual(AGENTS.map(agent => agent.id).sort());
    expect(managerDashboard(cycle)).toHaveLength(4);
  });

  it("does not call unconfigured external research verified", () => {
    const cycle = runAssistantManagers(initial);
    for (const report of cycle.reports.filter(item => item.externalResearch.status === "requires-online-connector")) {
      expect(report.externalResearch.note).toMatch(/require|requires/i);
    }
  });

  it("creates a natural opening welcome from saved life context", () => {
    const data = structuredClone(initial);
    data.settings.name = "Alex";
    data.tasks = [{ id: "call-family", title: "Call my father", area: "Relationships", due: today(), time: "20:00", priority: "high", done: false, repeat: "None", remind: true }];
    data.medications = [{ id: "medicine", name: "Prescribed medicine", time: "08:00", active: true, instruction: "As prescribed" }];
    const brief = buildOpeningBrief(data, runAssistantManagers(data));
    expect(brief).toContain("Welcome back, Alex");
    expect(brief).toContain("Call my father");
    expect(brief).toContain("medication reminder");
    expect(brief).toContain("speak naturally");
  });

  it("never treats a source-free external result as verified", () => {
    const result = reviewEvidenceAtManager({ agent: "study", query: "scholarship", sources: [] });
    expect(result.status).toBe("unverified");
    expect(result.reasons.join(" ")).toMatch(/No source evidence/i);
  });

  it("marks metadata-only evidence as partially verified", () => {
    const now = new Date().toISOString();
    const result = reviewEvidenceAtManager({
      agent: "study", query: "study program", sources: [{
        id: "one", title: "Program announcement", url: "https://example.org/program",
        publisher: "Example Organisation", retrievedAt: now, excerpt: "Program dates and eligibility", directEvidence: false,
      }],
    });
    expect(result.status).toBe("partially-verified");
  });
});
