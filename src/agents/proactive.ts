import { addDays, today } from "../dates";
import type { Data } from "../types";

export type ProactiveSignal = {
  id: string;
  area: "Schedule" | "Study" | "Recovery" | "Finance";
  title: string;
  detail: string;
  priority: "high" | "normal" | "low";
  date?: string;
};

export type PlannedDay = { date: string; label: string; openTasks: number; studyDeadlines: number; suggestions: string[] };
export type ProactiveBrief = {
  generatedAt: string;
  horizonDays: number;
  signals: ProactiveSignal[];
  days: PlannedDay[];
  tomorrow: PlannedDay;
  summary: string;
  limitations: string[];
};

const priorityRank = (p: string) => p === "urgent" ? 0 : p === "high" ? 1 : p === "normal" ? 2 : 3;
const validDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const timeValue = (value: unknown) => typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value) ? Number(value.split(":")[0]) * 60 + Number(value.split(":")[1]) : null;

/**
 * Local-first planning heuristics. This is a transparent rules engine,
 * not a trained predictive model. It never edits or schedules user records.
 */
export function buildProactiveBrief(data: Data, startDate = today(), horizonDays = 7): ProactiveBrief {
  const endDate = addDays(startDate, Math.max(1, Math.min(14, horizonDays)));
  const openTasks = (data.tasks || []).filter(t => !t.done && validDate(t.due));
  const studyItems = (data.study || []).filter((x: any) => !x.done && validDate(x.due));
  const signals: ProactiveSignal[] = [];

  const overdue = openTasks.filter(t => t.due < startDate);
  if (overdue.length) signals.push({
    id: "overdue-tasks", area: "Schedule", title: `${overdue.length} overdue task${overdue.length === 1 ? "" : "s"}`,
    detail: `Review ${overdue.slice(0, 3).map(t => t.title).join(", ")}. Reschedule only after checking what is still relevant.`, priority: "high"
  });

  const dueSoon = openTasks.filter(t => t.due >= startDate && t.due <= addDays(startDate, 2));
  const studySoon = studyItems.filter((x: any) => x.due >= startDate && x.due <= addDays(startDate, 2));
  if (dueSoon.length + studySoon.length >= 3) signals.push({
    id: "deadline-cluster", area: "Study", title: "Several deadlines are approaching",
    detail: `${dueSoon.length} open task${dueSoon.length === 1 ? "" : "s"} and ${studySoon.length} study item${studySoon.length === 1 ? "" : "s"} are due within three calendar days. Choose the highest-impact item first.`, priority: "high"
  });

  const scheduled = [...openTasks.map(t => ({ title: t.title, date: t.due, time: t.time, source: "task" })), ...studyItems.map((x: any) => ({ title: x.title || x.subject || "Study item", date: x.due, time: x.time, source: "study" }))];
  const timed = scheduled.filter(x => x.date >= startDate && x.date <= endDate && timeValue(x.time) !== null);
  const timeBuckets = new Map<string, typeof timed>();
  timed.forEach(item => {
    const key = `${item.date}:${item.time}`;
    timeBuckets.set(key, [...(timeBuckets.get(key) || []), item]);
  });
  for (const [key, items] of timeBuckets) {
    if (items.length > 1) {
      const date = key.slice(0, 10);
      const time = key.slice(11);
      signals.push({ id: `time-collision-${key}`, area: "Schedule", title: "Possible schedule collision", detail: `${items.map(x => x.title).join(" and ")} share ${time} on ${date}. Confirm whether these can both fit.`, priority: "high", date });
    }
  }

  const byDate = new Map<string, typeof scheduled>();
  scheduled.filter(x => x.date >= startDate && x.date <= endDate).forEach(item => byDate.set(item.date, [...(byDate.get(item.date) || []), item]));
  for (const [date, items] of byDate) {
    if (items.length >= 5) signals.push({ id: `busy-day-${date}`, area: "Schedule", title: `Busy day: ${date}`,
      detail: `${items.length} open tasks and study deadlines fall on this date. Consider moving non-urgent work or splitting large tasks.`, priority: items.length >= 7 ? "high" : "normal", date });
  }

  const recentCheckins = (data.checkins || []).filter((c: any) => validDate(c.date) && c.date >= addDays(startDate, -6) && c.date <= startDate);
  const sleep = recentCheckins.map((c: any) => Number(c.sleepHours)).filter((n: number) => Number.isFinite(n) && n > 0);
  const energy = recentCheckins.map((c: any) => Number(c.energy)).filter((n: number) => Number.isFinite(n) && n > 0);
  if (sleep.length >= 2) {
    const average = sleep.reduce((a: number, b: number) => a + b, 0) / sleep.length;
    if (average < 6.5) signals.push({ id: "recovery-load", area: "Recovery", title: "Consider protecting recovery time",
      detail: `Your recent logged sleep average is ${average.toFixed(1)} hours across ${sleep.length} check-ins. Consider a lighter plan and a consistent wind-down; this is not a health prediction or diagnosis.`, priority: "normal" });
  }
  if (energy.length >= 2 && energy.filter((n: number) => n <= 2).length >= 2) signals.push({ id: "low-energy-pattern", area: "Recovery", title: "Low energy recorded more than once",
    detail: "Keep optional activity flexible and review your check-ins. Seek professional advice if low energy persists or concerns you.", priority: "normal" });

  const month = startDate.slice(0, 7);
  const expenses = (data.expenses || []).filter((x: any) => String(x.date || "").startsWith(month));
  const budgets = (data.budgets || []).filter((b: any) => !b.month || b.month === month);
  for (const budget of budgets) {
    const limit = Number(budget.amount || 0);
    if (!limit || limit <= 0) continue;
    const spent = expenses.filter((x: any) => String(x.category || "").toLowerCase() === String(budget.category || "").toLowerCase()).reduce((sum: number, x: any) => sum + Number(x.amount || 0), 0);
    if (spent >= limit * 0.8) signals.push({ id: `budget-${budget.id}`, area: "Finance", title: `${budget.category || "Category"} budget nearly used`,
      detail: `₹${spent.toFixed(0)} of ₹${limit.toFixed(0)} is recorded this month. Check upcoming expenses before committing more.`, priority: spent > limit ? "high" : "normal" });
  }

  const days: PlannedDay[] = Array.from({ length: Math.max(1, Math.min(14, horizonDays)) }, (_, index) => {
    const date = addDays(startDate, index);
    const tasks = openTasks.filter(t => t.due === date).sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
    const studies = studyItems.filter((x: any) => x.due === date);
    const daySignals = signals.filter(s => s.date === date);
    const suggestions: string[] = [];
    if (tasks.length + studies.length >= 5) suggestions.push("Keep one flexible buffer and move a non-urgent item if needed.");
    if (daySignals.some(s => s.id.startsWith("time-collision"))) suggestions.push("Resolve the overlapping time entries before relying on this timetable.");
    if (tasks.length) suggestions.push(`Start with: ${tasks[0].title}.`);
    if (studies.length) suggestions.push(`Protect a focused block for: ${(studies[0] as any).title || (studies[0] as any).subject || "study"}.`);
    return { date, label: index === 0 ? "Today" : index === 1 ? "Tomorrow" : new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }), openTasks: tasks.length, studyDeadlines: studies.length, suggestions };
  });
  const tomorrow = days[1] || days[0];
  const high = signals.filter(s => s.priority === "high").length;
  return {
    generatedAt: new Date().toISOString(), horizonDays: days.length, signals, days, tomorrow,
    summary: signals.length ? `${signals.length} planning signal${signals.length === 1 ? "" : "s"} found; ${high} need early attention.` : "No urgent planning conflicts found in the records available. Keep plans flexible and update your entries as things change.",
    limitations: ["Uses only information already stored in Life-OS on this device.", "Schedule collisions require matching recorded start times; task durations and travel time are not available.", "Signals are rule-based planning prompts, not medical, financial or deadline guarantees. Nothing is changed automatically."]
  };
}


export type ProactiveKind = "morning" | "evening" | "weekly";

/** Builds a conversational check-in from recorded data without changing records. */
export function buildProactiveConversation(data: Data, kind: ProactiveKind, now = new Date()): string {
  const date = today();
  const openTasks = (data.tasks || []).filter(t => !t.done);
  const dueToday = openTasks.filter(t => t.due === date);
  const overdue = openTasks.filter(t => validDate(t.due) && t.due < date);
  const completedToday = (data.tasks || []).filter(t => t.done && t.completedOn === date);
  const studyOpen = (data.study || []).filter((x: any) => !x.done);
  const goals = (data.goals || []).filter((g: any) => Number(g.progress || 0) < 100);
  const recent = (data.proactiveHistory || []).slice(0, 8);
  const recentFollowups = recent.filter((x: any) => x.kind === kind).length;
  const dayLabel = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  if (kind === "morning") return [
    `Start my morning check-in for ${dayLabel}. Speak naturally and ask one question at a time.`,
    `Recorded commitments: ${dueToday.length} tasks due today; ${overdue.length} overdue; ${studyOpen.length} unfinished study items; ${goals.length} active goals.`,
    `Today's tasks: ${dueToday.slice(0, 8).map(t => `${t.title} at ${t.time || "unspecified time"}`).join("; ") || "No tasks due today."}`,
    "Ask how I am feeling, what is most important today, whether any commitments have changed, and what might get in the way. Help me choose realistic priorities. Do not create, move or delete records unless I explicitly approve. Distinguish recorded facts from assumptions."
  ].join("\n\n");
  if (kind === "evening") return [
    `Start my evening review for ${dayLabel}. Ask one question at a time and be supportive, not judgemental.`,
    `Recorded today: ${completedToday.length} tasks completed; ${dueToday.length} tasks still due today; ${overdue.length} overdue tasks.`,
    `Completed: ${completedToday.slice(0, 10).map(t => t.title).join("; ") || "No completed tasks were recorded today."}`,
    `Still open: ${dueToday.slice(0, 10).map(t => t.title).join("; ") || "No tasks currently marked due today."}`,
    "Ask what went well, what remains unfinished, what caused difficulty, whether any deadlines need attention, and what should be carried into tomorrow. Prepare a suggested plan, but ask before changing any records."
  ].join("\n\n");
  const weekStartDate = addDays(date, -6);
  const completedWeek = (data.tasks || []).filter(t => t.done && validDate(t.completedOn) && t.completedOn >= weekStartDate && t.completedOn <= date);
  const createdOrDueWeek = (data.tasks || []).filter(t => validDate(t.due) && t.due >= weekStartDate && t.due <= date);
  const feedback = (data.feedback || []).slice(0, 20);
  return [
    `Start my weekly life review for the seven days ending ${dayLabel}. Ask one question at a time.`,
    `Recorded weekly activity: ${completedWeek.length} tasks completed; ${createdOrDueWeek.length} tasks with due dates this week; ${overdue.length} currently overdue; ${studyOpen.length} unfinished study items; ${goals.length} active goals.`,
    `Recent feedback records available: ${feedback.length}.`,
    "Identify patterns only when supported by records. Review progress, unfinished work, study and career goals, routines, wellbeing check-ins and personal or spiritual goals where relevant and permitted. Ask whether my priorities have changed. Highlight uncertainty and missing information. Suggest a small number of realistic improvements and next-week priorities. Do not change records without my approval."
  ].join("\n\n");
}

export function buildProactiveDashboard(data: Data) {
  const brief = buildProactiveBrief(data);
  const date = today();
  const doneToday = (data.tasks || []).filter(t => t.done && t.completedOn === date).length;
  const openToday = (data.tasks || []).filter(t => !t.done && t.due === date).length;
  const overdue = (data.tasks || []).filter(t => !t.done && validDate(t.due) && t.due < date).length;
  const studyOpen = (data.study || []).filter((x: any) => !x.done).length;
  const activeGoals = (data.goals || []).filter((g: any) => Number(g.progress || 0) < 100).length;
  return { brief, doneToday, openToday, overdue, studyOpen, activeGoals };
}
