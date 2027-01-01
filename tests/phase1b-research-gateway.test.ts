import { afterEach, describe, expect, it, vi } from "vitest";
import { AGENTS } from "../src/data";
import { retrieveAgentKnowledge } from "../src/agents/knowledge";

afterEach(() => vi.unstubAllGlobals());

describe("Phase 1B — universal research gateway client", () => {
  it("sends every registered agent through the same authenticated research endpoint", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ agent: "documents", query: "test", sources: [] }), {
      status: 200, headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    for (const agent of AGENTS) {
      await retrieveAgentKnowledge("https://life-os.example.workers.dev/", "test-token", agent.id, "test research topic");
    }

    expect(fetchMock).toHaveBeenCalledTimes(AGENTS.length);
    for (let index = 0; index < AGENTS.length; index += 1) {
      const [url, init] = fetchMock.mock.calls[index] as unknown as [string, RequestInit];
      expect(url).toBe("https://life-os.example.workers.dev/api/knowledge/search");
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
      expect(JSON.parse(String(init.body)).agent).toBe(AGENTS[index].id);
    }
  });
});
