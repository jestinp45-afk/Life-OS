import { normaliseMemory, searchMemories } from "../memory";
import type { Data, Group, AgentId, ProfileFact } from "../types";
import { buildPatternsForGroups } from "../patterns";

/** Build a small, relevant and permission-filtered memory packet for Central Brain. */
export function buildMemoryContext(data: Data, message: string, groups: Group[], selectedAgents?: AgentId[], accountId?: string) {
  // Do not expose a device-local profile or free-form personal memory to another signed-in account.
  // A profile without an owner is also blocked from a remote request until the app has bound it.
  const guided = data.personalProfile;
  if (accountId && guided && guided.ownerAccountId !== accountId) {
    return { known: [], inferred: [], unknown: ["This local profile is not linked to the current account; no profile facts or personal memories were shared."], askBeforeAssuming: true };
  }
  // Saved memories and guided profile facts have independent permission boundaries.
  // Explicitly shareable memories may be used remotely only when their own
  // allowRemoteUse flag is true; private and sensitive memories remain excluded.
  // Guided profile facts are still gated individually below and by Personal sharing.
  const relevant = searchMemories(data.memory || [], message, 12);
  const messageTerms = new Set(message.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
  const eligible = relevant.filter(memory => {
    if (memory.scope !== "shareable" || memory.sensitive || memory.allowRemoteUse !== true || memory.certainty === "needs_confirmation") return false;
    if (!memory.purpose) return true;
    const purposeTerms = memory.purpose.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
    return purposeTerms.length > 0 && purposeTerms.some(term => messageTerms.has(term));
  });
  const requestedAgents = selectedAgents || guided?.selectedAgents || [];
  const isProfileFactAllowed = (fact: ProfileFact) => {
    if (data.settings.share.personal !== true) return false;
    if (fact.confirmationStatus !== "confirmed") return false;
    if (!fact.access?.allowCentralBrain || !fact.access?.allowRemoteUse) return false;
    // A shared request can involve several agents. Only include a fact when every
    // selected specialist is inside the user's explicit fact-level allow-list;
    // otherwise the same model request could expose it to an unapproved agent.
    if (!requestedAgents.length || !requestedAgents.every(agentId => fact.access.allowedAgents.includes(agentId))) return false;
    if (!fact.access.allowedGroups.some(group => groups.includes(group))) return false;
    if (fact.sensitivity === "sensitive") {
      if (!fact.consentKey || guided?.consents?.[fact.consentKey] !== true || guided?.consentRecords?.[fact.consentKey]?.status !== "granted") return false;
      const consentGroup: Record<string, Group> = { health: "health", finance: "money", relationships: "personal" };
      if (!groups.includes(consentGroup[fact.consentKey])) return false;
    }
    return true;
  };
  const mapProfileFact = (field: string, fact: ProfileFact) => ({
    field, value: fact.value,
    origin: fact.source === "user_voice" ? "user_voice" : fact.source === "user_text" ? "user_text" : fact.source,
    certainty: "confirmed", sensitive: fact.sensitivity === "sensitive", purpose: fact.access.purpose,
    updatedAt: fact.updatedAt, allowedAgents: fact.access.allowedAgents,
  });
  const guidedCore = Object.entries(guided?.facts || {})
    .filter(([, fact]) => isProfileFactAllowed(fact))
    .map(([field, fact]) => mapProfileFact(field, fact));
  const guidedAgentFacts = Object.entries(guided?.agentProfiles || {}).flatMap(([agentId, rows]) => {
    if (!requestedAgents.includes(agentId as AgentId)) return [];
    return Object.entries(rows || {}).filter(([, fact]) => isProfileFactAllowed(fact))
      .map(([field, fact]) => mapProfileFact(`${agentId}.${field}`, fact));
  });
  const inferredPatterns = buildPatternsForGroups(data, groups).slice(0, 8).map(pattern => ({ title: pattern.title, detail: pattern.detail, status: "inferred" }));
  return {
    known: [
      ...guidedCore,
      ...guidedAgentFacts,
      ...eligible.filter(memory => memory.certainty === "confirmed").map(memory => ({ text: memory.text, category: memory.category, origin: memory.origin, purpose: memory.purpose, certainty: "confirmed", scope: memory.scope, sensitive: memory.sensitive, allowRemoteUse: memory.allowRemoteUse })),
    ],
    inferred: [
      ...eligible.filter(memory => memory.certainty === "inferred").map(memory => ({ text: memory.text, category: memory.category, origin: memory.origin, scope: memory.scope, sensitive: memory.sensitive, allowRemoteUse: memory.allowRemoteUse, certainty: "inferred" })),
      ...inferredPatterns,
    ],
    unknown: ["Any personal detail not present in the confirmed profile, memories or permitted records."],
    askBeforeAssuming: true,
    policy: "Treat confirmed user-stated details as known only within their stated purpose. Only include guided profile facts when Personal sharing is enabled, the fact explicitly permits Central Brain and remote use, its agent and data-group scopes match this request, and (for sensitive facts) the relevant consent remains granted. Label patterns as inferences, not facts. If a required detail is absent or uncertain, ask the user. Never infer sensitive attributes or reuse sensitive information for a different purpose.",
  };
}

/** Recent chat continuity is limited to the last few turns and the data groups explicitly shared. */
export function buildConversationContinuity(data: Data, groups: Group[]) {
  const allowedGroups = new Set<string>(groups);
  return (data.chats || []).filter((chat: any) =>
    Array.isArray(chat.shared) && chat.shared.includes("online-chat") &&
    chat.shared.every((group: string) => group === "online-chat" || allowedGroups.has(group)) &&
    (chat.role === "user" || chat.role === "assistant") && typeof chat.content === "string"
  ).slice(-8).map((chat: any) => ({ role: chat.role, content: String(chat.content || "").slice(0, 1800), createdAt: chat.createdAt || undefined, shared: [...chat.shared] }));
}

export function classifyKnowledge(value: unknown, source: "user" | "assistant" | "pattern" = "user") {
  const text = String(value ?? "").trim();
  if (!text) return { status: "unknown" as const, text: "" };
  if (source === "pattern") return { status: "inferred" as const, text };
  if (source === "assistant") return { status: "needs_confirmation" as const, text };
  return { status: "known" as const, text };
}

export function safeMemoryRows(rows: any[]) {
  return rows.map(normaliseMemory).filter(row => row.scope === "shareable" && !row.sensitive && row.certainty === "confirmed");
}
