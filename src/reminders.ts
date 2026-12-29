import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { toDateTime } from "./dates";
import type { Data } from "./types";

export type Reminder = {
  id: number;
  title: string;
  body: string;
  schedule: { at?: Date; on?: { weekday?: number; hour: number; minute: number }; allowWhileIdle: boolean };
  extra?: Record<string, string>;
  channelId?: string;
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
    const base = { title: "LIFE OS reminder", body: "A task is due. Open the app to see it.", channelId: "life_os_reminders", extra: { kind: "task", taskId: t.id } };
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
  if (session && session.end > now.getTime()) out.push({ id: reminderId("session"), title: "LIFE OS timer", body: "Time is up.", channelId: "life_os_reminders", extra: { kind: "timer" }, schedule: { at: new Date(session.end), allowWhileIdle: true } });
  const proactive = data.settings.proactiveEnabled !== false;
  if (proactive) {
    const clock = (value: string | undefined, fallback: string) => {
      const raw = value || fallback;
      const match = /^(\d{2}):(\d{2})$/.exec(raw);
      return match ? { hour: Math.min(23, Number(match[1])), minute: Math.min(59, Number(match[2])) } : { hour: Number(fallback.slice(0, 2)), minute: Number(fallback.slice(3, 5)) };
    };
    const morning = clock(data.settings.morningTime, "07:30");
    const evening = clock(data.settings.eveningTime, "20:30");
    const weekly = clock(data.settings.weeklyTime, "18:00");
    out.push({ id: reminderId("proactive:morning"), title: "LIFE OS · Morning check-in", body: "Let's check how you're feeling and choose today's priorities.", channelId: "life_os_reminders", schedule: { on: { ...morning }, allowWhileIdle: true }, extra: { proactiveKind: "morning" } });
    out.push({ id: reminderId("proactive:evening"), title: "LIFE OS · Evening review", body: "Let's review today, unfinished work and prepare tomorrow.", channelId: "life_os_reminders", schedule: { on: { ...evening }, allowWhileIdle: true }, extra: { proactiveKind: "evening" } });
    const weekday = Math.max(0, Math.min(6, Number(data.settings.weeklyDay ?? 0)));
    out.push({ id: reminderId("proactive:weekly"), title: "LIFE OS · Weekly review", body: "Your weekly progress review and next-week priorities are ready.", channelId: "life_os_reminders", schedule: { on: { weekday: weekday + 1, ...weekly }, allowWhileIdle: true }, extra: { proactiveKind: "weekly" } });
  }
  for (const m of data.medications) {
    const refill = toDateTime(m.refill, "09:00");
    if (refill && refill > now) out.push({ id: reminderId("refill:" + m.id), title: "LIFE OS reminder", body: "A refill is due. Open the app.", channelId: "life_os_reminders", extra: { kind: "refill", medicationId: m.id }, schedule: { at: refill, allowWhileIdle: true } });
    const at = toDateTime("2000-01-01", m.time);
    if (!at) continue;
    out.push({
      id: reminderId("med:" + m.id),
      title: "LIFE OS reminder",
      body: "A scheduled reminder. Open the app to see it.",
      channelId: "life_os_reminders", extra: { kind: "medication", medicationId: m.id },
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
      await LocalNotifications.createChannel({ id: "life_os_reminders", name: "Life-OS reminders", description: "Task, medication and scheduled Life-OS reminders.", importance: 5, visibility: 1, vibration: true, sound: "default" });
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
