export type MemoryScope = "private" | "shareable";
export type MemoryCategory = "preference" | "goal" | "routine" | "project" | "decision" | "other";
export type LifeMemory = { id:string; text:string; category:MemoryCategory; scope:MemoryScope; createdAt:string; updatedAt?:string; tags?:string[] };
const words = (value: string) => value.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
export function normaliseMemory(row: any): LifeMemory {
  return { id: String(row.id || crypto.randomUUID()), text: String(row.text || "").slice(0, 1000), category: ["preference","goal","routine","project","decision","other"].includes(row.category) ? row.category : "other", scope: row.scope === "shareable" ? "shareable" : "private", createdAt: row.createdAt || new Date().toISOString(), updatedAt: row.updatedAt, tags: Array.isArray(row.tags) ? row.tags.slice(0, 12) : [] };
}
export function searchMemories(rows: any[], query: string, limit = 8): LifeMemory[] {
  const terms = [...new Set(words(query))];
  return rows.map(normaliseMemory).map(row => {
    const content = `${row.text} ${row.category} ${(row.tags || []).join(" ")}`.toLowerCase();
    const score = terms.reduce((sum, term) => sum + (content.includes(term) ? 1 : 0), 0);
    return { row, score };
  }).filter(item => !terms.length || item.score > 0).sort((a,b) => b.score - a.score || b.row.createdAt.localeCompare(a.row.createdAt)).slice(0, limit).map(item => item.row);
}
export function createMemory(text: string, category: MemoryCategory, scope: MemoryScope): LifeMemory {
  return { id: crypto.randomUUID(), text: text.trim().slice(0, 1000), category, scope, createdAt: new Date().toISOString() };
}
