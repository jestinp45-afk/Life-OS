import { describe, expect, it } from "vitest";
import { initial, AGENTS } from "../src/data";
import { classifyRequest } from "../src/brain/intent";
import { planCentralRequest, managerAgentCoverageIsValid } from "../src/brain/plan";
import { retrievePermittedRecords } from "../src/brain/retrieval";
import { coordinateAgents } from "../src/agents/collaboration";
import { buildPersonalIntelligence } from "../src/agents/intelligence";
import { assessEvidenceQuality } from "../src/brain/quality";
import { createBrainRunRecord } from "../src/brain/trace";
import { MANAGER_REGISTRY, managerCoverage, runAssistantManagers, managerDashboard } from "../src/managers";
import type { Data } from "../src/types";

describe("Phase 2A – Central Brain planning", () => {
  it("keeps the Central Brain as the coordinator for cross-domain requests", () => {
    const intent = classifyRequest("Coordinate my study deadlines, finance budget and weekly exercise plan");
    expect(intent.crossDomain).toBe(true);
    expect(intent.managerIds.length).toBeGreaterThanOrEqual(3);
    expect(intent.actionRisk).toBe("read-only");
  });

  it("honours an explicitly selected specialist without changing its identity", () => {
    expect(classifyRequest("Plan my meals", "study").primaryAgent).toBe("study");
  });

  it("creates a bounded plan and only includes data groups enabled by the user", () => {
    const data: Data = { ...structuredClone(initial), settings: { ...initial.settings, share: { ...initial.settings.share, tasks: true, study: true, health: false, money: false, personal: false, documents: false } }, tasks: [{ ...initial.tasks[0], id: "t1", title: "Revise physiology" }] };
    const plan = planCentralRequest(data, "Plan my study timetable and tasks", ["tasks", "study"]);
    expect(plan.version).toBe("2.0");
    expect(plan.permittedGroups).toEqual(expect.arrayContaining(["tasks", "study"]));
    expect(plan.permittedGroups).not.toContain("health");
    expect(plan.retrieval.records.some(item => item.title === "Revise physiology")).toBe(true);
    expect(plan.governance.some(item => item.includes("only coordinator"))).toBe(true);
  });

  it("does not select manager tasks for an unrelated casual conversation", () => {
    const intent = classifyRequest("Hello, how are you today?");
    expect(intent.managerIds).toHaveLength(0);
    expect(intent.primaryAgent).toBeNull();
    const plan = planCentralRequest(initial, "Hello, how are you today?", ["tasks", "study", "health", "money", "personal", "documents"]);
    expect(plan.permittedGroups).toHaveLength(0);
    expect(plan.retrieval.records).toHaveLength(0);
  });
});

describe("Phase 2B – Manager network and bounded retrieval", () => {
  it("assigns all 17 agents to exactly one of ten managers", () => {
    const coverage = managerCoverage();
    expect(MANAGER_REGISTRY).toHaveLength(10);
    expect(coverage.managerCount).toBe(10);
    expect(coverage.assignedAgents).toHaveLength(AGENTS.length);
    expect(coverage.unassignedAgents).toHaveLength(0);
    expect(coverage.duplicateAgents).toHaveLength(0);
    expect(managerAgentCoverageIsValid()).toBe(true);
  });

  it("runs only specialists selected by the Central Brain for a request", () => {
    const data = { ...structuredClone(initial), study: [{ id: "s-test", title: "Study deadline review", type: "assignment", done: false, due: "2000-01-01" }] } as Data;
    const cycle = runAssistantManagers(data, new Date(), ["study"]);
    const learning = cycle.reports.find(report => report.manager === "learning");
    expect(learning?.specialistIds).toEqual(["study"]);
    expect(cycle.reports.filter(report => report.manager !== "learning").every(report => report.specialistIds.length === 0)).toBe(true);
    expect(cycle.reports.flatMap(report => report.findings).every(finding => finding.agentId === "study")).toBe(true);
    expect(cycle.centralReviews.find(review => review.manager === "learning")?.status).toBe("verified");
  });

  it("does not include profile preferences or feedback when personal sharing is disabled", () => {
    const data = { ...structuredClone(initial), settings: { ...initial.settings, profile: { ...initial.settings.profile, goals: "PRIVATE_PROFILE_MARKER" } }, feedback: [{ id: "f1", rating: "not-helpful" }] } as Data;
    const intelligence = buildPersonalIntelligence(data, ["tasks"]);
    expect(intelligence.preferences).toHaveLength(0);
    expect(intelligence.feedback.total).toBe(0);
    expect(JSON.stringify(intelligence)).not.toContain("PRIVATE_PROFILE_MARKER");
  });

  it("does not expose unshared health records to a manager request", () => {
    const today = new Date().toISOString().slice(0, 10);
    const data = { ...structuredClone(initial), checkins: [{ id: "private-health", date: today, mood: 1, energy: 1, sleepHours: 4 }] } as Data;
    const cycle = runAssistantManagers(data, new Date(), ["health"], ["tasks"]);
    const health = cycle.reports.find(report => report.manager === "health-wellbeing");
    expect(health?.specialistIds).toEqual(["health"]);
    expect(health?.findings.some(finding => finding.title === "Low energy recorded")).toBe(false);
    expect(JSON.stringify(health?.findings)).not.toContain("private-health");
  });

  it("runs manager reports with an independent Central Brain replay", () => {
    const cycle = runAssistantManagers(structuredClone(initial));
    expect(cycle.reports).toHaveLength(10);
    expect(managerDashboard(cycle)).toHaveLength(10);
    expect(cycle.reports.every(report => report.specialistIds.length > 0)).toBe(true);
    expect(cycle.centralReviews.every(review => review.status === "unverified" || review.status === "verified")).toBe(true);
    expect(cycle.reports.filter(report => report.findings.length > 0).every(report => cycle.centralReviews.find(review => review.manager === report.manager)?.status === "verified")).toBe(true);
  });

  it("scans large permitted datasets but retains only a bounded relevant working set", () => {
    const tasks = Array.from({ length: 2400 }, (_, index) => ({ ...initial.tasks[0], id: `task-${index}`, title: index === 2399 ? "Prepare anatomy exam revision" : `Routine task ${index}`, due: "2026-12-31" }));
    const data = { ...structuredClone(initial), tasks, settings: { ...initial.settings, share: { ...initial.settings.share, tasks: true } } } as Data;
    const packet = retrievePermittedRecords(data, ["tasks"], "routine anatomy exam revision", { maxRecords: 5, maxCharacters: 1800 });
    expect(packet.scanned).toBe(2400);
    expect(packet.returned).toBeLessThanOrEqual(5);
    expect(packet.records[0].title).toBe("Prepare anatomy exam revision");
    expect(packet.truncated).toBe(true);
  });

  it("never indexes journals, prayers or chat history even when personal data is enabled", () => {
    const data = {
      ...structuredClone(initial),
      journal: [{ id: "j1", title: "Private journal secret", note: "do not send" }],
      prayers: [{ id: "p1", title: "Private prayer secret" }],
      chats: [{ id: "c1", content: "Private conversation secret" }],
      settings: { ...initial.settings, share: { ...initial.settings.share, personal: true } },
    } as Data;
    const packet = retrievePermittedRecords(data, ["personal"], "private secret");
    expect(JSON.stringify(packet)).not.toContain("Private journal secret");
    expect(JSON.stringify(packet)).not.toContain("Private prayer secret");
    expect(JSON.stringify(packet)).not.toContain("Private conversation secret");
  });

  it("does not mutate the data passed into the retrieval pipeline", () => {
    const data = structuredClone(initial);
    const before = JSON.stringify(data);
    retrievePermittedRecords(data, ["tasks", "study"], "exam revision");
    expect(JSON.stringify(data)).toBe(before);
  });

  it("keeps collaboration limited to the agents selected by the Central Brain", () => {
    const plan = coordinateAgents(initial, "study, career, finance and overall planning", ["tasks", "study", "personal", "money"], ["study", "career"]);
    expect(plan.participants).toEqual(["study", "career"]);
    expect(plan.participants).not.toContain("finance");
    expect(plan.participants).not.toContain("spiritual");
  });
});

describe("Phase 2C – Evidence quality and privacy-safe observability", () => {
  it("does not call duplicate source URLs independent corroboration", () => {
    const now = new Date().toISOString();
    const result = assessEvidenceQuality({ sources: [
      { id: "a", title: "Study guide", url: "https://example.org/guide#top", publisher: "Example", retrievedAt: now, publishedAt: now, excerpt: "source excerpt", directEvidence: true },
      { id: "b", title: "Study guide copy", url: "https://example.org/guide", publisher: "Example", retrievedAt: now, publishedAt: now, excerpt: "source excerpt", directEvidence: true },
    ], managerVerification: { status: "verified" }, centralVerification: { status: "verified" } });
    expect(result.duplicateSourceCount).toBe(1);
    expect(result.status).toBe("partially-verified");
    expect(result.warnings.some(warning => warning.toLowerCase().includes("duplicate"))).toBe(true);
  });

  it("keeps metadata-only evidence below verified", () => {
    const now = new Date().toISOString();
    const result = assessEvidenceQuality({ sources: [{ id: "a", title: "Paper metadata", url: "https://example.org/paper", publisher: "Example", retrievedAt: now, excerpt: "title only", directEvidence: false }], managerVerification: { status: "verified" }, centralVerification: { status: "verified" } });
    expect(result.status).toBe("partially-verified");
  });

  it("stores execution metrics without storing the user's raw prompt", () => {
    const data = { ...structuredClone(initial), settings: { ...initial.settings, share: { ...initial.settings.share, tasks: true } } } as Data;
    const plan = planCentralRequest(data, "Plan my tasks and private project codename ORCHID", ["tasks"]);
    const record = createBrainRunRecord(plan, "completed", Date.now() - 42);
    expect(record.durationMs).toBeGreaterThanOrEqual(0);
    expect(JSON.stringify(record)).not.toContain("ORCHID");
    expect(record.dataGroups).toEqual(["tasks"]);
    expect(JSON.stringify(record)).not.toContain("prompt");
  });
});
