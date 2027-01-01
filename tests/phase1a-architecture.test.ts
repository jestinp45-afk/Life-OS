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

  it("makes the approved source catalogue available to every specialist", () => {
    expect(AGENT_REGISTRY).toHaveLength(17);
    for (const agent of AGENT_REGISTRY) {
      expect(agent.availableSourceIds).toHaveLength(KNOWLEDGE_SOURCES.length);
      expect(getAgentSources(agent.id)).toHaveLength(KNOWLEDGE_SOURCES.length);
      expect(getPreferredAgentSources(agent.id).length).toBeGreaterThan(0);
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
