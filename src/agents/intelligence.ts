import { addDays, today, weekStart } from "../dates";
import { buildPatternsForGroups } from "../patterns";
import type { Data, Group } from "../types";

export type IntelligenceInsight = { id: string; area: string; title: string; detail: string; priority: "high" | "normal" | "low" };

const count = (rows: any[]) => rows.length;
const doneDate = (t: any) => t.completedOn || t.due;

/** Local-first personal intelligence. It only analyses records already stored on this device. */
export function buildPersonalIntelligence(d: Data, allowedGroups?: Group[]) {
  const allowed = (group: Group) => !allowedGroups || allowedGroups.includes(group);
  const tasks = allowed("tasks") ? d.tasks : [];
  const study = allowed("study") ? d.study : [];
  const checkins = allowed("health") ? d.checkins : [];
  const goals = d.goals.filter(g =>
    (allowed("personal") && ["Personal", "Relationships", "Digital", "Spiritual"].includes(g.area)) ||
    (allowed("health") && g.area === "Health") ||
    (allowed("study") && ["Study", "Career"].includes(g.area)) ||
    (allowed("money") && g.area === "Finance")
  );
  const start = weekStart();
  const tasksDone = tasks.filter(t => t.done && doneDate(t) >= start && doneDate(t) <= today());
  const tasksDue = tasks.filter(t => !t.done && t.due <= addDays(today(), 3));
  const studyDone = study.filter(x => x.done && (x.completedOn || x.due) >= start);
  const goalOpen = goals.filter(g => Number(g.progress || 0) < 100);
  const goalStalled = goalOpen.filter(g => Number(g.progress || 0) === 0);
  const sleepRows = checkins.filter(c => c.date >= addDays(today(), -6)).map(c => Number(c.sleepHours)).filter(n => n > 0);
  const sleepAvg = sleepRows.length ? sleepRows.reduce((a, b) => a + b, 0) / sleepRows.length : null;
  const patterns = buildPatternsForGroups(d, allowedGroups || ["tasks", "study", "health", "money", "personal", "documents"]).slice(0, 6);
  const insights: IntelligenceInsight[] = [];
  if (tasksDue.length) insights.push({ id: "near-deadlines", area: "Productivity", title: `${count(tasksDue)} task${tasksDue.length === 1 ? "" : "s"} due soon`, detail: "Choose one priority and schedule a realistic first step. Move dates that no longer fit.", priority: tasksDue.some(t => t.due < today()) ? "high" : "normal" });
  if (goalStalled.length) insights.push({ id: "goal-start", area: "Goals", title: `${count(goalStalled)} goal${goalStalled.length === 1 ? "" : "s"} not started`, detail: `Pick a 10–20 minute starter action for ${goalStalled.slice(0, 2).map(g => g.title).join(" and ")}.`, priority: "normal" });
  if (sleepAvg !== null && sleepAvg < 7) insights.push({ id: "sleep-pattern", area: "Recovery", title: "Sleep may need attention", detail: `Your recent logged average is ${sleepAvg.toFixed(1)} hours. Consider a consistent wind-down; this is a pattern, not a diagnosis.`, priority: "normal" });
  if (tasksDone.length >= 3) insights.push({ id: "momentum", area: "Progress", title: "You are building momentum", detail: `${tasksDone.length} tasks completed this week. Keep the next step small and repeatable.`, priority: "low" });
  const maySharePersonal = allowed("personal");
  const feedback = maySharePersonal && Array.isArray(d.feedback) ? d.feedback.slice(0, 100) : [];
  const liked = feedback.filter(f => f.rating === "helpful").length;
  const skipped = feedback.filter(f => f.rating === "not-helpful").length;
  const feedbackGuidance = feedback.length && skipped > liked
    ? "Keep recommendations to one practical step and ask before expanding."
    : "Offer a small number of clear, practical next steps.";
  const preferences = maySharePersonal ? [
    d.settings.profile.focus ? `Best focus time: ${d.settings.profile.focus}` : "",
    d.settings.profile.wake ? `Wake time: ${d.settings.profile.wake}` : "",
    d.settings.profile.sleep ? `Sleep time: ${d.settings.profile.sleep}` : "",
    d.settings.profile.goals ? `Stated goals: ${d.settings.profile.goals}` : "",
    d.settings.profile.instructions ? `Working preference: ${d.settings.profile.instructions}` : "",
  ].filter(Boolean) : [];
  return {
    generatedAt: new Date().toISOString(),
    progress: { tasksCompletedThisWeek: tasksDone.length, studyItemsCompletedThisWeek: studyDone.length, openGoals: goalOpen.length, goalsStarted: goalOpen.length - goalStalled.length, recentSleepAverageHours: sleepAvg },
    preferences,
    insights,
    patterns: patterns.map(p => ({ title: p.title, detail: p.detail })),
    feedback: { helpful: liked, notHelpful: skipped, total: feedback.length },
    feedbackGuidance,
    nextActions: [
      ...tasksDue.slice(0, 2).map(t => `Schedule: ${t.title}`),
      ...goalStalled.slice(0, 1).map(g => `Start goal: ${g.title}`),
      ...(sleepAvg !== null && sleepAvg < 7 ? ["Protect a consistent wind-down period"] : []),
    ].slice(0, 4),
  };
}

export function feedbackForReply(d: Data, chatId: string, rating: "helpful" | "not-helpful") {
  const existing = (d.feedback || []).filter(f => f.chatId !== chatId);
  return [...existing, { id: `${chatId}:${rating}`, chatId, rating, createdAt: new Date().toISOString() }].slice(-100);
}
