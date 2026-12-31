// Patterns are calculated on the phone. Each needs a minimum number of records, so thin data says nothing.
import { addDays, today } from "./dates";
import type { Data, Group } from "./types";

export type Pattern = { group: Group; title: string; detail: string };

const pct = (part: number, all: number) => Math.round((100 * part) / all);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

export function buildPatterns(d: Data): Pattern[] {
  const out: Pattern[] = [];
  const add = (group: Group, title: string, detail: string) => out.push({ group, title, detail });
  const now = today();
  const from = addDays(now, -30);

  const recent = d.tasks.filter(t => (t.due >= from && t.due < now) || (t.done && (t.completedOn || "") >= from));
  if (recent.length >= 5) {
    const done = recent.filter(t => t.done);
    add("tasks", "Follow-through", `You completed ${done.length} of ${recent.length} recent tasks (${pct(done.length, recent.length)}%).`);
    const slots = [["morning", "00:00", "12:00"], ["afternoon", "12:00", "17:00"], ["evening", "17:00", "24:00"]]
      .map(([name, a, b]) => {
        const rows = recent.filter(t => t.time >= a && t.time < b);
        return { name, n: rows.length, rate: rows.length ? pct(rows.filter(t => t.done).length, rows.length) : 0 };
      })
      .filter(s => s.n >= 4)
      .sort((a, b) => b.rate - a.rate);
    if (slots.length > 1 && slots[0].rate - slots[slots.length - 1].rate >= 20) {
      const best = slots[0], worst = slots[slots.length - 1];
      add("tasks", "Best time of day", `${best.name} tasks get done more often (${best.rate}%) than ${worst.name} tasks (${worst.rate}%).`);
    }
    const open: Record<string, number> = {};
    recent.filter(t => !t.done).forEach(t => (open[t.area] = (open[t.area] || 0) + 1));
    const top = Object.entries(open).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 3) add("tasks", "Where tasks pile up", `${top[0]}: ${top[1]} unfinished.`);
    const late = done.filter(t => t.completedOn && t.completedOn > t.due).length;
    if (done.length >= 5 && pct(late, done.length) >= 30) add("tasks", "Running late", `${late} of ${done.length} finished tasks were done after their due date.`);
  }

  for (const h of d.habits) {
    if (!h.createdOn) continue;
    const days = Math.min(14, daysBetween(h.createdOn, now) + 1);
    if (days < 5) continue;
    const hit = (h.history || []).filter((x: string) => x > addDays(now, -days) && x <= now).length;
    add("tasks", `Habit: ${h.name}`, `Done on ${hit} of the last ${days} days.`);
  }

  const study = d.study.filter(x => x.done && x.completedOn && x.due && x.completedOn >= from);
  if (study.length >= 3) add("study", "Study deadlines", `${study.filter(x => x.completedOn <= x.due).length} of ${study.length} study items were finished by the due date.`);

  const checkins = d.checkins.filter(c => c.date >= from && c.date <= now);
  const slept = checkins.filter(c => Number(c.sleepHours) > 0);
  if (slept.length >= 5) {
    add("health", "Sleep", `Average ${mean(slept.map(c => Number(c.sleepHours))).toFixed(1)} hours over ${slept.length} check-ins.`);
    for (const key of ["mood", "energy"]) {
      const long = slept.filter(c => Number(c.sleepHours) >= 7 && Number(c[key]) > 0).map(c => Number(c[key]));
      const short = slept.filter(c => Number(c.sleepHours) < 7 && Number(c[key]) > 0).map(c => Number(c[key]));
      if (long.length >= 3 && short.length >= 3 && Math.abs(mean(long) - mean(short)) >= 0.5) {
        add("health", `Sleep and ${key}`, `Average ${key} is ${mean(long).toFixed(1)}/5 after 7+ hours and ${mean(short).toFixed(1)}/5 after less. This is a link in your records, not proof of cause.`);
      }
    }
  }
  for (const m of d.medications) {
    if (!m.createdOn) continue;
    const days = Math.min(14, daysBetween(m.createdOn, now));
    if (days < 5) continue;
    const hit = (m.takenLog || []).filter((x: string) => x >= addDays(now, -days) && x < now).length;
    add("health", `Medicine: ${m.name}`, `Marked taken on ${hit} of the last ${days} days.`);
  }

  const spent = d.expenses.filter(x => x.date >= from && x.date <= now);
  if (spent.length >= 5) {
    const byCat: Record<string, number> = {};
    let total = 0;
    spent.forEach(x => { const n = Number(x.amount || 0); total += n; const c = x.category || "Uncategorised"; byCat[c] = (byCat[c] || 0) + n; });
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
    if (total) add("money", "Spending", `₹${total} across ${spent.length} expenses in 30 days. Largest: ${top[0]} (${pct(top[1], total)}%).`);
  }

  const read = new Set(d.bibleReadings.filter(r => r.date > addDays(now, -14) && r.date <= now).map(r => r.date)).size;
  if (read) add("personal", "Bible reading", `Logged on ${read} of the last 14 days.`);
  return out;
}


/** Build patterns only from categories explicitly allowed for the current request. */
export function buildPatternsForGroups(d: Data, groups: Group[]): Pattern[] {
  const allowed = new Set(groups);
  return buildPatterns({
    ...d,
    tasks: allowed.has("tasks") ? d.tasks : [],
    habits: allowed.has("tasks") ? d.habits : [],
    study: allowed.has("study") ? d.study : [],
    checkins: allowed.has("health") ? d.checkins : [],
    medications: allowed.has("health") ? d.medications : [],
    expenses: allowed.has("money") ? d.expenses : [],
    bibleReadings: allowed.has("personal") ? d.bibleReadings : [],
  });
}
