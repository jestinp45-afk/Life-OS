export type MemoryScope = "private" | "shareable";
export type MemoryCategory = "preference" | "goal" | "routine" | "project" | "decision" | "other";
export type MemoryOrigin = "user_stated" | "assistant_suggested" | "imported";
export type MemoryCertainty = "confirmed" | "inferred" | "needs_confirmation";
export type LifeMemory = {
  id: string;
  text: string;
  category: MemoryCategory;
  scope: MemoryScope;
  createdAt: string;
  updatedAt?: string;
  tags?: string[];
  origin: MemoryOrigin;
  certainty: MemoryCertainty;
  sensitive: boolean;
  purpose?: string;
  allowRemoteUse: boolean;
  confirmedAt?: string;
};
const words = (value: string) => value.toLowerCase().match(/[a-z0-9]{3,}|[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]{2,}/g) || [];
export function normaliseMemory(row: any): LifeMemory {
  const origin: MemoryOrigin = ["user_stated", "assistant_suggested", "imported"].includes(row?.origin) ? row.origin : "imported";
  // Legacy records have no provenance metadata. Never silently upgrade them to confirmed user facts.
  const certainty: MemoryCertainty = ["confirmed", "inferred", "needs_confirmation"].includes(row?.certainty) ? row.certainty : "needs_confirmation";
  return {
    id: String(row?.id || crypto.randomUUID()), text: String(row?.text || "").slice(0, 1000),
    category: ["preference", "goal", "routine", "project", "decision", "other"].includes(row?.category) ? row.category : "other",
    scope: row?.scope === "shareable" ? "shareable" : "private", createdAt: row?.createdAt || new Date().toISOString(),
    updatedAt: row?.updatedAt, tags: Array.isArray(row?.tags) ? row.tags.slice(0, 12) : [], origin, certainty,
    sensitive: row?.sensitive === true, purpose: typeof row?.purpose === "string" ? row.purpose.slice(0, 240) : undefined,
    // Sensitive memories require a separate, explicit opt-in before remote use.
    allowRemoteUse: row?.allowRemoteUse === true && row?.scope === "shareable" && row?.sensitive !== true,
    confirmedAt: typeof row?.confirmedAt === "string" ? row.confirmedAt : undefined,
  };
}
export function searchMemories(rows: any[], query: string, limit = 8): LifeMemory[] {
  const terms = [...new Set(words(query))];
  return rows.map(normaliseMemory).map(row => {
    const content = `${row.text} ${row.category} ${(row.tags || []).join(" ")}`.toLowerCase();
    const score = terms.reduce((sum, term) => sum + (content.includes(term) ? 1 : 0), 0);
    return { row, score };
  }).filter(item => !terms.length || item.score > 0).sort((a, b) => b.score - a.score || b.row.createdAt.localeCompare(a.row.createdAt)).slice(0, limit).map(item => item.row);
}
export function createMemory(text: string, category: MemoryCategory, scope: MemoryScope, options: { sensitive?: boolean; purpose?: string } = {}): LifeMemory {
  const sensitive = options.sensitive === true;
  return {
    id: crypto.randomUUID(), text: text.trim().slice(0, 1000), category, scope,
    createdAt: new Date().toISOString(), origin: "user_stated", certainty: "confirmed", sensitive,
    purpose: options.purpose?.trim().slice(0, 240) || undefined, allowRemoteUse: scope === "shareable" && !sensitive,
    confirmedAt: new Date().toISOString(),
  };
}

export function memoryLabel(memory: LifeMemory): string {
  if (memory.certainty === "needs_confirmation") return "Needs confirmation";
  if (memory.certainty === "inferred") return "Inferred pattern";
  if (memory.origin === "assistant_suggested") return "Assistant suggestion · confirmed by you";
  if (memory.origin === "imported") return "Imported · needs review";
  return "You stated";
}


function memoryFingerprint(text: string): string {
  return String(text || "").normalize("NFKC").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}

/** Adds a memory once; an exact same-category duplicate updates the existing record instead. */
export function upsertMemory(rows: any[], incoming: LifeMemory): { memories: LifeMemory[]; updatedExisting: boolean } {
  const next = normaliseMemory(incoming);
  const fingerprint = memoryFingerprint(next.text);
  if (!fingerprint) return { memories: (rows || []).map(normaliseMemory), updatedExisting: false };
  const existing = (rows || []).map(normaliseMemory).find(row => row.category === next.category && memoryFingerprint(row.text) === fingerprint);
  if (!existing) return { memories: [next, ...(rows || []).map(normaliseMemory)], updatedExisting: false };
  const merged: LifeMemory = {
    ...existing,
    text: next.text,
    scope: next.scope,
    sensitive: existing.sensitive || next.sensitive,
    purpose: next.purpose || existing.purpose,
    tags: [...new Set([...(existing.tags || []), ...(next.tags || [])])].slice(0, 12),
    origin: next.origin,
    certainty: next.certainty,
    allowRemoteUse: next.scope === "shareable" && !existing.sensitive && !next.sensitive && next.allowRemoteUse,
    updatedAt: new Date().toISOString(),
    confirmedAt: next.confirmedAt || existing.confirmedAt,
  };
  return { memories: (rows || []).map(normaliseMemory).map(row => row.id === existing.id ? merged : row), updatedExisting: true };
}
