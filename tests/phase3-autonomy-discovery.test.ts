import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyAutonomyDiscovery,
  fetchOpportunityPage,
  getOpportunityCandidates,
  parseOpportunityAnchors,
  parseOpportunityStructuredData,
} from "../Cloudflare-worker/index.js";

afterEach(() => vi.unstubAllGlobals());

describe("Phase 3 official opportunity discovery", () => {
  it("follows redirects only when each destination remains on the approved HTTPS list", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "/youth-office" } }))
      .mockResolvedValueOnce(new Response("official youth page", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchOpportunityPage("https://www.un.org/youthaffairs/en");
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toBe("https://www.un.org/youth-office");
  });

  it("rejects an unapproved redirect before making a request to its destination", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, {
      status: 302, headers: { Location: "https://untrusted.example/opportunity" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchOpportunityPage("https://www.un.org/youthaffairs/en"))
      .rejects.toThrow(/outside the approved HTTPS source allowlist/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("stops redirect loops at the configured hop limit", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const next = Number(url.searchParams.get("hop") || "0") + 1;
      return new Response(null, { status: 302, headers: { Location: `/youth?hop=${next}` } });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchOpportunityPage("https://www.un.org/youth?hop=0"))
      .rejects.toThrow(/redirect chain is incomplete or too long/i);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("extracts opportunity anchors only when the destination is approved", () => {
    const html = [
      '<a href="https://www.un.org/youth-summit">Global Youth Leadership Summit 2027</a>',
      '<a href="https://untrusted.example/apply">Global Youth Fellowship 2027</a>',
    ].join("");
    expect(parseOpportunityAnchors(html, "https://www.un.org/youthaffairs/en")).toEqual([
      { title: "Global Youth Leadership Summit 2027", url: "https://www.un.org/youth-summit" },
    ]);
  });

  it("extracts relevant structured Event records from approved source pages", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "Event", name: "Global Youth Leadership Summit 2027",
      url: "https://www.un.org/youth-summit", description: "An international youth leadership summit.",
    })}</script>`;
    expect(parseOpportunityStructuredData(html, "https://www.un.org/youthaffairs/en")).toEqual([
      { title: "Global Youth Leadership Summit 2027", url: "https://www.un.org/youth-summit" },
    ]);
  });

  it("keeps source failures visible while preserving candidates from responding sources", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("unicef.org")) throw new Error("simulated provider outage");
      const html = url.includes("www.un.org")
        ? '<a href="https://www.un.org/youth-summit">Global Youth Leadership Summit 2027</a>'
        : "<html><body>No listing links in this fixture.</body></html>";
      return new Response(html, { status: 200, headers: { "Content-Type": "text/html" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await getOpportunityCandidates();
    expect(result.attempted).toBe(10);
    expect(result.failed).toBe(1);
    expect(result.responded).toBe(9);
    expect(result.candidates).toHaveLength(1);
    expect(result.sources.find(source => source.id === "unicef-internships")?.status).toBe("unavailable");
    expect(result.sources.find(source => source.id === "unicef-internships")?.error).toContain("simulated provider outage");
  });

  it("does not confuse source failure with a verified zero-result search", () => {
    expect(classifyAutonomyDiscovery({ attempted: 10, responded: 0, failed: 10, candidates: [] }, { scanned: 0, totalCandidates: 0 }).status).toBe("unavailable");
    expect(classifyAutonomyDiscovery({ attempted: 10, responded: 10, failed: 0, candidates: [] }, { scanned: 0, totalCandidates: 0 }).status).toBe("no-results");
    expect(classifyAutonomyDiscovery({ attempted: 10, responded: 8, failed: 2, candidates: [] }, { scanned: 0, totalCandidates: 0 }).status).toBe("partial");
  });
});
