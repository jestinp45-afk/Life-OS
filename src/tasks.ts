import { addDays, today } from "./dates";
import type { Task } from "./types";

// Completing a repeating task creates the next occurrence; un-ticking removes it again.
export function toggleTask(tasks: Task[], id: string, done: boolean, newId: string): Task[] {
  const task = tasks.find(t => t.id === id);
  if (!task || task.done === done) return tasks;
  if (!done) {
    return tasks
      .filter(t => !(t.id === task.nextId && !t.done))
      .map(t => (t.id === id ? { ...t, done: false, completedOn: undefined, nextId: undefined } : t));
  }
  const step = task.repeat === "Daily" ? 1 : task.repeat === "Weekly" ? 7 : 0;
  const nextExists = tasks.some(t => t.id === task.nextId);
  const finished: Task = { ...task, done: true, completedOn: today(), nextId: step ? (nextExists ? task.nextId : newId) : undefined };
  const updated = tasks.map(t => (t.id === id ? finished : t));
  if (!step || nextExists) return updated;
  let due = addDays(task.due || today(), step);
  while (due <= today()) due = addDays(due, step);
  return [{ ...task, id: newId, due, done: false, completedOn: undefined, nextId: undefined }, ...updated];
}
