import type { AgentId } from "./types";

export type ResearchSubscription = {
  id: string;
  agent_id: AgentId;
  topic: string;
  interval_minutes: number;
  enabled: number;
  next_scan_at?: string | null;
  last_scan_at?: string | null;
  updated_at?: string;
};
export type ResearchRun = {
  agent_id: AgentId;
  topic: string;
  status: "queued" | "running" | "completed" | "partial" | "failed" | "skipped";
  source_count: number;
  started_at: string;
  completed_at?: string | null;
  error_code?: string | null;
};
export type ProviderHealth = {
  agent_id: AgentId;
  provider_id: string;
  status: string;
  checked_at: string;
  last_success_at?: string | null;
  error_summary?: string | null;
};
export type ResearchStatus = {
  subscriptions: ResearchSubscription[];
  recentRuns: ResearchRun[];
  providerHealth: ProviderHealth[];
  scheduler?: { enabled: boolean; lastScanAt?: string | null };
};

async function request<T>(baseUrl: string, token: string, body: Record<string, unknown>): Promise<T> {
  if (!token) throw new Error("Sign in to manage continuous research.");
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (!base) throw new Error("The Life-OS research gateway URL is not configured.");
  const response = await fetch(`${base}/api/knowledge/subscriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Research service returned ${response.status}.`);
  return payload as T;
}

// One sync per page session is enough. Server-side seed-defaults is idempotent and account-scoped.
let lastSyncAt = 0;
let lastSyncEnabled: boolean | null = null;
export async function syncContinuousResearch(baseUrl: string, token: string, enabled: boolean, force = false) {
  if (!force && lastSyncEnabled === enabled && Date.now() - lastSyncAt < 30 * 60 * 1000) return;
  const action = enabled ? "seed-defaults" : "set-enabled";
  await request(baseUrl, token, { action, enabled });
  lastSyncAt = Date.now();
  lastSyncEnabled = enabled;
}

export function resetContinuousResearchSyncCache() {
  lastSyncAt = 0;
  lastSyncEnabled = null;
}

export function loadResearchStatus(baseUrl: string, token: string) {
  return request<ResearchStatus>(baseUrl, token, { action: "list" });
}

export function runResearchNow(baseUrl: string, token: string, agent?: AgentId) {
  return request<{ ok: boolean; results: Array<{ agent: AgentId; status: string; sourceCount: number; error?: string }>; message: string }>(
    baseUrl, token, { action: "run-now", ...(agent ? { agent } : {}) },
  );
}

export function saveResearchSubscription(baseUrl: string, token: string, agent: AgentId, topic: string, intervalMinutes = 720) {
  return request<{ ok: boolean }>(baseUrl, token, { action: "upsert", agent, topic, intervalMinutes });
}

export function removeResearchSubscription(baseUrl: string, token: string, id: string) {
  return request<{ ok: boolean }>(baseUrl, token, { action: "remove", id });
}
