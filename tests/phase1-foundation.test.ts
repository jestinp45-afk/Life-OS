import { describe, expect, it } from "vitest";
import { AGENTS, initial } from "../src/data";
import { AGENT_REGISTRY, KNOWLEDGE_SOURCES, getAgentSources, getPreferredAgentSources } from "../src/agents/registry";
import { MANAGER_REGISTRY, managerCoverage } from "../src/managers/registry";
import { managerAgentCoverageIsValid, planCentralRequest } from "../src/brain/plan";

describe("Phase 1 foundation", () => {
  it("preserves ten managers and assigns all seventeen agents exactly once", () => {
    const coverage = managerCoverage();
    expect(MANAGER_REGISTRY).toHaveLength(10);
    expect(AGENTS).toHaveLength(17);
    expect(coverage.assignedAgents).toHaveLength(17);
    expect(coverage.unassignedAgents).toEqual([]);
    expect(coverage.duplicateAgents).toEqual([]);
    expect(managerAgentCoverageIsValid()).toBe(true);
  });

  it("gives every specialist access to the complete approved source directory", () => {
    expect(AGENT_REGISTRY).toHaveLength(17);
    for (const agent of AGENT_REGISTRY) {
      expect(agent.availableSourceIds).toHaveLength(KNOWLEDGE_SOURCES.length);
      expect(getAgentSources(agent.id)).toHaveLength(KNOWLEDGE_SOURCES.length);
      expect(getPreferredAgentSources(agent.id).length).toBeGreaterThan(0);
    }
  });

  it("marks all ten managers as continuous-research capable without claiming a live scan", () => {
    expect(MANAGER_REGISTRY.every(manager => manager.researchMode === "continuous")).toBe(true);
    const cycle = planCentralRequest(initial, "Research current guidance about sleep quality", ["health"]);
    expect(cycle.selectedAgents).toContain("sleep");
    expect(cycle.subtasks.some(task => task.output === "external-evidence")).toBe(true);
    const openTopic = planCentralRequest(initial, "Research the latest advances in quantum computing", []);
    expect(openTopic.selectedAgents).toContain("documents");
    expect(openTopic.selectedManagers).toContain("documents-research");
    expect(openTopic.subtasks.some(task => task.output === "external-evidence")).toBe(true);
  });

  it("keeps cloud research separate from personal sharing scopes", () => {
    expect(initial.settings.share).toEqual({ tasks: false, study: false, health: false, money: false, personal: false, documents: false });
    expect(initial.settings.digitalWellbeingShare).toBe(false);
    expect(initial.autonomyPreferences?.enabled).toBe(false);
    expect(initial.settings.continuousResearchEnabled).toBe(true);
  });
});
