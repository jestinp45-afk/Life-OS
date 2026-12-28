import { addDays, today, weekStart } from "./dates";
import type { Data } from "./types";

export type AdaptiveSummary = { helpful:number; notHelpful:number; preferredStartHour:number|null; completionRate:number|null; bestTaskArea:string|null; observations:string[] };
/** Transparent, local-only adaptation. It learns from explicit feedback and logged completion data, not hidden profiling. */
export function buildAdaptiveSummary(data: Data): AdaptiveSummary {
  const feedback = data.feedback || [];
  const tasks = data.tasks.filter(task => task.done && (task.completedOn || task.due) >= addDays(today(), -27));
  const areaCounts = new Map<string, number>();
  const hourCounts = new Map<number, number>();
  tasks.forEach(task => {
    const area = String(task.area || "Personal"); areaCounts.set(area, (areaCounts.get(area) || 0) + 1);
    const hour = Number(String(task.time || "").slice(0,2)); if (Number.isFinite(hour) && hour >= 0 && hour <= 23) hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
  });
  const bestTaskArea = [...areaCounts.entries()].sort((a,b) => b[1]-a[1])[0]?.[0] || null;
  const preferredStartHour = [...hourCounts.entries()].sort((a,b) => b[1]-a[1])[0]?.[0] ?? null;
  const recentTasks = data.tasks.filter(task => task.due >= weekStart() && task.due <= today());
  const completionRate = recentTasks.length ? Math.round(recentTasks.filter(task => task.done).length / recentTasks.length * 100) : null;
  const helpful = feedback.filter(item => item.rating === "helpful").length;
  const notHelpful = feedback.filter(item => item.rating === "not-helpful").length;
  const observations: string[] = [];
  if (helpful + notHelpful >= 3) observations.push(helpful > notHelpful ? "Your recent feedback favours the current recommendation style." : helpful < notHelpful ? "Several recent recommendations were marked unhelpful; review your My Style preferences." : "Your feedback is balanced; more ratings will clarify preferences.");
  if (preferredStartHour !== null && tasks.length >= 3) observations.push(`Most logged completions in the last 28 days were scheduled around ${String(preferredStartHour).padStart(2,"0")}:00. This is a scheduling clue, not proof of your most productive time.`);
  if (completionRate !== null) observations.push(`You completed ${completionRate}% of tasks due this week that you recorded in Life-OS.`);
  if (bestTaskArea && tasks.length >= 3) observations.push(`${bestTaskArea} has the most logged completions in your recent records.`);
  if (!observations.length) observations.push("Log tasks and rate recommendations to build transparent personal patterns. Nothing is inferred from activity outside Life-OS.");
  return { helpful, notHelpful, preferredStartHour, completionRate, bestTaskArea, observations };
}
