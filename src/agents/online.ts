import { addDays, isToday, thisMonth, today } from "../dates";
import { record } from "../extract";
import { buildPatterns } from "../patterns";
import type { Action, AgentId, Data, Group, Priority } from "../types";
import { getAgentProfile, getAgentSources } from "./registry";
import { routeMessage } from "./router";
import { retrieveAgentKnowledge } from "./knowledge";
import { buildPersonalIntelligence } from "./intelligence";
import { coordinateAgents } from "./collaboration";
import { buildCentralOrchestration } from "./orchestration";

export const GROUPS: [Group, string, string][] = [
  ["tasks", "Tasks and habits", "Task titles, times and habit history."],
  ["study", "Study and career", "Assignments, deadlines and career goals."],
  ["health", "Health", "Check-ins, meals, medicines and skincare notes."],
  ["money", "Money", "Spending, budgets, income, savings and watchlist."],
  ["personal", "Personal goals", "Other goals and the Bible reading log."],
  ["documents", "Document notes", "Titles and notes of saved documents."],
];

// Each agent sees only the kinds of data it needs.
export const AGENT_GROUPS: Record<AgentId, Group[]> = {
  routine: ["tasks"], health: ["health"], medication: ["health"], diet: ["health"], sleep: ["health"], wellness: ["health"],
  finance: ["money"], study: ["study", "tasks"], career: ["study", "personal"], spiritual: ["personal"], relationships: ["personal", "tasks"],
  skincare: ["health"], activity: ["health", "tasks"], market: ["money"], digital: ["tasks"], documents: ["documents"], privacy: [],
};

export const sharedGroups = (d: Data, agent?: AgentId): Group[] =>
  (agent ? AGENT_GROUPS[agent] : GROUPS.map(g => g[0])).filter(g => d.settings.share[g]);

const cut = (s: unknown, n = 200) => String(s ?? "").slice(0, n);

// Journal entries, prayer notes and relationship reflections are never included.
export function buildContext(d: Data, groups: Group[]) {
  const has = (g: Group) => groups.includes(g);
  const goal = (g: any) => ({ title: cut(g.title), area: g.area, target: g.target, progress: g.progress });
  const month = (rows: any[]) => rows.filter(x => x.date?.startsWith(thisMonth()));
  const ctx: any = { patterns: buildPatterns(d).filter(p => has(p.group)).slice(0, 30) };
  if (has("tasks")) {
    ctx.openTasks = d.tasks.filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 25).map(t => ({ title: cut(t.title), area: t.area, due: t.due, time: t.time, priority: t.priority, repeat: t.repeat }));
    ctx.habits = d.habits.slice(0, 20).map(h => ({ name: cut(h.name), time: h.time, doneToday: h.doneOn === today() }));
  }
  if (has("study")) {
    ctx.study = d.study.filter(x => !x.done).slice(0, 15).map(x => ({ title: cut(x.title), type: x.type, due: x.due }));
    ctx.careerGoals = d.goals.filter(g => ["Career", "Study"].includes(g.area)).slice(0, 10).map(goal);
  }
  if (has("health")) {
    ctx.checkins = d.checkins.filter(c => c.date >= addDays(today(), -14)).slice(0, 14).map(c => ({ date: c.date, mood: c.mood, energy: c.energy, sleepHours: c.sleepHours, note: cut(c.note) }));
    ctx.meals = d.meals.slice(0, 12).map(m => ({ date: m.date, name: cut(m.name), calories: m.calories }));
    ctx.medications = d.medications.slice(0, 20).map(m => ({ name: cut(m.name), time: m.time, instruction: cut(m.instruction), takenToday: isToday(m.takenAt) }));
    ctx.skincare = d.journal.filter(j => j.category === "skincare").slice(0, 5).map(j => ({ date: j.date, title: cut(j.title), note: cut(j.note) }));
  }
  if (has("money")) {
    ctx.thisMonth = {
      income: month(d.income).reduce((s, x) => s + Number(x.amount || 0), 0),
      expenses: month(d.expenses).slice(0, 40).map(x => ({ date: x.date, label: cut(x.label, 60), category: x.category, amount: x.amount })),
      budgets: d.budgets.filter(b => !b.month || b.month === thisMonth()).map(b => ({ category: b.category, limit: b.amount })),
    };
    ctx.savingsGoals = d.goals.filter(g => g.area === "Finance").slice(0, 10).map(goal);
    ctx.watchlist = d.watchlist.slice(0, 10).map(w => ({ symbol: cut(w.symbol, 60), note: cut(w.note) }));
  }
  if (has("personal")) {
    ctx.goals = d.goals.filter(g => !["Career", "Study", "Finance"].includes(g.area)).slice(0, 10).map(goal);
    ctx.bibleReadings = d.bibleReadings.slice(0, 7).map(r => ({ date: r.date, passage: cut(r.passage) }));
  }
  if (has("documents")) ctx.documents = d.documents.slice(0, 5).map(x => ({ name: cut(x.name), notes: cut(x.notes, 1500) }));
  return ctx;
}

// Splits the model's text from its suggested actions and discards anything malformed.
export function parseReply(raw: string): { text: string; actions: Action[] } {
  const [text, tail = ""] = String(raw).split("<<ACTIONS>>");
  const actions: Action[] = [];
  try {
    const list = JSON.parse(tail.replace(/```(json)?/g, "").trim());
    for (const a of Array.isArray(list) ? list.slice(0, 8) : []) {
      const id = `${Date.now()}-${actions.length}`;
      if (a?.type === "record") { const r = record(id, a.list, a.data); if (r) actions.push(r); }
      if (a?.type === "memory" && typeof a.text === "string" && a.text.trim()) actions.push({ id, type: "memory", text: cut(a.text.trim()) });
      if (a?.type === "task" && typeof a.title === "string" && a.title.trim()) {
        actions.push({
          id, type: "task", title: cut(a.title.trim(), 120),
          due: /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : today(),
          time: /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) ? a.time : "09:00",
          priority: (["urgent", "high", "normal", "low"].includes(a.priority) ? a.priority : "normal") as Priority,
          repeat: ["Daily", "Weekly"].includes(a.repeat) ? a.repeat : "None",
        });
      }
    }
  } catch { /* no usable actions */ }
  return { text: text.trim() || "No response returned.", actions };
}

export async function askOnline(data: Data, token: string, message: string, options: { agent?: AgentId; deep?: boolean } = {}) {
  const base = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "");
  if (!base) throw Error("No AI server address was set when this app was built.");
  if (!token) throw Error("Sign in first.");
  const now = new Date();
  const routed = routeMessage(message, options.agent);
  const coordinationMode = /coordinate|collaborat|across (my|all)|whole life|balanced plan|weekly plan|daily plan|workload/i.test(message);
  // A cross-domain request belongs to the Central Brain, not whichever specialist keyword matched first.
  const activeAgent = coordinationMode ? undefined : (routed.agent || undefined);
  const profile = getAgentProfile(activeAgent);
  // Retrieve source evidence for supported specialist agents.
  // The gateway enforces the source allowlist and returns citations with excerpts.
  let knowledge: Awaited<ReturnType<typeof retrieveAgentKnowledge>> | null = null;
  if (activeAgent && ["health", "diet", "study", "spiritual", "finance"].includes(activeAgent)) {
    try { knowledge = await retrieveAgentKnowledge(base, token, activeAgent, message); }
    catch (error) { knowledge = { agent: activeAgent, query: message, sources: [], notice: error instanceof Error ? error.message : "Knowledge retrieval unavailable" }; }
  }
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(90000),
    body: JSON.stringify({
      message,
      agent: activeAgent,
      coordinationMode,
      route: { confidence: routed.confidence, reason: routed.reason },
      sourceIds: profile ? getAgentSources(profile.id).map(source => source.id) : [],
      evidence: knowledge,
      deep: !!options.deep,
      now: `${now.toDateString()} ${now.toTimeString().slice(0, 5)} (${today()})`,
      style: {
        tone: data.settings.profile.tone,
        length: data.settings.profile.length,
        language: data.settings.profile.language,
        ...(sharedGroups(data, activeAgent).includes("personal") ? { about: cut(data.settings.profile.about, 500), goals: cut(data.settings.profile.goals, 500), routine: cut(data.settings.profile.routine, 500), instructions: cut(data.settings.profile.instructions, 500), name: cut(data.settings.name, 80) } : {}),
      },
      // Only memories explicitly marked shareable are eligible for remote context.
      // Legacy memories without a scope are treated as private.
      memory: sharedGroups(data, activeAgent).includes("personal")
        ? data.memory.filter(m => m?.scope === "shareable").slice(0, 30).map(m => cut(m.text))
        : [],
      // Only messages created while the relevant data groups were explicitly shared
      // can be reused as remote conversation history.
      history: data.chats.filter(c => Array.isArray(c.shared) && c.shared.includes("online-chat") && c.shared.every((g: Group | "online-chat") => g === "online-chat" || sharedGroups(data, activeAgent).includes(g))).slice(-8).map(c => ({ role: c.role, content: cut(c.content, 2000) })),
      context: { ...buildContext(data, sharedGroups(data, activeAgent)), personalIntelligence: buildPersonalIntelligence(data, sharedGroups(data, activeAgent)), centralCoordination: coordinateAgents(data, message, sharedGroups(data, activeAgent)), centralOrchestration: coordinationMode ? buildCentralOrchestration(data, message, sharedGroups(data, activeAgent)) : undefined, surroundings: sharedGroups(data, activeAgent).includes("personal") ? data.settings.sky : undefined },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(body.error || `Server error ${res.status}`);
  return parseReply(body.reply);
}
