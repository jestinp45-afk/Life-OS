import type { AgentId } from "./types";
import type { KnowledgeResult, EvidenceSource } from "./agents/knowledge";

export type SharedKnowledgeItem = {
  id: string;
  agent_id: AgentId;
  topic: string;
  title: string;
  url: string;
  publisher: string;
  excerpt: string;
  published_at?: string | null;
  updated_at?: string | null;
  retrieved_at: string;
  evidence_type?: string;
  verification_status?: string;
  cross_check_status?: string;
  checked_at?: string;
};

function workerBase() {
  const value = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.trim();
  if (!value) throw new Error("No AI Worker URL was configured in this build.");
  return value.replace(/\/+$/, "");
}

async function request<T>(token: string, body: Record<string, unknown>): Promise<T> {
  if (!token) throw new Error("Sign in before using shared cloud knowledge.");
  const response = await fetch(`${workerBase()}/api/knowledge/shared`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Shared knowledge service returned ${response.status}.`);
  return payload as T;
}

/**
 * Publish only retrieved public-source metadata into this signed-in user's shared workspace.
 * The caller's raw prompt, local records, personal profile and conversation are never sent.
 */
export async function publishAgentKnowledge(token: string, result: KnowledgeResult): Promise<{ saved: number }> {
  if (!result.sources?.length) return { saved: 0 };
  const payload = await request<{ saved: number }>(token, {
    action: "publish",
    agent: result.agent,
    topic: `${result.agent} research`,
    sources: result.sources.slice(0, 8).map((source: EvidenceSource) => ({
      id: source.id,
      title: source.title,
      url: source.url,
      publisher: source.publisher,
      excerpt: source.excerpt,
      publishedAt: source.publishedAt,
      updatedAt: source.updatedAt,
      retrievedAt: source.retrievedAt,
      evidenceType: source.evidenceType || "metadata",
      providerId: source.providerId || "unknown",
      agentId: source.agentId || result.agent,
      directEvidence: source.directEvidence === true,
    })),
  });
  return { saved: Math.max(0, Number(payload.saved) || 0) };
}

/** Retrieves only the current account's shared research, never another user's workspace. */
export async function searchSharedKnowledge(token: string, query: string, limit = 8): Promise<SharedKnowledgeItem[]> {
  const payload = await request<{ items?: SharedKnowledgeItem[] }>(token, {
    action: "search", query: query.slice(0, 160), limit: Math.max(1, Math.min(20, limit)),
  });
  return Array.isArray(payload.items) ? payload.items : [];
}

export async function listSharedKnowledge(token: string, limit = 20): Promise<SharedKnowledgeItem[]> {
  const payload = await request<{ items?: SharedKnowledgeItem[] }>(token, {
    action: "list", limit: Math.max(1, Math.min(20, limit)),
  });
  return Array.isArray(payload.items) ? payload.items : [];
}
