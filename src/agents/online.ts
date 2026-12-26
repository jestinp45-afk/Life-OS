import { isToday, thisMonth, today } from "../dates";
import type { Data } from "../types";

// Saved data leaves the phone only when sensitive sharing is on. Journal and prayer notes never do.
export function buildContext(d: Data) {
  if (!d.settings.shareSensitive) return {};
  return {
    today: today(),
    openTasks: d.tasks.filter(t => !t.done).slice(0, 20).map(t => ({ title: t.title, due: t.due, time: t.time, priority: t.priority })),
    study: d.study.filter(x => !x.done).slice(0, 10).map(x => ({ title: x.title, due: x.due })),
    recentCheckins: d.checkins.slice(0, 7).map(c => ({ date: c.date, mood: c.mood, energy: c.energy, sleepHours: c.sleepHours })),
    medications: d.medications.map(m => ({ name: m.name, time: m.time, takenToday: isToday(m.takenAt) })),
    monthExpenses: d.expenses.filter(x => x.date?.startsWith(thisMonth())).reduce((s, x) => s + Number(x.amount || 0), 0),
  };
}

export async function askOnline(message: string, data: Data, token: string): Promise<string> {
  const base = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "");
  if (!base) throw Error("No AI server address was set when this app was built.");
  if (!token) throw Error("Sign in first.");
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message, context: buildContext(data) }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(body.error || `Server error ${res.status}`);
  return body.reply;
}
