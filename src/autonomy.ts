import { uid } from "./util";
import { today } from "./dates";
import type { Data, Priority } from "./types";

export type ActionOperation = "task.create" | "task.complete" | "study.create" | "study.complete" | "goal.create" | "goal.progress";
export type ActionLevel = "autonomous" | "restricted" | "prohibited";
export type ActionStatus = "pending" | "executed" | "rejected" | "blocked" | "undone";
export type LifeAction = {
  id: string; operation: ActionOperation | string; level: ActionLevel; status: ActionStatus;
  title: string; description: string; payload: Record<string, any>; createdAt: string;
  executedAt?: string; before?: Record<string, any>; result?: string; reason?: string;
};
export type LifeActionLog = { id: string; actionId: string; operation: string; title: string; createdAt: string; undoneAt?: string; before?: Record<string, any>; after?: Record<string, any> };

const prohibitedTerms = /\b(pay|payment|transfer money|change medication|change dosage|stop medication|delete social|delete account|place trade|buy shares|sell shares)\b/i;
export function classifyLifeAction(operation: string, text = ""): { level: ActionLevel; reason: string } {
  if (prohibitedTerms.test(`${operation} ${text}`)) return { level: "prohibited", reason: "This operation is outside Life-OS autonomous permissions. Medication changes, payments, trades and destructive external actions are not performed autonomously." };
  if (operation === "task.create") return { level: "autonomous", reason: "Creating a local, reversible task is a low-risk operation." };
  if (operation === "goal.create" || operation === "study.create" || operation === "task.complete" || operation === "study.complete" || operation === "goal.progress") return { level: "restricted", reason: "This changes a tracked commitment or progress record and requires your approval." };
  return { level: "prohibited", reason: "Unsupported operation. No action was taken." };
}

export function proposeLifeAction(operation: string, payload: Record<string, any>, now = new Date()): LifeAction {
  const title = String(payload.title || payload.name || operation).trim().slice(0, 120);
  const classification = classifyLifeAction(operation, `${title} ${payload.description || ""}`);
  return { id: uid(), operation, level: classification.level, status: classification.level === "prohibited" ? "blocked" : "pending", title, description: classification.reason, payload, createdAt: now.toISOString(), reason: classification.reason };
}

export function executeLifeAction(data: Data, action: LifeAction, approved = false, now = new Date()): Data {
  if (action.level === "prohibited" || action.status === "blocked") throw new Error(action.reason || "This action is prohibited.");
  if (action.level === "restricted" && !approved) throw new Error("Approval is required before this action can run.");
  if (action.status !== "pending") throw new Error("This action has already been processed.");
  const p = action.payload || {}; const before: Record<string, any> = {}; const timestamp = now.toISOString();
  let next: Data = { ...data };
  if (action.operation === "task.create") {
    const title = String(p.title || "").trim(); if (!title) throw new Error("A task title is required.");
    const task = { id: uid(), title: title.slice(0, 120), area: String(p.area || "Personal"), due: /^\d{4}-\d{2}-\d{2}$/.test(p.due) ? p.due : today(), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(p.time) ? p.time : "09:00", priority: (["urgent","high","normal","low"].includes(p.priority) ? p.priority : "normal") as Priority, done: false, repeat: "None", remind: true };
    next = { ...next, tasks: [task, ...next.tasks] }; before.createdTaskId = task.id;
  } else if (action.operation === "task.complete") {
    const item = next.tasks.find(x => x.id === p.id); if (!item) throw new Error("Task not found."); before.task = { ...item };
    next = { ...next, tasks: next.tasks.map(x => x.id === p.id ? { ...x, done: true, completedOn: today() } : x) };
  } else if (action.operation === "study.create") {
    const title = String(p.title || "").trim(); if (!title) throw new Error("An assignment or study item title is required.");
    const studyItem = { id: uid(), title: title.slice(0, 120), type: String(p.type || "Assignment"), due: /^\d{4}-\d{2}-\d{2}$/.test(p.due) ? p.due : today(), done: false, createdAt: timestamp };
    next = { ...next, study: [studyItem, ...next.study] }; before.createdStudyId = studyItem.id;
  } else if (action.operation === "study.complete") {
    const item = next.study.find((x: any) => x.id === p.id); if (!item) throw new Error("Study item not found."); before.study = { ...item };
    next = { ...next, study: next.study.map((x: any) => x.id === p.id ? { ...x, done: true, completedOn: today() } : x) };
  } else if (action.operation === "goal.create") {
    const title = String(p.title || "").trim(); if (!title) throw new Error("A goal title is required.");
    const goal = { id: uid(), title: title.slice(0, 120), area: String(p.area || "Personal"), target: /^\d{4}-\d{2}-\d{2}$/.test(p.target) ? p.target : "", progress: 0, createdAt: timestamp };
    next = { ...next, goals: [goal, ...next.goals] }; before.createdGoalId = goal.id;
  } else if (action.operation === "goal.progress") {
    const item = next.goals.find((x: any) => x.id === p.id); if (!item) throw new Error("Goal not found."); before.goal = { ...item };
    const progress = Math.max(0, Math.min(100, Number(p.progress))); if (!Number.isFinite(progress)) throw new Error("Progress must be between 0 and 100.");
    next = { ...next, goals: next.goals.map((x: any) => x.id === p.id ? { ...x, progress } : x) };
  } else throw new Error("Unsupported action. Nothing was changed.");
  const log: LifeActionLog = { id: uid(), actionId: action.id, operation: action.operation, title: action.title, createdAt: timestamp, before };
  return { ...next, actionRequests: (next.actionRequests || []).map((x: LifeAction) => x.id === action.id ? { ...x, status: "executed", executedAt: timestamp, before, result: "Completed and recorded locally." } : x), actionHistory: [log, ...(next.actionHistory || [])].slice(0, 300) };
}

export function undoLifeAction(data: Data, logId: string): Data {
  const log = (data.actionHistory || []).find((x: LifeActionLog) => x.id === logId);
  if (!log || log.undoneAt) throw new Error("This action cannot be undone.");
  let next: Data = { ...data };
  if (log.operation === "task.create") next = { ...next, tasks: next.tasks.filter(t => t.id !== log.before?.createdTaskId) };
  else if (log.operation === "goal.create") next = { ...next, goals: next.goals.filter((g: any) => g.id !== log.before?.createdGoalId) };
  else if (log.operation === "task.complete" && log.before?.task) next = { ...next, tasks: next.tasks.map(t => t.id === log.before.task.id ? log.before.task : t) };
  else if (log.operation === "study.create") next = { ...next, study: next.study.filter((x: any) => x.id !== log.before?.createdStudyId) };
  else if (log.operation === "study.complete" && log.before?.study) next = { ...next, study: next.study.map((x: any) => x.id === log.before.study.id ? log.before.study : x) };
  else if (log.operation === "goal.progress" && log.before?.goal) next = { ...next, goals: next.goals.map((g: any) => g.id === log.before.goal.id ? log.before.goal : g) };
  else throw new Error("No recovery path is available for this action.");
  return { ...next, actionHistory: next.actionHistory.map((x: LifeActionLog) => x.id === logId ? { ...x, undoneAt: new Date().toISOString() } : x), actionRequests: next.actionRequests.map((x: LifeAction) => x.id === log.actionId ? { ...x, status: "undone" } : x) };
}
