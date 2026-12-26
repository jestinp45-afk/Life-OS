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

const MONEY = String.raw`(\d[\d,]*(?:\.\d+)?)`;
const SPENT = new RegExp(String.raw`(?:spent|paid)\s*(?:₹|rs\.?\s*)?` + MONEY + String.raw`\s*(?:on|for)\s+(.+)`, "i");
const GOT = new RegExp(String.raw`(?:received|earned)\s*(?:₹|rs\.?\s*)?` + MONEY, "i");
const plain = (amount: string) => amount.replace(/,/g, "");

// Takes "tomorrow", "today" and "at 5pm" / "at 17:00" off the end of a reminder, in any order.
function reminder(rest: string) {
  let title = rest.trim(), time = "18:00", days = 0, timed = false, dated = false;
  for (;;) {
    let m: RegExpMatchArray | null;
    if (!dated && (m = title.match(/\s+(today|tomorrow)$/i))) {
      days = m[1].toLowerCase() === "tomorrow" ? 1 : 0;
      dated = true;
    } else if (!timed && (m = title.match(/\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i)) && (m[2] || m[3])) {
      let h = Number(m[1]);
      const min = Number(m[2] || 0), half = m[3]?.toLowerCase();
      if (min > 59 || (half ? h < 1 || h > 12 : h > 23)) break;
      if (half) h = (h % 12) + (half === "pm" ? 12 : 0);
      time = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      timed = true;
    } else break;
    title = title.slice(0, m.index).trim();
  }
  return { title, time, days };
}

// Offline understanding of a few simple English phrases.
export function extract(message: string): Action[] {
  const out: Action[] = [];
  message
    .replace(/\b([ap])\.m\.(?=\s+[A-Z])/g, "$1m.")
    .replace(/\b([ap])\.m\.?/gi, "$1m")
    // A full stop between digits is a decimal point, not the end of a sentence.
    .split(/(?:[;!\n]|\.(?!\d))+\s*|,?\s+and\s+(?=i\s)/i).forEach((s, i) => {
    const id = `${Date.now()}-${i}`;
    let m: RegExpMatchArray | null;
    let a: Action | null = null;
    if ((m = s.match(SPENT))) a = record(id, "expenses", { amount: plain(m[1]), label: m[2], category: m[2] });
    else if ((m = s.match(GOT))) a = record(id, "income", { amount: plain(m[1]), label: "Income" });
    else if ((m = s.match(/slept\s*(?:for\s*)?(\d+(?:\.\d+)?)\s*h/i))) a = record(id, "checkins", { sleepHours: m[1] });
    else if ((m = s.match(/\bi (?:ate|had) (.+?) for (?:breakfast|lunch|dinner)/i))) a = record(id, "meals", { name: m[1] });
    else if ((m = s.match(/remind me to (.+)$/i))) {
      const r = reminder(m[1]);
      a = { id, type: "task", title: text(r.title), due: addDays(today(), r.days), time: r.time, priority: "normal", repeat: "None" };
    } else if ((m = s.match(/^remember (?:that )?(.+)/i))) a = { id, type: "memory", text: text(m[1]) };
    if (a) out.push(a);
  });
  return out.slice(0, 8);
}
