import { normaliseMemory, searchMemories } from "../memory";
import type { Data, Group } from "../types";
import { buildPatterns } from "../patterns";

/** Build a small, relevant and permission-filtered memory packet for Central Brain. */
export function buildMemoryContext(data: Data, message: string, groups: Group[]) {
  if (!groups.includes("personal")) return { known: [], inferred: [], unknown: ["Personal profile and memories are not shared for this request."], askBeforeAssuming: true };
  const relevant = searchMemories(data.memory || [], message, 12);
  const messageTerms = new Set(message.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
  const eligible = relevant.filter(memory => {
    if (memory.scope !== "shareable" || memory.sensitive || memory.allowRemoteUse !== true || memory.certainty === "needs_confirmation") return false;
    if (!memory.purpose) return true;
    const purposeTerms = memory.purpose.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
    return purposeTerms.length > 0 && purposeTerms.some(term => messageTerms.has(term));
  });
  const profile = data.settings.profile;
  const knownProfile = [
    profile.about ? { field: "about", value: profile.about } : null,
    profile.goals ? { field: "goals", value: profile.goals } : null,
    profile.routine ? { field: "routine", value: profile.routine } : null,
    profile.instructions ? { field: "working preference", value: profile.instructions } : null,
  ].filter(Boolean);
  const inferredPatterns = buildPatterns(data).filter(pattern => groups.includes(pattern.group)).slice(0, 8).map(pattern => ({ title: pattern.title, detail: pattern.detail, status: "inferred" }));
  return {
    known: [
      ...knownProfile.map(item => ({ ...item, origin: "user_stated", certainty: "confirmed" })),
      ...eligible.filter(memory => memory.certainty === "confirmed").map(memory => ({ text: memory.text, category: memory.category, origin: memory.origin, purpose: memory.purpose, certainty: "confirmed", scope: memory.scope, sensitive: memory.sensitive, allowRemoteUse: memory.allowRemoteUse })),
    ],
    inferred: [
      ...eligible.filter(memory => memory.certainty === "inferred").map(memory => ({ text: memory.text, category: memory.category, origin: memory.origin, scope: memory.scope, sensitive: memory.sensitive, allowRemoteUse: memory.allowRemoteUse, certainty: "inferred" })),
      ...inferredPatterns,
    ],
    unknown: ["Any personal detail not present in the confirmed profile, memories or permitted records."],
    askBeforeAssuming: true,
    policy: "Treat confirmed user-stated details as known only within their stated purpose. Label patterns as inferences, not facts. If a required detail is absent or uncertain, ask the user. Never infer sensitive attributes or reuse sensitive information for a different purpose.",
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
