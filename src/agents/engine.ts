// Offline "agents": fixed rules over the data you enter. No AI model and no network.
import { AGENTS } from "../agents/catalog";
import { addDays, isToday, thisMonth, toDateTime, today } from "../dates";
import { buildPatterns } from "../patterns";
import { buildPersonalIntelligence } from "./intelligence";
import { searchMemories } from "../memory";
import { buildAdaptiveSummary } from "../adaptive";
import { total as sum } from "../util";
import type { AgentId, Data, Finding, Priority, Run } from "../types";

type Note = [key: string, priority: Priority, title: string, detail: string];
type Result = { hasData: boolean; notes: Note[] };

const names = (rows: any[], key = "title") => rows.slice(0, 3).map(x => x[key]).join(", ") + (rows.length > 3 ? ` and ${rows.length - 3} more` : "");
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const latestCheckins = (d: Data) => [...d.checkins].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 7);

const RULES: Record<AgentId, (d: Data) => Result> = {
  routine: d => {
    const open = d.tasks.filter(t => !t.done);
    const late = open.filter(t => t.due < today());
    const due = open.filter(t => t.due === today()).sort((a, b) => a.time.localeCompare(b.time));
    const habits = d.habits.filter(h => h.area !== "Digital" && h.doneOn !== today());
    const notes: Note[] = [];
    if (late.length) notes.push(["late", "high", `${count(late.length, "overdue task")}`, `Reschedule or finish: ${names(late)}.`]);
    if (due.length) notes.push(["today", "normal", `${count(due.length, "task")} left today`, `Next: ${due[0].title} at ${due[0].time}.`]);
    if (habits.length) notes.push(["habits", "low", "Habits still open", names(habits, "name") + "."]);
    return { hasData: d.tasks.length + d.habits.length > 0, notes };
  },
  health: d => {
    const last = latestCheckins(d)[0];
    const notes: Note[] = [];
    if (!d.checkins.some(c => c.date === today())) notes.push(["checkin", "low", "No check-in today", "A quick mood, energy and sleep entry keeps trends useful."]);
    if (last && last.energy && Number(last.energy) <= 2) notes.push(["energy", "normal", "Low energy recorded", "Keep the plan light. If it persists, raise it with a doctor."]);
    return { hasData: d.checkins.length > 0, notes };
  },
  medication: d => {
    const now = new Date();
    const due = d.medications.filter(m => !isToday(m.takenAt) && (toDateTime(today(), m.time) ?? now) < now);
    const unclear = d.medications.filter(m => !m.instruction);
    const notes: Note[] = [];
    if (due.length) notes.push(["due", "high", "Dose not marked as taken", `${names(due, "name")}. Follow your prescriber's instructions; do not double a dose without advice.`]);
    if (unclear.length) notes.push(["instruction", "normal", "Instruction missing", `Add the prescription instruction for ${names(unclear, "name")}.`]);
    return { hasData: d.medications.length > 0, notes };
  },
  diet: d => {
    const meals = d.meals.filter(m => m.date === today());
    return {
      hasData: d.meals.length > 0,
      notes: d.meals.length && !meals.length ? [["meals", "low", "No meals logged today", "Log meals to keep your food diary complete."]] : [],
    };
  },
  sleep: d => {
    const hours = latestCheckins(d).map(c => Number(c.sleepHours)).filter(h => h > 0);
    const avg = hours.reduce((a, b) => a + b, 0) / (hours.length || 1);
    return {
      hasData: hours.length > 0,
      notes: hours.length && avg < 7 ? [["short", avg < 6 ? "high" : "normal", "Short sleep lately", `Average ${avg.toFixed(1)} h over your last ${hours.length === 1 ? "entry" : `${hours.length} entries`}. Try an earlier bedtime tonight.`]] : [],
    };
  },
  wellness: d => {
    const last = latestCheckins(d)[0];
    return {
      hasData: d.checkins.length > 0,
      notes: last && last.mood && Number(last.mood) <= 2
        ? [["mood", "high", "You recorded a low mood", "Take a short break and consider talking with someone you trust. If you feel unsafe, contact local emergency services."]]
        : [],
    };
  },
  finance: d => {
    const month = thisMonth();
    const spent = d.expenses.filter(x => x.date?.startsWith(month));
    const income = sum(d.income.filter(x => x.date?.startsWith(month)));
    const notes: Note[] = [];
    for (const b of d.budgets.filter(b => !b.month || b.month === month)) {
      const used = sum(spent.filter(x => String(x.category || "").toLowerCase() === String(b.category || "").toLowerCase()));
      const limit = Number(b.amount || 0);
      if (limit && used > limit) notes.push(["over:" + b.id, "high", `${b.category} budget exceeded`, `₹${used} spent of ₹${limit}.`]);
      else if (limit && used >= limit * 0.8) notes.push(["near:" + b.id, "normal", `${b.category} budget nearly used`, `₹${used} spent of ₹${limit}.`]);
    }
    if (income && sum(spent) > income) notes.push(["deficit", "high", "Spending exceeds income this month", `₹${sum(spent)} spent against ₹${income} recorded income.`]);
    return { hasData: d.expenses.length + d.income.length + d.budgets.length > 0, notes };
  },
  study: d => {
    const open = d.study.filter(x => !x.done);
    const late = open.filter(x => x.due && x.due < today());
    const soon = open.filter(x => x.due >= today() && x.due <= addDays(today(), 3));
    const notes: Note[] = [];
    if (late.length) notes.push(["late", "urgent", "Study work overdue", names(late) + "."]);
    if (soon.length) notes.push(["soon", "high", "Due within 3 days", `${names(soon)}. Book a focused session.`]);
    return { hasData: d.study.length > 0, notes };
  },
  career: d => {
    const goals = d.goals.filter(g => ["Career", "Study"].includes(g.area) && Number(g.progress || 0) < 100);
    const late = goals.filter(g => g.target && g.target < today());
    const idle = goals.filter(g => !Number(g.progress || 0));
    const notes: Note[] = [];
    if (late.length) notes.push(["late", "normal", "Career goal past its target date", names(late) + "."]);
    if (idle.length) notes.push(["idle", "low", "Goal not started", `Choose one small step for ${names(idle)}.`]);
    return { hasData: d.goals.some(g => ["Career", "Study"].includes(g.area)), notes };
  },
  spiritual: d => ({
    hasData: d.bibleReadings.length > 0,
    notes: d.bibleReadings.length && !d.bibleReadings.some(r => r.date >= addDays(today(), -2))
      ? [["reading", "low", "A gentle reading reminder", "No Bible reading logged in the last few days. Start again whenever you are ready."]]
      : [],
  }),
  relationships: d => {
    const soon = d.tasks.filter(t => !t.done && t.area === "Relationships" && t.due >= today() && t.due <= addDays(today(), 7));
    return {
      hasData: soon.length > 0 || d.journal.some(j => j.category === "relationship"),
      notes: soon.length ? [["soon", "normal", "Commitments this week", names(soon) + "."]] : [],
    };
  },
  skincare: d => {
    const rows = d.journal.filter(j => j.category === "skincare");
    return {
      hasData: rows.length > 0,
      notes: rows.length && !rows.some(j => j.date >= addDays(today(), -7)) ? [["note", "low", "No skincare note this week", "Record products and any reaction."]] : [],
    };
  },
  // Combines sleep, meals and energy to decide how hard today's activity should be.
  activity: d => {
    const last = latestCheckins(d)[0];
    const recent = last && last.date >= addDays(today(), -1) ? last : undefined;
    const reasons: string[] = [];
    if (recent && Number(recent.sleepHours) > 0 && Number(recent.sleepHours) < 6) reasons.push("short sleep");
    if (recent && Number(recent.energy) > 0 && Number(recent.energy) <= 2) reasons.push("low energy");
    if (d.meals.some(m => m.date === today() && Number(m.calories) >= 800)) reasons.push("a large meal");
    return {
      hasData: d.checkins.length + d.meals.length > 0,
      notes: reasons.length ? [["light", "normal", "Keep activity light today", `Because of ${reasons.join(", ")}: try an easy walk, gentle stretching or slow breathing, and an earlier bedtime.`]] : [],
    };
  },
  market: d => ({
    hasData: d.watchlist.length > 0,
    notes: d.watchlist.length ? [["review", "low", `${count(d.watchlist.length, "watchlist item")}`, "No live prices or news are connected. Verify figures at the source."]] : [],
  }),
  digital: d => {
    const habits = d.habits.filter(h => h.area === "Digital");
    const open = habits.filter(h => h.doneOn !== today());
    return { hasData: habits.length > 0, notes: open.length ? [["open", "low", "Digital habits still open", names(open, "name") + "."]] : [] };
  },
  documents: d => {
    const flagged = d.documents.filter(x => /deadline|due|submit|expir/i.test(String(x.notes || "")));
    return { hasData: d.documents.length > 0, notes: flagged.length ? [["dates", "normal", "Documents mention deadlines", `Check ${names(flagged, "name")} and add tasks for any dates.`]] : [] };
  },
  privacy: d => {
    const notes: Note[] = [];
    if (!d.settings.lastBackup || d.settings.lastBackup < addDays(today(), -14)) notes.push(["backup", "normal", "Back up your data", "No export in the last 14 days. Use Settings → Export JSON."]);
    const shared = Object.entries(d.settings.share).filter(([, on]) => on).map(([g]) => g);
    if (d.settings.online && shared.length) notes.push(["sharing", "low", "Saved data is shared with online AI", `Shared: ${shared.join(", ")}. Turn off anything you do not need.`]);
    return { hasData: true, notes };
  },
};

export function runAll(data: Data, ids: AgentId[] = AGENTS.map(a => a.id), now = new Date()): Run[] {
  const createdAt = now.toISOString();
  return ids.map(agentId => {
    const { hasData, notes } = RULES[agentId](data);
    const findings: Finding[] = notes.map(([key, priority, title, detail]) => ({ id: `${agentId}:${key}`, agentId, priority, title, detail, createdAt }));
    const summary = findings.length ? count(findings.length, "finding") : hasData ? "Nothing needs attention" : "No data to review yet";
    return { id: `${agentId}:${createdAt}`, agentId, summary, createdAt, findings };
  });
}

const RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
export const byPriority = (a: Finding, b: Finding) => RANK[a.priority] - RANK[b.priority] || b.createdAt.localeCompare(a.createdAt);

export function brainReply(message: string, data: Data): string {
  const m = message.toLowerCase();
  const pick = (ids: AgentId[]) => runAll(data, ids).flatMap(r => r.findings).sort(byPriority);
  const list = (items: Finding[]) => items.slice(0, 5).map(f => `• ${f.title}: ${f.detail}`).join("\n");

  // Handle natural variations such as "What do you remember about my goal?"
  // Strip conversational filler before searching so the meaningful topic remains.
  if (/\b(memory|memories|remember|recall)\b/.test(m) && /\b(what|show|find|saved|my|about|remember|recall)\b/.test(m)) {
    const query = message
      .replace(/\b(what|do|you|can|could|please|show|find|me|my|about|remember|recall|saved|memory|memories|the|a|an|of)\b/ig, " ")
      .replace(/[^a-z0-9]+/ig, " ")
      .trim();
    let memories = searchMemories(data.memory || [], query, 10);
    // If the request is broad, show recent saved memories rather than falling
    // through to the generic offline response.
    if (!memories.length && !query) memories = searchMemories(data.memory || [], "", 10);
    return memories.length
      ? `Your matching saved memories (stored locally):\n${memories.map(x => `• [${x.category} · ${x.scope} · ${x.certainty || "confirmed"}] ${x.text}`).join("\n")}`
      : "I could not find a matching saved memory. You can add or search memories in Settings.";
  }
  if (/\b(my update|update me|briefing)\b/.test(m)) {
    const tasks = data.tasks.filter(t => !t.done && t.due <= today()).sort((a, b) => RANK[a.priority] - RANK[b.priority]);
    const month = (rows: any[]) => sum(rows.filter(x => x.date?.startsWith(thisMonth())));
    const memos = data.log.filter(l => l.kind === "memo").slice(0, 5).map(l => l.text);
    return [
      `Tasks due: ${tasks.slice(0, 5).map(t => t.title).join(", ") || "none"}`,
      list(pick(AGENTS.map(a => a.id))),
      `Money this month: ₹${month(data.income) - month(data.expenses)} left`,
      `Don't forget: ${memos.join("; ") || "nothing saved"}`,
      `Water today: ${data.log.filter(l => l.kind === "water" && l.date === today()).length}. Unposted drafts: ${data.log.filter(l => l.kind === "post" && !l.posted).length}.`,
      data.settings.sky ? `Last weather check: ${data.settings.sky}` : "Weather: not checked yet.",
    ].filter(Boolean).join("\n");
  }
  if (/personal intelligence|adaptive plan|my progress|analyse my patterns|analyze my patterns/.test(m)) {
    const intelligence = buildPersonalIntelligence(data);
    const lines = intelligence.insights.map(x => `• ${x.title}: ${x.detail}`);
    return [`This is based on the information you have logged on this device.`, `This week: ${intelligence.progress.tasksCompletedThisWeek} tasks and ${intelligence.progress.studyItemsCompletedThisWeek} study items completed.`, ...lines, intelligence.nextActions.length ? `
Suggested next steps:\n${intelligence.nextActions.map(x => `• ${x}`).join("\n")}` : "Add a few check-ins, tasks or goal updates to make future recommendations more useful."].join("\n");
  }
  if (/pattern|analy/.test(m)) {
    const patterns = buildPatterns(data);
    return patterns.length ? "Patterns in your records:\n" + patterns.map(p => `• ${p.title}: ${p.detail}`).join("\n") : "Not enough history yet. Keep logging for a week or two, then ask again.";
  }
  if (/report|progress|summary/.test(m)) {
    const done = data.tasks.filter(t => t.done && (t.completedOn || t.due) === today()).length;
    const open = data.tasks.filter(t => !t.done && t.due <= today()).length;
    const month = data.expenses.filter(x => x.date?.startsWith(thisMonth()));
    return `Today: ${count(done, "task")} completed, ${open} still open (including overdue).\nSpent this month: ₹${sum(month)}.\n${list(pick(AGENTS.map(a => a.id)))}`;
  }
  if (/plan|my day|today|schedule/.test(m)) {
    const tasks = data.tasks.filter(t => !t.done && t.due <= today()).sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.time.localeCompare(b.time));
    const plan = tasks.slice(0, 6).map((t, i) => `${i + 1}. ${t.title} (${t.due < today() ? "overdue" : t.time}, ${t.priority})`).join("\n");
    const extra = pick(["study", "sleep", "medication"]);
    const adaptive = data.settings.adaptiveEnabled === false ? [] : buildAdaptiveSummary(data).observations;
    return (plan ? `Suggested order:\n${plan}` : "No open tasks for today. Add one in My Day.")
      + (extra.length ? `\n\nAlso note:\n${list(extra)}` : "")
      + (adaptive.length ? `\n\nPersonal pattern clues (based only on your logged records):\n${adaptive.slice(0, 3).map(x => `• ${x}`).join("\n")}` : "");
  }
  const topics: [RegExp, AgentId[]][] = [
    [/study|sleep|exam|assignment/, ["study", "sleep", "routine"]],
    [/money|finance|budget|expense|spend/, ["finance"]],
    [/health|medic|diet|meal|mood|stress/, ["health", "medication", "diet", "sleep", "wellness"]],
    [/bible|pray|spirit|faith/, ["spiritual"]],
    [/career|job|skill/, ["career", "study"]],
  ];
  const topic = topics.find(([re]) => re.test(m));
  const found = pick(topic ? topic[1] : AGENTS.map(a => a.id));
  const intro = topic ? "Here is what your records show:" : "Offline mode follows simple rules and cannot hold a free conversation. Your top items:";
  return found.length ? `${intro}\n${list(found)}` : "Nothing needs attention based on what you have recorded.";
}
