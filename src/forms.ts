import { today } from "./dates";

export type Kind = "task" | "expense" | "income" | "budget" | "bible" | "study" | "goal" | "checkin" | "meal" | "med" | "prayer" | "journal" | "skincare" | "relationship" | "habit" | "document" | "watch";
export type ListKey = "tasks" | "expenses" | "income" | "budgets" | "bibleReadings" | "study" | "goals" | "checkins" | "meals" | "medications" | "prayers" | "journal" | "habits" | "documents" | "watchlist" | "memory";
type FieldDef = { k: string; label: string; type?: string; options?: string[]; required?: boolean };

const AREAS = ["Personal", "Study", "Career", "Health", "Finance", "Spiritual", "Relationships", "Digital"];
const note = (label: string): FieldDef[] => [{ k: "title", label: "Title", required: true }, { k: "note", label }, { k: "date", label: "Date", type: "date" }];

export const FORMS: Record<Kind, { list: ListKey; name: string; fields: FieldDef[] }> = {
  task: { list: "tasks", name: "task", fields: [{ k: "title", label: "Task title", required: true }, { k: "area", label: "Area", options: AREAS }, { k: "due", label: "Due date", type: "date", required: true }, { k: "time", label: "Time", type: "time", required: true }, { k: "priority", label: "Priority", options: ["normal", "low", "high", "urgent"] }, { k: "repeat", label: "Repeat", options: ["None", "Daily", "Weekly"] }, { k: "remind", label: "Remind me", type: "checkbox" }] },
  expense: { list: "expenses", name: "expense", fields: [{ k: "label", label: "Description", required: true }, { k: "amount", label: "Amount ₹", type: "number", required: true }, { k: "date", label: "Date", type: "date" }, { k: "category", label: "Category" }] },
  income: { list: "income", name: "income", fields: [{ k: "label", label: "Description", required: true }, { k: "amount", label: "Amount ₹", type: "number", required: true }, { k: "date", label: "Date", type: "date" }] },
  budget: { list: "budgets", name: "monthly budget", fields: [{ k: "category", label: "Budget category", required: true }, { k: "amount", label: "Monthly limit ₹", type: "number", required: true }, { k: "month", label: "Month (leave empty for every month)", type: "month" }] },
  bible: { list: "bibleReadings", name: "Bible reading", fields: [{ k: "passage", label: "Passage (e.g. John 3:16-21)", required: true }, { k: "date", label: "Reading date", type: "date" }, { k: "reflection", label: "Reflection / notes" }] },
  study: { list: "study", name: "study item", fields: [{ k: "title", label: "Assignment / subject", required: true }, { k: "type", label: "Type", options: ["Assignment", "Exam", "Revision", "Course"] }, { k: "due", label: "Due date", type: "date" }] },
  goal: { list: "goals", name: "goal", fields: [{ k: "title", label: "Goal", required: true }, { k: "area", label: "Area", options: AREAS }, { k: "target", label: "Target date", type: "date" }] },
  checkin: { list: "checkins", name: "check-in", fields: [{ k: "date", label: "Date", type: "date" }, { k: "mood", label: "Mood", options: ["", "1", "2", "3", "4", "5"] }, { k: "sleepHours", label: "Sleep hours", type: "number" }, { k: "energy", label: "Energy", options: ["", "1", "2", "3", "4", "5"] }, { k: "note", label: "Notes" }] },
  meal: { list: "meals", name: "meal", fields: [{ k: "name", label: "Meal", required: true }, { k: "calories", label: "Estimated calories", type: "number" }, { k: "date", label: "Date", type: "date" }] },
  med: { list: "medications", name: "medication", fields: [{ k: "name", label: "Medicine name", required: true }, { k: "instruction", label: "Prescription instruction" }, { k: "time", label: "Reminder time", type: "time", required: true }, { k: "refill", label: "Refill date", type: "date" }] },
  prayer: { list: "prayers", name: "prayer note", fields: note("Note") },
  journal: { list: "journal", name: "journal entry", fields: note("Note") },
  skincare: { list: "journal", name: "skincare note", fields: note("Product / reaction / notes") },
  relationship: { list: "journal", name: "relationship reflection", fields: note("Note") },
  habit: { list: "habits", name: "habit", fields: [{ k: "name", label: "Habit name", required: true }, { k: "area", label: "Area", options: AREAS }, { k: "time", label: "Preferred time", type: "time" }] },
  document: { list: "documents", name: "document note", fields: [{ k: "name", label: "Document title", required: true }, { k: "notes", label: "Summary / action items" }] },
  watch: { list: "watchlist", name: "watchlist item", fields: [{ k: "symbol", label: "Ticker / research topic", required: true }, { k: "note", label: "Research notes" }] },
};

export const defaults = (kind: Kind): any => {
  const base: any = { date: today() };
  if (kind === "task") return { ...base, due: today(), time: "09:00", priority: "normal", area: "Personal", repeat: "None", remind: true };
  if (kind === "study") return { ...base, due: today(), type: "Assignment" };
  if (kind === "med") return { ...base, time: "09:00" };
  if (kind === "budget") return { ...base, month: "" };
  if (kind === "goal" || kind === "habit") return { ...base, area: "Personal" };
  return base;
};

