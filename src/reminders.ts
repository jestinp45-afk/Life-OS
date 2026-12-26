import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { toDateTime } from "./dates";
import type { Data } from "./types";

export type Reminder = {
  id: number;
  title: string;
  body: string;
  schedule: { at?: Date; on?: { weekday?: number; hour: number; minute: number }; allowWhileIdle: boolean };
};

// The same item always gets the same notification id.
export const reminderId = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
  return (Math.abs(h) % 2147483000) + 1;
};

const nextMatch = (now: Date, hour: number, minute: number, weekday?: number) => {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  while (d <= now || (weekday !== undefined && d.getDay() !== weekday)) d.setDate(d.getDate() + 1);
  return d;
};

export function buildReminders(data: Data, now = new Date()): Reminder[] {
  if (!data.settings.notifications) return [];
  const out: Reminder[] = [];
  for (const t of data.tasks) {
    if (t.done || !t.remind) continue;
    const due = toDateTime(t.due, t.time);
    if (!due) continue;
    const base = { title: "LIFE OS reminder", body: "A task is due. Open the app to see it." };
    const step = t.repeat === "Daily" ? 1 : t.repeat === "Weekly" ? 7 : 0;
    if (!step) {
      if (due > now) out.push({ ...base, id: reminderId("task:" + t.id), schedule: { at: due, allowWhileIdle: true } });
      continue;
    }
    const weekday = step === 7 ? due.getDay() : undefined;
    if (nextMatch(now, due.getHours(), due.getMinutes(), weekday) >= due) {
      // Capacitor numbers weekdays 1 (Sunday) to 7 (Saturday).
      const on = { ...(weekday === undefined ? {} : { weekday: weekday + 1 }), hour: due.getHours(), minute: due.getMinutes() };
      out.push({ ...base, id: reminderId("task:" + t.id), schedule: { on, allowWhileIdle: true } });
    } else {
      // Starts later than the next clock match: book dated reminders (renewed whenever the app opens).
      for (let i = 0; i < (step === 1 ? 30 : 8); i++) {
        const at = new Date(due);
        at.setDate(at.getDate() + i * step);
        out.push({ ...base, id: reminderId(`task:${t.id}:${i}`), schedule: { at, allowWhileIdle: true } });
      }
    }
  }
  const session = data.settings.session;
  if (session && session.end > now.getTime()) out.push({ id: reminderId("session"), title: "LIFE OS timer", body: "Time is up.", schedule: { at: new Date(session.end), allowWhileIdle: true } });
  out.push({ id: reminderId("review"), title: "LIFE OS weekly review", body: "What worked, what didn't, what will you change?", schedule: { on: { weekday: 1, hour: 18, minute: 0 }, allowWhileIdle: true } });
  for (const m of data.medications) {
    const refill = toDateTime(m.refill, "09:00");
    if (refill && refill > now) out.push({ id: reminderId("refill:" + m.id), title: "LIFE OS reminder", body: "A refill is due. Open the app.", schedule: { at: refill, allowWhileIdle: true } });
    const at = toDateTime("2000-01-01", m.time);
    if (!at) continue;
    out.push({
      id: reminderId("med:" + m.id),
      title: "LIFE OS reminder",
      body: "A scheduled reminder. Open the app to see it.",
      schedule: { on: { hour: at.getHours(), minute: at.getMinutes() }, allowWhileIdle: true },
    });
  }
  return out;
}

let queue: Promise<string> = Promise.resolve("");

// Cancels everything pending, then books exactly what the current data calls for.
export function syncReminders(data: Data): Promise<string> {
  queue = queue.then(async () => {
    try {
      if (!Capacitor.isNativePlatform()) return "";
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications });
      const notifications = buildReminders(data);
      if (!notifications.length) return "";
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== "granted") perm = await LocalNotifications.requestPermissions();
      if (perm.display !== "granted") return "Notification permission is off, so reminders will not ring.";
      await LocalNotifications.schedule({ notifications });
      return "";
    } catch (e) {
      return "Reminders could not be scheduled: " + String(e);
    }
  });
  return queue;
}
