import { describe, expect, it } from "vitest";
import { AGENTS, initial } from "../src/data";
import { AGENT_REGISTRY, KNOWLEDGE_SOURCES, getAgentSources, getPreferredAgentSources } from "../src/agents/registry";
import { MANAGER_REGISTRY, managerCoverage } from "../src/managers/registry";
import { managerAgentCoverageIsValid, planCentralRequest } from "../src/brain/plan";

describe("Phase 1A — Central Brain and workforce architecture", () => {
  it("keeps ten managers and assigns all seventeen agents exactly once", () => {
    const coverage = managerCoverage();
    expect(MANAGER_REGISTRY).toHaveLength(10);
    expect(AGENTS).toHaveLength(17);
    expect(coverage.assignedAgents).toHaveLength(17);
    expect(coverage.unassignedAgents).toEqual([]);
    expect(coverage.duplicateAgents).toEqual([]);
    expect(managerAgentCoverageIsValid()).toBe(true);
  });

  it("maps relevant sources and distinguishes active providers from references", () => {
    expect(AGENT_REGISTRY).toHaveLength(17);
    for (const agent of AGENT_REGISTRY) {
      expect(agent.availableSourceIds.every(id => agent.sourceIds.includes(id))).toBe(true);
      expect(agent.availableSourceIds.every(id => !["catalog-only", "api-key-required", "api-planned", "device-local"].includes(KNOWLEDGE_SOURCES.find(source => source.id === id)?.access || ""))).toBe(true);
      expect(getAgentSources(agent.id)).toEqual(getPreferredAgentSources(agent.id));
      expect(getAgentSources(agent.id).map(source => source.id)).toContain("openalex");
      expect(getAgentSources(agent.id).map(source => source.id)).toContain("crossref");
    }
  });

  it("routes an arbitrary current-information request through the research manager", () => {
    const plan = planCentralRequest(initial, "Research the latest advances in quantum computing", []);
    expect(plan.selectedAgents).toContain("documents");
    expect(plan.selectedManagers).toContain("documents-research");
    expect(plan.subtasks.some(task => task.output === "external-evidence")).toBe(true);
  });

  it("marks each manager as supporting continuous research", () => {
    expect(MANAGER_REGISTRY.every(manager => manager.researchMode === "continuous")).toBe(true);
  });
});
