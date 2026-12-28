import type { AgentId } from "../types";

export type EvidenceSource = { id: string; title: string; url: string; publisher: string; retrievedAt: string; excerpt: string };
export type KnowledgeResult = { agent: AgentId; query: string; sources: EvidenceSource[]; notice?: string };

/** Requests evidence from the authenticated Life-OS gateway. The gateway owns the source allowlist. */
export async function retrieveAgentKnowledge(
  baseUrl: string, token: string, agent: AgentId, query: string,
): Promise<KnowledgeResult> {
  const base = baseUrl.replace(/\/+$/, "");
  const response = await fetch(`${base}/api/knowledge/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({ agent, query: query.slice(0, 1200) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Knowledge service error (${response.status})`);
  return data as KnowledgeResult;
}
