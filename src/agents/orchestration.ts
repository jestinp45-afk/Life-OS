import type { AgentId, Data, Group } from "../types";
import { today } from "../dates";
import { buildProactiveBrief } from "./proactive";
import { coordinateAgents, type CollaborationPlan } from "./collaboration";

export type OrchestrationItem = {
  id: string; kind: "existing-task" | "study" | "review"; title: string;
  date: string; time?: string; priority: "high" | "normal" | "low";
  reason: string; source: "tasks" | "study" | "central-brain";
  requiresApproval: true;
};
export type CentralOrchestration = {
  coordinator: "central-brain"; generatedAt: string; horizonDays: number;
  collaboration: CollaborationPlan; selected: OrchestrationItem[];
  deferred: OrchestrationItem[]; conflicts: string[]; summary: string;
  safeguards: string[];
};
const rank = (p: string) => p === "urgent" || p === "high" ? 0 : p === "normal" ? 1 : 2;
const validDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Central Brain orchestration. This is a read-only decision-support pass;
 * it ranks existing commitments and specialist advice but never edits or schedules data. */
export function buildCentralOrchestration(data: Data, request = "balanced daily plan", groups: Group[] = (Object.keys(data.settings.share) as Group[]).filter(g => data.settings.share[g]), startDate = today(), limit = 8, selectedAgentIds?: AgentId[]): CentralOrchestration {
  const collaboration = coordinateAgents(data, request, groups, selectedAgentIds);
  // The proactive signal builder is shared by several screens; pass it a scoped data view so
  // disabled or unrelated groups cannot leak into this request's Central Brain plan.
  const proactive = buildProactiveBrief({
    ...data,
    tasks: groups.includes("tasks") ? data.tasks : [],
    study: groups.includes("study") ? data.study : [],
    checkins: groups.includes("health") ? data.checkins : [],
    expenses: groups.includes("money") ? data.expenses : [],
    budgets: groups.includes("money") ? data.budgets : [],
  }, startDate, 7);
  const items: OrchestrationItem[] = [];
  if (groups.includes("tasks")) for (const task of data.tasks.filter(t => !t.done && validDate(t.due))) {
    if (task.due > proactive.days[proactive.days.length - 1]?.date) continue;
    const overdue = task.due < startDate;
    items.push({ id: `task:${task.id}`, kind: "existing-task", title: task.title, date: task.due, time: task.time,
      priority: overdue || task.priority === "urgent" || task.priority === "high" ? "high" : task.priority === "low" ? "low" : "normal",
      reason: overdue ? "Overdue commitment; verify it is still relevant." : "Existing task; preserve its current due date unless you choose to change it.", source: "tasks", requiresApproval: true });
  }
  if (groups.includes("study")) for (const study of data.study.filter((x: any) => !x.done && validDate(x.due))) {
    if (study.due > proactive.days[proactive.days.length - 1]?.date) continue;
    items.push({ id: `study:${study.id}`, kind: "study", title: study.title || study.subject || "Study item", date: study.due, time: study.time,
      priority: study.due < startDate ? "high" : "normal", reason: "Study deadline; break the work into manageable sessions.", source: "study", requiresApproval: true });
  }
  for (const signal of proactive.signals.filter(s => s.priority !== "low")) items.push({ id: `signal:${signal.id}`, kind: "review", title: signal.title, date: signal.date || startDate,
    priority: signal.priority, reason: signal.detail, source: "central-brain", requiresApproval: true });
  const unique = [...new Map(items.map(x => [x.id, x])).values()].sort((a,b) => a.date.localeCompare(b.date) || rank(a.priority)-rank(b.priority) || (a.time || "99:99").localeCompare(b.time || "99:99"));
  const selected = unique.slice(0, Math.max(1, Math.min(12, limit)));
  const deferred = unique.slice(selected.length);
  const conflicts = collaboration.conflicts.map(c => `${c.description} ${c.resolution}`);
  for (const signal of proactive.signals.filter(s => s.title.toLowerCase().includes("collision"))) conflicts.push(signal.detail);
  return { coordinator: "central-brain", generatedAt: new Date().toISOString(), horizonDays: 7, collaboration, selected, deferred, conflicts,
    summary: `Central Brain reviewed ${unique.length} commitments and ${collaboration.proposals.length} specialist proposals. ${selected.length} items are prioritised for review; ${deferred.length} are deferred. Nothing has been changed.`,
    safeguards: ["Central Brain is the sole coordinator; specialists do not call, message or delegate to one another.", "Only user-enabled data groups are considered; private journals, prayer notes and raw relationship reflections are excluded.", "The plan ranks existing records and suggestions only. It does not create, move, complete or delete tasks.", "Every proposed change requires explicit user approval in the app.", "Health, medication and financial recommendations are informational, not diagnoses or transactions.", "Dates and priorities are heuristic; verify them before acting."] };
}
