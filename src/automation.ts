import { addDays, today } from "./dates";
import type { Data, Priority, Task } from "./types";

export type ParsedTask = { title: string; area: string; due: string; time: string; priority: Priority; repeat: string };
export type TaskConflict = { kind: "duplicate" | "time"; taskId: string; title: string; detail: string };

const priorityFrom = (s: string): Priority => /\b(urgent|asap|immediately)\b/i.test(s) ? "urgent" : /\b(high priority|important)\b/i.test(s) ? "high" : /\b(low priority)\b/i.test(s) ? "low" : "normal";
const areaFrom = (s: string) => /\b(study|exam|assignment|revision|class)\b/i.test(s) ? "Study" : /\b(work|career|job|project)\b/i.test(s) ? "Career" : /\b(health|workout|exercise|walk|medicine)\b/i.test(s) ? "Health" : /\b(money|bill|budget|finance)\b/i.test(s) ? "Finance" : "Personal";

/** Converts a short natural-language request into a reviewable local task proposal. */
export function parseTaskRequest(input: string, now = new Date()): ParsedTask[] {
  const raw = input.trim().replace(/^(please\s+)?(add|create|remind me to|make a task to|schedule)\s+/i, "");
  if (!raw) return [];
  const dateMatch = raw.match(/\b(today|tomorrow|next week)\b/i);
  const due = dateMatch ? dateMatch[1].toLowerCase() === "today" ? today() : dateMatch[1].toLowerCase() === "tomorrow" ? addDays(today(), 1) : addDays(today(), 7) : today();
  const timeMatch = raw.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
  let time = "09:00";
  if (timeMatch) { let h = Number(timeMatch[1]) % 12; if (timeMatch[3].toLowerCase() === "pm") h += 12; time = `${String(h).padStart(2,"0")}:${timeMatch[2] || "00"}`; }
  const title = raw.replace(/\b(today|tomorrow|next week|urgent|asap|high priority|low priority|at\s+\d{1,2}(:\d{2})?\s*(am|pm))\b/ig, "").replace(/[,.]+$/," ").trim() || raw;
  return [{ title: title.charAt(0).toUpperCase() + title.slice(1), area: areaFrom(raw), due, time, priority: priorityFrom(raw), repeat: /\bdaily\b/i.test(raw) ? "Daily" : /\bweekly\b/i.test(raw) ? "Weekly" : "None" }];
}

export function detectTaskConflicts(tasks: Task[], proposed: ParsedTask): TaskConflict[] {
  const title = proposed.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  return tasks.filter(t => !t.done).flatMap(t => {
    const other = t.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const duplicate = other === title || (title.length > 5 && (other.includes(title) || title.includes(other)));
    const sameSlot = t.due === proposed.due && t.time === proposed.time;
    return [
      ...(duplicate ? [{kind:"duplicate" as const,taskId:t.id,title:t.title,detail:"A similar open task already exists."}] : []),
      ...(!duplicate && sameSlot ? [{kind:"time" as const,taskId:t.id,title:t.title,detail:"Another open task is scheduled for the same date and time."}] : []),
    ];
  });
}

export function goalToSubtasks(title: string, area: string, target = ""): ParsedTask[] {
  const clean = title.trim(); if (!clean) return [];
  const due = /^\d{4}-\d{2}-\d{2}$/.test(target) ? target : today();
  const steps = [`Define the first milestone for ${clean}`, `Complete the first practical step for ${clean}`, `Review progress and adjust the plan for ${clean}`];
  return steps.map((title, i) => ({ title, area, due: i === 0 ? today() : due, time: "09:00", priority: i === 0 ? "high" : "normal", repeat: "None" }));
}

export function rescheduleOverdue(tasks: Task[], from = today()): Task[] {
  const open = tasks.filter(t => !t.done && t.due < from).sort((a,b) => ({urgent:0,high:1,normal:2,low:3}[a.priority]-({urgent:0,high:1,normal:2,low:3}[b.priority])));
  return tasks.map(t => {
    if (t.done || t.due >= from) return t;
    const index = open.findIndex(x => x.id === t.id);
    return { ...t, due: addDays(from, Math.floor(index / 3)), time: t.time || "09:00" };
  });
}

export function runAutomationRules(data: Data, now = new Date()) {
  const rules = Array.isArray(data.automationRules) ? data.automationRules : [];
  const events: any[] = [];
  const tasks = data.tasks.map(t => {
    const rule = rules.find((r: any) => r.enabled && r.trigger === "overdue" && !t.done && t.due < today());
    if (!rule || t.automationHandled === today()) return t;
    events.push({ id: `${rule.id}:${t.id}:${today()}`, ruleId: rule.id, taskId: t.id, status: "suggested", createdAt: now.toISOString(), message: `Review overdue task: ${t.title}` });
    return { ...t, automationHandled: today() };
  });
  return { tasks, events };
}
