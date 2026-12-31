import type { Data, Group } from "../types";
import type { RetrievedRecord, RetrievalPacket } from "./types";

const STOP = new Set(["the", "and", "for", "with", "from", "that", "this", "have", "has", "your", "you", "are", "was", "were", "will", "can", "could", "would", "should", "about", "what", "when", "where", "which", "who", "how", "please", "help", "tell", "me", "my", "our", "into", "out", "make", "made", "want", "need", "like", "just", "some", "any", "all", "not", "but", "then", "than"]);
const tokens = (value: string) => (String(value || "").toLowerCase().match(/[a-z0-9]{2,}|[\u0D00-\u0D7F]{2,}|[\u0B80-\u0BFF]{2,}|[\u0C00-\u0C7F]{2,}/g) || []).map(token => ({ revision: "revise", revisions: "revise", revising: "revise", assignments: "assignment", timetables: "timetable" } as Record<string, string>)[token] || token).filter(token => !STOP.has(token));
const cut = (value: unknown, limit = 260) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
const safeDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : undefined;

function scoreRecord(title: string, detail: string, queryTerms: string[], exact: string): number {
  if (!queryTerms.length) return 0.25;
  const titleText = title.toLowerCase();
  const body = `${title} ${detail}`.toLowerCase();
  const titleHits = queryTerms.filter(term => titleText.includes(term)).length;
  const totalHits = queryTerms.filter(term => body.includes(term)).length;
  const exactHit = exact.length >= 5 && body.includes(exact) ? 4 : 0;
  const coverage = totalHits / Math.max(1, queryTerms.length);
  return Number((titleHits * 2.2 + totalHits * 0.7 + coverage * 2.5 + exactHit).toFixed(3));
}

/**
 * Bounded retrieval over explicitly shared data groups. It scans records but retains only a
 * small top-K working set, so large histories do not become a large AI prompt.
 * Private journals, prayer notes, raw chats, relationship reflections and vault data are never indexed.
 */
export function retrievePermittedRecords(data: Data, permittedGroups: Group[], query: string, options: { maxRecords?: number; maxCharacters?: number } = {}): RetrievalPacket {
  const groups = [...new Set(permittedGroups)];
  const maxRecords = Math.max(1, Math.min(24, Math.floor(options.maxRecords ?? 14)));
  const maxCharacters = Math.max(1200, Math.min(14000, Math.floor(options.maxCharacters ?? 7600)));
  const queryTerms = [...new Set(tokens(query))].slice(0, 24);
  const exact = String(query || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 100);
  const byGroup: Partial<Record<Group, number>> = {};
  const top: RetrievedRecord[] = [];
  let scanned = 0;
  let eligible = 0;
  const insert = (record: Omit<RetrievedRecord, "relevance">) => {
    scanned += 1;
    byGroup[record.group] = (byGroup[record.group] || 0) + 1;
    const relevance = scoreRecord(record.title, record.detail, queryTerms, exact);
    if (queryTerms.length && relevance < 1.2) return;
    eligible += 1;
    const candidate: RetrievedRecord = { ...record, relevance };
    const position = top.findIndex(item => item.relevance < candidate.relevance || (item.relevance === candidate.relevance && String(item.date || "").localeCompare(String(candidate.date || "")) < 0));
    if (position < 0) top.push(candidate); else top.splice(position, 0, candidate);
    if (top.length > maxRecords) top.pop();
  };

  if (groups.includes("tasks")) {
    for (const row of data.tasks || []) insert({ id: `task:${row.id}`, group: "tasks", kind: "task", title: cut(row.title, 120), detail: cut(`${row.area || "Personal"} · ${row.done ? "completed" : "open"} · ${row.priority || "normal"} · ${row.repeat || "no repeat"}`, 180), date: safeDate(row.due) });
    for (const row of data.habits || []) insert({ id: `habit:${row.id || row.name}`, group: "tasks", kind: "habit", title: cut(row.name || "Habit", 100), detail: cut(`${row.area || "General"} · ${row.time || "time not set"} · ${row.doneOn ? `last done ${row.doneOn}` : "not marked done today"}`, 180), date: safeDate(row.doneOn) });
  }
  if (groups.includes("study")) {
    for (const row of data.study || []) insert({ id: `study:${row.id || row.title}`, group: "study", kind: "study", title: cut(row.title || row.subject || "Study item", 120), detail: cut(`${row.type || "study"} · ${row.done ? "completed" : "open"}`, 180), date: safeDate(row.due) });
    for (const row of data.goals || []) if (["Career", "Study"].includes(String(row.area))) insert({ id: `goal:${row.id}`, group: "study", kind: "goal", title: cut(row.title || "Learning goal", 120), detail: cut(`${row.area} · ${row.progress ?? 0}% progress`, 180), date: safeDate(row.target) });
  }
  if (groups.includes("health")) {
    for (const row of data.checkins || []) insert({ id: `checkin:${row.id || row.date}`, group: "health", kind: "check-in", title: `Health check-in ${safeDate(row.date) || ""}`.trim(), detail: cut(`mood ${row.mood ?? "not recorded"} · energy ${row.energy ?? "not recorded"} · sleep ${row.sleepHours ?? "not recorded"} hours`, 180), date: safeDate(row.date) });
    for (const row of data.meals || []) insert({ id: `meal:${row.id || `${row.date}:${row.name}`}`, group: "health", kind: "meal", title: cut(row.name || "Meal", 100), detail: cut(`${row.calories ?? "calories not recorded"} calories`, 120), date: safeDate(row.date) });
    for (const row of data.medications || []) insert({ id: `medication:${row.id || row.name}`, group: "health", kind: "medication", title: cut(row.name || "Medication reminder", 100), detail: cut(`${row.time || "time not set"} · ${row.active === false ? "inactive" : "active reminder"}`, 140) });
    for (const row of data.activityLogs || []) insert({ id: `activity:${row.id || `${row.date}:${row.minutes}`}`, group: "health", kind: "activity", title: `Activity ${safeDate(row.date) || ""}`.trim(), detail: cut(`${row.minutes ?? 0} minutes · ${row.type || "activity"}`, 120), date: safeDate(row.date) });
    for (const row of data.sleepLogs || []) insert({ id: `sleep:${row.id || row.date}`, group: "health", kind: "sleep", title: `Sleep log ${safeDate(row.date) || ""}`.trim(), detail: cut(`${row.hours ?? "not recorded"} hours · ${row.quality || "quality not recorded"}`, 120), date: safeDate(row.date) });
  }
  if (groups.includes("money")) {
    for (const row of data.expenses || []) insert({ id: `expense:${row.id}`, group: "money", kind: "expense", title: cut(row.label || row.category || "Expense", 100), detail: cut(`₹${Number(row.amount || 0).toFixed(2)} · ${row.category || "uncategorised"}`, 140), date: safeDate(row.date) });
    for (const row of data.income || []) insert({ id: `income:${row.id}`, group: "money", kind: "income", title: cut(row.label || row.source || "Income", 100), detail: cut(`₹${Number(row.amount || 0).toFixed(2)}`, 120), date: safeDate(row.date) });
    for (const row of data.budgets || []) insert({ id: `budget:${row.id || row.category}`, group: "money", kind: "budget", title: cut(row.category || "Budget", 100), detail: cut(`limit ₹${Number(row.amount || 0).toFixed(2)}`, 120) });
    for (const row of data.watchlist || []) insert({ id: `watch:${row.id || row.symbol}`, group: "money", kind: "watchlist", title: cut(row.symbol || "Watchlist entry", 60), detail: "Saved market watchlist symbol" });
  }
  if (groups.includes("personal")) {
    for (const row of data.goals || []) if (!["Career", "Study", "Finance"].includes(String(row.area))) insert({ id: `goal:${row.id}`, group: "personal", kind: "goal", title: cut(row.title || "Personal goal", 120), detail: cut(`${row.area || "Personal"} · ${row.progress ?? 0}% progress`, 180), date: safeDate(row.target) });
    for (const row of data.bibleReadings || []) insert({ id: `scripture:${row.id || row.date}`, group: "personal", kind: "reading", title: cut(row.passage || "Bible reading", 100), detail: "Saved Bible reading record", date: safeDate(row.date) });
  }
  if (groups.includes("documents")) {
    for (const row of data.documents || []) insert({ id: `document:${row.id || row.name}`, group: "documents", kind: "document", title: cut(row.name || "Saved document", 120), detail: cut(row.notes || row.summary || "Saved document record", 320), date: safeDate(row.updatedAt || row.createdAt) });
  }

  let contextCharacters = 0;
  const bounded: RetrievedRecord[] = [];
  for (const item of top) {
    const size = item.title.length + item.detail.length + item.id.length + 80;
    if (contextCharacters + size > maxCharacters) continue;
    bounded.push(item);
    contextCharacters += size;
  }
  return { groups, scanned, eligible, returned: bounded.length, truncated: eligible > bounded.length, contextCharacters, byGroup, records: bounded };
}
