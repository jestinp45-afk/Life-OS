import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { toDateTime } from "./dates";
import { getExactAlarmStatus, getPermissionStatus } from "./nativeRuntime";
import type { Data } from "./types";

export type Reminder = {
  id: number; title: string; body: string;
  schedule: { at?: Date; on?: { weekday?: number; hour: number; minute: number }; allowWhileIdle: boolean };
  extra?: Record<string, string>; channelId?: string;
};
export const reminderId = (key: string) => {
  let h = 0; for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
  return (Math.abs(h) % 2147483000) + 1;
};
const nextMatch = (now: Date, hour: number, minute: number, weekday?: number) => {
  const d = new Date(now); d.setHours(hour, minute, 0, 0);
  while (d <= now || (weekday !== undefined && d.getDay() !== weekday)) d.setDate(d.getDate() + 1);
  return d;
};

export function buildReminders(data: Data, now = new Date()): Reminder[] {
  if (!data.settings.notifications) return [];
  const out: Reminder[] = [];
  for (const t of data.tasks) {
    if (t.done || !t.remind) continue;
    const due = toDateTime(t.due, t.time); if (!due) continue;
    const base = { title: "LIFE OS reminder", body: `${t.title}. Open Life-OS for details.`, channelId: "life_os_reminders", extra: { lifeOs: "true", kind: "task", taskId: t.id } };
    const step = t.repeat === "Daily" ? 1 : t.repeat === "Weekly" ? 7 : 0;
    if (!step) { if (due > now) out.push({ ...base, id: reminderId("task:" + t.id), schedule: { at: due, allowWhileIdle: true } }); continue; }
    const weekday = step === 7 ? due.getDay() : undefined;
    if (nextMatch(now, due.getHours(), due.getMinutes(), weekday) >= due) {
      const on = { ...(weekday === undefined ? {} : { weekday: weekday + 1 }), hour: due.getHours(), minute: due.getMinutes() };
      out.push({ ...base, id: reminderId("task:" + t.id), schedule: { on, allowWhileIdle: true } });
    } else {
      for (let i = 0; i < (step === 1 ? 30 : 8); i++) {
        const at = new Date(due); at.setDate(at.getDate() + i * step);
        out.push({ ...base, id: reminderId(`task:${t.id}:${i}`), schedule: { at, allowWhileIdle: true } });
      }
    }
  }
  const session = data.settings.session;
  if (session && session.end > now.getTime()) out.push({ id: reminderId("session"), title: "LIFE OS timer", body: "Your timer is complete.", channelId: "life_os_reminders", extra: { lifeOs: "true", kind: "timer" }, schedule: { at: new Date(session.end), allowWhileIdle: true } });
  if (data.settings.proactiveEnabled !== false) {
    const clock = (value: string | undefined, fallback: string) => {
      const raw = value || fallback, match = /^(\d{2}):(\d{2})$/.exec(raw);
      return match ? { hour: Math.min(23, Number(match[1])), minute: Math.min(59, Number(match[2])) } : { hour: Number(fallback.slice(0, 2)), minute: Number(fallback.slice(3, 5)) };
    };
    const morning = clock(data.settings.morningTime, "07:30"), evening = clock(data.settings.eveningTime, "20:30"), weekly = clock(data.settings.weeklyTime, "18:00");
    out.push({ id: reminderId("proactive:morning"), title: "LIFE OS · Morning briefing", body: "Your personal assistant has a morning update ready.", channelId: "life_os_reminders", schedule: { on: { ...morning }, allowWhileIdle: true }, extra: { lifeOs: "true", proactiveKind: "morning" } });
    out.push({ id: reminderId("proactive:evening"), title: "LIFE OS · Evening review", body: "Review important updates and tomorrow's commitments.", channelId: "life_os_reminders", schedule: { on: { ...evening }, allowWhileIdle: true }, extra: { lifeOs: "true", proactiveKind: "evening" } });
    const weekday = Math.max(0, Math.min(6, Number(data.settings.weeklyDay ?? 0)));
    out.push({ id: reminderId("proactive:weekly"), title: "LIFE OS · Weekly review", body: "Your weekly progress review is ready.", channelId: "life_os_reminders", schedule: { on: { weekday: weekday + 1, ...weekly }, allowWhileIdle: true }, extra: { lifeOs: "true", proactiveKind: "weekly" } });
  }
  for (const reminder of data.opportunityReminders || []) {
    const at = new Date(reminder.reminderAt);
    if (!reminder.notificationId || !Number.isFinite(at.getTime()) || at <= now) continue;
    out.push({
      id: reminder.notificationId,
      title: "LIFE OS · Application deadline",
      body: `${reminder.title}. Application deadline: ${reminder.deadline}. Check the official organiser's page.`,
      channelId: "life_os_reminders",
      extra: { lifeOs: "true", kind: "opportunity-deadline", opportunityId: reminder.opportunityId },
      schedule: { at, allowWhileIdle: true },
    });
  }
  for (const m of data.medications) {
    if (m.active === false) continue;
    const refill = toDateTime(m.refill, "09:00");
    if (refill && refill > now) out.push({ id: reminderId("refill:" + m.id), title: "LIFE OS · Refill reminder", body: `Check the refill reminder for ${m.name}.`, channelId: "life_os_reminders", extra: { lifeOs: "true", kind: "refill", medicationId: m.id }, schedule: { at: refill, allowWhileIdle: true } });
    const at = toDateTime("2000-01-01", m.time); if (!at) continue;
    out.push({ id: reminderId("med:" + m.id), title: "LIFE OS · Medication reminder", body: `Scheduled reminder: ${m.name}. Follow the instructions from your prescriber.`, channelId: "life_os_reminders", extra: { lifeOs: "true", kind: "medication", medicationId: m.id }, schedule: { on: { hour: at.getHours(), minute: at.getMinutes() }, allowWhileIdle: true } });
  }
  return out;
}

let queue: Promise<string> = Promise.resolve("");

/** Reconciles only Life-OS reminders. Never asks for permission during background/startup sync. */
export function syncReminders(data: Data): Promise<string> {
  queue = queue.catch(() => "").then(async () => {
    try {
      if (!Capacitor.isNativePlatform()) return "";
      if (!data.settings.notifications) return "";
      const [permission, devicePermission] = await Promise.all([LocalNotifications.checkPermissions(), getPermissionStatus("notifications")]);
      if (permission.display !== "granted" || devicePermission.status !== "granted") return "Android notification access is not granted or the Life-OS notification channel is disabled. Existing scheduled reminders were left unchanged; enable notifications in Permissions & External Access.";
      const exactAlarms = await getExactAlarmStatus();
      if (exactAlarms.required && !exactAlarms.granted) return "Android Alarms & reminders special access is off. Reminder delivery may be delayed; open Settings → Permissions & External Access to enable it.";
      await LocalNotifications.createChannel({ id: "life_os_reminders", name: "Life-OS reminders", description: "Task, medication and scheduled personal assistant reminders.", importance: 5, visibility: 1, vibration: true, sound: "default" });
      const desired = buildReminders(data);
      const pending = await LocalNotifications.getPending();
      const managed = pending.notifications.filter(item => item.extra?.lifeOs === "true");
      const desiredIds = new Set(desired.map(item => item.id));
      if (desired.length) await LocalNotifications.schedule({ notifications: desired });
      const obsolete = managed.filter(item => !desiredIds.has(item.id));
      if (obsolete.length) await LocalNotifications.cancel({ notifications: obsolete });
      return "";
    } catch (error) {
      return "Reminders could not be reconciled: " + (error instanceof Error ? error.message : String(error));
    }
  });
  return queue;
}
