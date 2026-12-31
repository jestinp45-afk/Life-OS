import type { BrainRunRecord } from "../types";
import type { CentralBrainPlan } from "./types";

export function createBrainRunRecord(plan: CentralBrainPlan, status: BrainRunRecord["status"], startedAt: number, completedAt = new Date(), errorCode?: string): BrainRunRecord {
  return {
    id: plan.requestId,
    createdAt: plan.createdAt,
    completedAt: completedAt.toISOString(),
    status,
    requestKind: plan.intent.kind,
    complexity: plan.intent.complexity,
    confidence: plan.intent.confidence,
    managers: plan.selectedManagers,
    agents: plan.selectedAgents,
    dataGroups: plan.permittedGroups,
    recordsScanned: plan.retrieval.scanned,
    recordsRetrieved: plan.retrieval.returned,
    durationMs: Math.max(0, Math.min(15 * 60 * 1000, completedAt.getTime() - startedAt)),
    ...(errorCode ? { errorCode: errorCode.slice(0, 80) } : {}),
  };
}

export function sanitiseBrainRunHistory(rows: unknown, limit = 80): BrainRunRecord[] {
  if (!Array.isArray(rows)) return [];
  const validKinds = new Set(["conversation", "question", "planning", "research", "record-update", "automation", "mixed"]);
  const validComplexity = new Set(["quick", "standard", "deep"]);
  const validStatuses = new Set(["completed", "fallback", "failed"]);
  const validGroups = new Set(["tasks", "study", "health", "money", "personal", "documents"]);
  const validAgents = new Set(["routine", "health", "medication", "diet", "sleep", "wellness", "finance", "study", "career", "spiritual", "relationships", "skincare", "activity", "market", "digital", "documents", "privacy"]);
  const validManagers = new Set(["productivity", "health-wellbeing", "finance", "learning", "career", "spiritual-growth", "relationships", "market-intelligence", "documents-research", "security-privacy"]);
  return rows.slice(0, Math.max(1, Math.min(100, limit))).flatMap((row: any) => {
    if (!row || typeof row.id !== "string" || !validStatuses.has(row.status) || !validKinds.has(row.requestKind) || !validComplexity.has(row.complexity)) return [];
    const validDate = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value));
    if (!validDate(row.createdAt) || !validDate(row.completedAt)) return [];
    return [{
      id: row.id.slice(0, 100), createdAt: row.createdAt, completedAt: row.completedAt,
      status: row.status, requestKind: row.requestKind, complexity: row.complexity,
      confidence: Math.max(0, Math.min(1, Number(row.confidence) || 0)),
      managers: Array.isArray(row.managers) ? row.managers.filter((value: unknown) => typeof value === "string" && validManagers.has(value)).slice(0, 10) : [],
      agents: Array.isArray(row.agents) ? row.agents.filter((value: unknown) => typeof value === "string" && validAgents.has(value)).slice(0, 17) : [],
      dataGroups: Array.isArray(row.dataGroups) ? row.dataGroups.filter((value: unknown) => typeof value === "string" && validGroups.has(value)).slice(0, 6) : [],
      recordsScanned: Math.max(0, Math.min(10_000_000, Number(row.recordsScanned) || 0)),
      recordsRetrieved: Math.max(0, Math.min(100_000, Number(row.recordsRetrieved) || 0)),
      durationMs: Math.max(0, Math.min(15 * 60 * 1000, Number(row.durationMs) || 0)),
      ...(typeof row.errorCode === "string" ? { errorCode: row.errorCode.slice(0, 80) } : {}),
    } as BrainRunRecord];
  });
}
