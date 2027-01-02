import { afterEach, describe, expect, it, vi } from "vitest";
import { AGENTS } from "../src/data";
import { AGENT_REGISTRY, getAgentSources, getPreferredAgentSources } from "../src/agents/registry";
import { getAgentResearchProviders, independentlyVerifySources, retrieveEvidence } from "../Cloudflare-worker/index.js";

afterEach(() => vi.unstubAllGlobals());

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

describe("Phase 1 — mapped research and readable evidence", () => {
  it("maps OpenAlex and Crossref to every one of the 17 agents", () => {
    expect(AGENTS).toHaveLength(17);
    for (const agent of AGENT_REGISTRY) {
      expect(getAgentSources(agent.id)).toEqual(getPreferredAgentSources(agent.id));
      expect(getAgentSources(agent.id).map(source => source.id)).toContain("openalex");
      expect(getAgentSources(agent.id).map(source => source.id)).toContain("crossref");
      expect(getAgentResearchProviders(agent.id)).toContain("openalex");
      expect(getAgentResearchProviders(agent.id)).toContain("crossref");
      expect(agent.availableSourceIds.every(id => agent.sourceIds.includes(id))).toBe(true);
      expect(agent.availableSourceIds.every(id => !["catalog-only", "api-key-required", "api-planned", "device-local"].includes(getAgentSources(agent.id).find(source => source.id === id)?.access || ""))).toBe(true);
    }
  });

  it("keeps specialist providers correctly scoped", () => {
    expect(getAgentResearchProviders("privacy")).toContain("nist-nvd");
    expect(getAgentResearchProviders("privacy")).not.toContain("arxiv");
    expect(getAgentResearchProviders("relationships")).toContain("pubmed");
    expect(getAgentResearchProviders("spiritual")).toContain("bible-api");
    expect(getAgentSources("digital").some(source => source.id === "digital-wellbeing" && source.access === "device-local")).toBe(true);
    expect(getAgentResearchProviders("digital")).not.toContain("digital-wellbeing");
  });

  it("follows redirects only when every destination host is explicitly approved", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url === "https://doi.org/10.1000/approved") {
        return new Response(null, { status: 302, headers: { Location: "https://www.nature.com/articles/approved" } });
      }
      if (url === "https://www.nature.com/articles/approved") {
        return new Response("<html><head><title>Approved Publisher Article</title></head><body>This article contains verified research evidence about the tested intervention and outcome measures.</body></html>", { status: 200, headers: { "Content-Type": "text/html" } });
      }
      if (url === "https://doi.org/10.1000/untrusted") {
        return new Response(null, { status: 302, headers: { Location: "https://untrusted.example/redirect" } });
      }
      throw new Error(`Unexpected fetch destination: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await independentlyVerifySources([
      { title: "Approved Publisher Article", url: "https://doi.org/10.1000/approved", excerpt: "verified research evidence tested intervention outcome measures" },
      { title: "Untrusted Redirect Article", url: "https://doi.org/10.1000/untrusted", excerpt: "redirect evidence" },
    ]);
    expect(result[0].accessible).toBe(true);
    expect(result[0].finalUrl).toBe("https://www.nature.com/articles/approved");
    expect(result[1].accessible).toBe(false);
    expect(result[1].note).toContain("outside the approved HTTPS host allowlist");
    expect(calls.some(url => url.includes("untrusted.example"))).toBe(false);
  });

  it("retrieves readable Europe PMC open-access full text when a PMCID is available", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("api.openalex.org")) return json({ results: [] });
      if (url.includes("api.crossref.org")) return json({ message: { items: [] } });
      if (url.includes("esearch.fcgi")) return json({ esearchresult: { idlist: [] } });
      if (url.includes("europepmc/webservices/rest/search")) return json({ resultList: { result: [{
        pmcid: "PMC1234567", pmid: "123456", isOpenAccess: "Y", title: "Accessible full text article",
        abstractText: "This is a test abstract for the accessible article.", firstPublicationDate: "2026-02-01", journalTitle: "Test Journal",
      }] } });
      if (url.includes("PMC1234567/fullTextXML")) return new Response(
        "<article><front><article-meta><title-group><article-title>Accessible full text article</article-title></title-group></article-meta></front><body><sec><p>The full text contains a substantive study finding about an evidence-based intervention and the measured outcome for participants.</p><p>The second paragraph describes the methods and limitations of the published research and clarifies the study population.</p></sec></body></article>",
        { status: 200, headers: { "Content-Type": "application/xml" } },
      );
      return json({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await retrieveEvidence("health", "research on the intervention", {});
    const article = result.sources.find(source => source.providerId === "europepmc");
    expect(article).toBeDefined();
    expect(article?.directEvidence).toBe(true);
    expect(article?.evidenceType).toBe("open-access-full-text-extract");
    expect(article?.excerpt).toContain("substantive study finding");
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes("PMC1234567/fullTextXML"))).toBe(true);
  });
});
