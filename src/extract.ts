// Turns what you say into records for the agents. Nothing is saved until you approve it.
import { addDays, today } from "./dates";
import type { Action, AgentId } from "./types";

const AGENT: Record<string, AgentId> = { expenses: "finance", income: "finance", checkins: "sleep", meals: "diet" };
const num = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= max ? n : 0; };
const text = (v: unknown) => String(v ?? "").trim().slice(0, 120);

export function record(id: string, list: string, raw: any): Action | null {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw?.date) ? raw.date : today();
  let data: any = null, label = "";
  if ((list === "expenses" || list === "income") && num(raw?.amount, 1e9)) {
    data = { label: text(raw.label) || list, amount: num(raw.amount, 1e9), category: text(raw.category), date };
    label = `${list === "income" ? "Income" : "Expense"}: ₹${data.amount} · ${data.label}`;
  } else if (list === "checkins") {
    data = { date, sleepHours: num(raw?.sleepHours, 24) || "", mood: num(raw?.mood, 5) || "", energy: num(raw?.energy, 5) || "" };
    if (!data.sleepHours && !data.mood && !data.energy) return null;
    label = `Check-in: sleep ${data.sleepHours || "–"}h · mood ${data.mood || "–"} · energy ${data.energy || "–"}`;
  } else if (list === "meals" && text(raw?.name)) {
    data = { name: text(raw.name), calories: num(raw.calories, 10000) || "", date };
    label = `Meal: ${data.name}`;
  }
  return data ? { id, type: "record", list: list as "meals", agent: AGENT[list], label, data } : null;
}

// Offline understanding of a few simple English phrases.
export function extract(message: string): Action[] {
  const out: Action[] = [];
  message.split(/[.;!\n]+\s*|,?\s+and\s+(?=i\s)/i).forEach((s, i) => {
    const id = `${Date.now()}-${i}`;
    let m: RegExpMatchArray | null;
    let a: Action | null = null;
    if ((m = s.match(/(?:spent|paid)\s*(?:₹|rs\.?\s*)?(\d+)\s*(?:on|for)\s+(.+)/i))) a = record(id, "expenses", { amount: m[1], label: m[2], category: m[2] });
    else if ((m = s.match(/(?:received|earned)\s*(?:₹|rs\.?\s*)?(\d+)/i))) a = record(id, "income", { amount: m[1], label: "Income" });
    else if ((m = s.match(/slept\s*(?:for\s*)?(\d+(?:\.\d+)?)\s*h/i))) a = record(id, "checkins", { sleepHours: m[1] });
    else if ((m = s.match(/\bi (?:ate|had) (.+?) for (?:breakfast|lunch|dinner)/i))) a = record(id, "meals", { name: m[1] });
    else if ((m = s.match(/remind me to (.+?)(?:\s+(tomorrow))?(?:\s+at (\d{1,2}):(\d{2}))?$/i))) {
      const h = Number(m[3]);
      a = { id, type: "task", title: text(m[1]), due: m[2] ? addDays(today(), 1) : today(), time: m[3] && h < 24 && Number(m[4]) < 60 ? `${String(h).padStart(2, "0")}:${m[4]}` : "18:00", priority: "normal", repeat: "None" };
    } else if ((m = s.match(/^remember (?:that )?(.+)/i))) a = { id, type: "memory", text: text(m[1]) };
    if (a) out.push(a);
  });
  return out.slice(0, 8);
}
