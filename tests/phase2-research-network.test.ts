import { afterEach, describe, expect, it, vi } from "vitest";
import { AGENTS } from "../src/data";
import { AGENT_REGISTRY, getAgentSources, getPreferredAgentSources, KNOWLEDGE_SOURCES } from "../src/agents/registry";
import { reviewEvidenceAtManager } from "../src/agents/knowledge";
import { DEFAULT_RESEARCH_SUBSCRIPTIONS, Limiter, retrieveEvidence, sanitiseResearchQuery, getAgentResearchProviders } from "../Cloudflare-worker/index.js";

afterEach(() => vi.unstubAllGlobals());

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

describe("Phase 2 — collective research network", () => {
  it("exposes only each specialist's mapped sources while preserving universal research providers", () => {
    expect(AGENTS).toHaveLength(17);
    for (const agent of AGENT_REGISTRY) {
      const mapped = getAgentSources(agent.id);
      expect(mapped.length).toBeGreaterThan(0);
      expect(mapped).toEqual(getPreferredAgentSources(agent.id));
      expect(mapped.some(source => source.id === "openalex")).toBe(true);
      expect(mapped.some(source => source.id === "crossref")).toBe(true);
      expect(agent.availableSourceIds.every(id => agent.sourceIds.includes(id))).toBe(true);
      expect(agent.availableSourceIds.every(id => !["catalog-only", "api-key-required", "api-planned", "device-local"].includes(KNOWLEDGE_SOURCES.find(source => source.id === id)?.access || ""))).toBe(true);
      expect(mapped.some(source => source.id === "brave-search")).toBe(true);
      expect(getAgentResearchProviders(agent.id)).toContain("openalex");
      expect(getAgentResearchProviders(agent.id)).toContain("crossref");
    }
    expect(getAgentResearchProviders("privacy")).toContain("nist-nvd");
    expect(getAgentResearchProviders("privacy")).not.toContain("arxiv");
    expect(getAgentResearchProviders("relationships")).toContain("pubmed");
    expect(getAgentSources().length).toBe(KNOWLEDGE_SOURCES.length);
  });

  it("redacts common direct identifiers and credentials before external research queries", () => {
    const cleaned = sanitiseResearchQuery("Research sleep health for person@example.com, call +91 98765 43210, password=secret-value; healthy sleep routine");
    expect(cleaned).not.toContain("person@example.com");
    expect(cleaned).not.toContain("98765");
    expect(cleaned).not.toContain("secret-value");
    expect(cleaned).toContain("healthy sleep routine");
  });

  it("creates a continuous research subscription for each of the 17 agents", () => {
    expect(DEFAULT_RESEARCH_SUBSCRIPTIONS).toHaveLength(17);
    expect(new Set(DEFAULT_RESEARCH_SUBSCRIPTIONS.map(([agent]) => agent)).size).toBe(17);
    expect(new Set(DEFAULT_RESEARCH_SUBSCRIPTIONS.map(([agent]) => agent)).has("privacy")).toBe(true);
  });

  it("applies a shared-window rate limit for outbound providers", async () => {
    type CounterValue = { bucket: number; count: number };
    type TransactionView = { get: (key: string) => Promise<CounterValue | null>; put: (key: string, value: CounterValue) => Promise<void> };
    const state: { v: CounterValue | null; storage: { get: (key: string) => Promise<CounterValue | null>; put: (key: string, value: CounterValue) => Promise<void>; transaction: (callback: (txn: TransactionView) => Promise<boolean>) => Promise<boolean> } } = {
      v: null,
      storage: {
        get: async () => state.v,
        put: async (_key, value) => { state.v = value; },
        transaction: async callback => callback({
          get: async () => state.v,
          put: async (_key, value) => { state.v = value; },
        }),
      },
    };
    const limiter = new Limiter(state as never);
    const first = await limiter.fetch(new Request("https://limit/?limit=1&windowMs=60000"));
    const second = await limiter.fetch(new Request("https://limit/?limit=1&windowMs=60000"));
    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
  });

  it("uses shared scholarly retrieval for any specialist, including a non-medical agent", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [{ id: "https://openalex.org/W1", title: "Research result", publication_year: 2026 }] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [{ DOI: "10.1000/example", title: ["Crossref result"], publisher: "Example Publisher", type: "journal-article" }] } });
      if (url.includes("services.nvd.nist.gov")) return json({ vulnerabilities: [] });
      return json({});
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("privacy", "Android permission security", {});
    expect(result.agent).toBe("privacy");
    expect(result.researchAccess).toBe("universal-approved-gateway");
    expect(result.sources.some(source => source.providerId === "openalex")).toBe(true);
    expect(result.sources.some(source => source.providerId === "crossref")).toBe(true);
    expect(result.mappedProviders).toContain("nist-nvd");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("retrieves specialist evidence and filters optional universal web search to approved hosts", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [] } });
      if (url.includes("api.search.brave.com/res/v1/llm/context")) return json({
        grounding: { generic: [
          { url: "https://www.who.int/news/item/example", title: "WHO health guidance", snippets: ["Official public health guidance with a dated evidence summary."] },
          { url: "https://untrusted.example/fake", title: "Unverified source", snippets: ["This host is not in the approved source list."] },
        ] },
        sources: { "https://www.who.int/news/item/example": { site_name: "World Health Organization", age: ["1 January 2026", "2026-01-01"] } },
      });
      if (url.includes("esearch.fcgi")) return json({ esearchresult: { idlist: ["12345"] } });
      if (url.includes("esummary.fcgi")) return json({ result: { "12345": { title: "Sleep health study", fulljournalname: "Medical Journal", pubdate: "2025 Jan" } } });
      if (url.includes("efetch.fcgi")) return new Response("<PubmedArticle><PMID>12345</PMID><Abstract><AbstractText>Abstract text containing relevant research findings for sleep health and evidence review.</AbstractText></Abstract></PubmedArticle>", { status: 200, headers: { "Content-Type": "application/xml" } });
      if (url.includes("europepmc")) return json({ resultList: { result: [{ pmid: "12345", title: "Europe PMC duplicate record", abstractText: "An abstract with relevant sleep research and study conclusions." }] } });
      if (url.includes("clinicaltrials.gov")) return json({ studies: [] });
      if (url.includes("api.fda.gov")) return json({ results: [] });
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("health", "sleep health", { BRAVE_SEARCH_API_KEY: "test-secret" });
    expect(result.providerStatus?.braveSearch).toBe("responded");
    expect(result.providerStatus?.braveRejectedHosts).toBe(1);
    expect(result.sources.some(source => source.publisher === "World Health Organization")).toBe(true);
    expect(result.sources.some(source => source.providerId === "pubmed" && source.directEvidence)).toBe(true);
    expect(result.sources.some(source => source.url.includes("untrusted.example"))).toBe(false);
  });

  it("does not label metadata-only findings as verified", () => {
    const review = reviewEvidenceAtManager({
      agent: "documents", query: "research", sources: [{
        id: "crossref-1", title: "A research publication", url: "https://doi.org/10.1000/example",
        publisher: "Example Publisher", retrievedAt: new Date().toISOString(), excerpt: "Bibliographic metadata only.", directEvidence: false,
      }],
    });
    expect(review.status).toBe("partially-verified");
    expect(review.reasons.some(reason => reason.includes("metadata record"))).toBe(true);
  });
});
