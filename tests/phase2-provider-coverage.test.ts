import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { AGENTS } from "../src/data";
import { AGENT_REGISTRY, KNOWLEDGE_SOURCES, getAgentSources } from "../src/agents/registry";
import { getAgentResearchProviders, retrieveEvidence } from "../Cloudflare-worker/index.js";

afterEach(() => vi.unstubAllGlobals());

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

const expectedProviders: Record<string, string[]> = {
  routine: ["openalex", "crossref"],
  study: ["openalex", "crossref", "pubmed", "europepmc", "arxiv"],
  career: ["openalex", "crossref", "arxiv"],
  health: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials", "openfda"],
  medication: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials", "openfda"],
  diet: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials", "usda-fooddata"],
  sleep: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials"],
  wellness: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials"],
  skincare: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials"],
  activity: ["openalex", "crossref", "pubmed", "europepmc", "clinicaltrials"],
  finance: ["openalex", "crossref", "rbi", "sebi"],
  relationships: ["openalex", "crossref", "pubmed", "europepmc"],
  spiritual: ["openalex", "crossref", "bible-api"],
  digital: ["openalex", "crossref"],
  market: ["openalex", "crossref", "rbi", "sebi"],
  documents: ["openalex", "crossref", "arxiv"],
  privacy: ["openalex", "crossref", "nist-nvd"],
};

const sourceIdForProvider: Record<string, string> = {
  pubmed: "ncbi",
  "usda-fooddata": "usda-fooddata",
};

const sourceById = (id: string) => KNOWLEDGE_SOURCES.find(source => source.id === (sourceIdForProvider[id] || id));

describe("Phase 2 — complete specialist source coverage", () => {
  it("keeps the application and Worker registries aligned for all 17 agents", () => {
    expect(AGENTS).toHaveLength(17);
    expect(AGENT_REGISTRY.map(agent => agent.id).sort()).toEqual(AGENTS.map(agent => agent.id).sort());
    expect(Object.keys(expectedProviders).sort()).toEqual(AGENTS.map(agent => agent.id).sort());

    for (const agent of AGENTS) {
      const expected = expectedProviders[agent.id].slice().sort();
      const workerProviders = getAgentResearchProviders(agent.id).slice().sort();
      const profile = AGENT_REGISTRY.find(item => item.id === agent.id)!;
      expect(workerProviders, `${agent.id} Worker provider map`).toEqual(expected);

      for (const provider of expected) {
        const source = sourceById(provider);
        expect(source, `${agent.id} missing source-directory record for ${provider}`).toBeDefined();
        expect(source!.agents, `${provider} must be scoped to ${agent.id}`).toContain(agent.id);
        expect(profile.sourceIds).toContain(source!.id);
        expect(getAgentSources(agent.id).some(item => item.id === source!.id)).toBe(true);
        expect(["api-connected", "public-web", "api-key-required"]).toContain(source!.access);
      }
    }
  });

  it("never promotes catalogue, optional-key, planned OAuth or device-local sources to always-available connectors", () => {
    for (const profile of AGENT_REGISTRY) {
      for (const sourceId of profile.availableSourceIds) {
        const source = sourceById(sourceId);
        expect(source, `unknown available source ${sourceId}`).toBeDefined();
        expect(["api-connected", "public-web"]).toContain(source!.access);
      }
    }
    expect(AGENT_REGISTRY.find(agent => agent.id === "diet")?.availableSourceIds).not.toContain("usda-fooddata");
    expect(AGENT_REGISTRY.find(agent => agent.id === "routine")?.availableSourceIds).not.toContain("google-calendar");
    expect(AGENT_REGISTRY.find(agent => agent.id === "digital")?.availableSourceIds).not.toContain("digital-wellbeing");
    expect(AGENT_REGISTRY.find(agent => agent.id === "privacy")?.availableSourceIds).not.toContain("brave-search");
  });

  it("keeps specialist provider scope intentional", () => {
    expect(getAgentResearchProviders("privacy")).toContain("nist-nvd");
    expect(getAgentResearchProviders("privacy")).not.toContain("arxiv");
    expect(getAgentResearchProviders("relationships")).toContain("pubmed");
    expect(getAgentResearchProviders("spiritual")).toContain("bible-api");
    expect(getAgentResearchProviders("digital")).not.toContain("digital-wellbeing");
  });
});

describe("Phase 2 — retrieval resilience and evidence accounting", () => {
  it("reports OpenAlex and Crossref failures independently without failing the whole research request", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network unavailable"); }));
    const result = await retrieveEvidence("routine", "weekly planning methods", {});

    expect(result.sources).toHaveLength(0);
    expect(result.providerStatus?.openAlex).toBe("unavailable");
    expect(result.providerStatus?.crossref).toBe("unavailable");
    expect(result.notice).toContain("No matching source records");
    expect(result.mappedProviders).toEqual(["openalex", "crossref"]);
  });

  it("deduplicates an article discovered through both OpenAlex and Crossref", async () => {
    const doi = "10.5555/lifeos-shared-record";
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [{ id: "https://openalex.org/W555", doi: `https://doi.org/${doi}`, title: "Shared test publication", publication_year: 2026 }] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [{ DOI: doi, title: ["Shared test publication"], publisher: "Test Publisher", type: "journal-article" }] } });
      throw new Error(`Unexpected provider call: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("routine", "shared test publication", {});
    expect(result.sources.filter(source => source.url === `https://doi.org/${doi}`)).toHaveLength(1);
    expect(result.sources.length).toBe(1);
  });

  it("does not call optional Brave Search when no key is configured", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [] } });
      throw new Error(`Unexpected provider call: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("routine", "planning habits", {});
    expect(result.providerStatus?.braveSearch).toBe("not-configured");
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes("api.search.brave.com"))).toBe(false);
    expect(result.mappedProviders).not.toContain("brave-search");
  });

  it("distinguishes successful official finance-page retrieval from fallback context", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [] } });
      if (url.includes("rbi.org.in")) return new Response(`<html><body>${"Reserve Bank of India official monetary policy publication context. ".repeat(5)}</body></html>`, { status: 200, headers: { "Content-Type": "text/html" } });
      if (url.includes("investor.sebi.gov.in")) return new Response(`<html><body>${"SEBI official investor education and securities market information. ".repeat(5)}</body></html>`, { status: 200, headers: { "Content-Type": "text/html" } });
      throw new Error(`Unexpected provider call: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("finance", "Indian financial education", {});
    expect(result.providerStatus?.rbi).toBe("responded");
    expect(result.providerStatus?.sebi).toBe("responded");
    expect(result.sources.some(source => source.providerId === "rbi" && source.directEvidence === false)).toBe(true);
    expect(result.sources.some(source => source.providerId === "sebi" && source.directEvidence === false)).toBe(true);
  });

  it("marks finance fallback references unavailable instead of counting them as successful provider retrieval", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [] } });
      if (url.includes("rbi.org.in") || url.includes("investor.sebi.gov.in")) throw new Error("provider offline");
      throw new Error(`Unexpected provider call: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("finance", "Indian financial education", {});
    expect(result.providerStatus?.rbi).toBe("unavailable");
    expect(result.providerStatus?.sebi).toBe("unavailable");
    expect(result.sources.filter(source => ["rbi", "sebi"].includes(source.providerId)).every(source => source.directEvidence === false)).toBe(true);
    expect(result.notice).toContain("Some approved research providers were unavailable");
  });
});

describe("Phase 2 — no new paid-AI dependency", () => {
  it("does not add vendor-specific paid model SDKs to project dependencies", () => {
    const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const dependencyNames = Object.keys({ ...packageJson.dependencies, ...packageJson.devDependencies });
    const paidModelSdkNames = ["openai", "@anthropic-ai/sdk", "@google/generative-ai", "@ai-sdk/openai", "@ai-sdk/anthropic", "cohere-ai", "replicate"];
    expect(dependencyNames.filter(name => paidModelSdkNames.includes(name))).toEqual([]);
  });
});
