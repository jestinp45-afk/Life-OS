import { addDays, today, weekStart, thisMonth } from "./dates";
import type { Data } from "./types";

export type Period = "daily" | "weekly" | "monthly" | "yearly";
export function buildAnalytics(data: Data, period: Period = "weekly", now = new Date()) {
  const end = today();
  const start = period === "daily" ? end : period === "weekly" ? weekStart() : period === "monthly" ? `${end.slice(0,7)}-01` : `${end.slice(0,4)}-01-01`;
  const within = (date: string) => !!date && date >= start && date <= end;
  const tasks = data.tasks.filter(t => within(t.completedOn || t.due));
  const completed = tasks.filter(t => t.done).length;
  const study = data.study.filter((x: any)=>within(x.completedOn || x.due));
  const activity = (data.activityLogs || []).filter((x: any)=>within(x.date));
  const checkinSleep = new Map<string, number>();
  (data.checkins || []).forEach((x: any) => { const hours=Number(x.sleepHours); if (within(x.date) && Number.isFinite(hours) && hours>0 && !checkinSleep.has(x.date)) checkinSleep.set(x.date,hours); });
  const detailedSleep = new Map<string, any>();
  (data.sleepLogs || []).forEach((x: any) => { const hours=Number(x.hours); if (within(x.date) && Number.isFinite(hours) && hours>0 && !detailedSleep.has(x.date)) detailedSleep.set(x.date,x); });
  const sleepByDate = new Map<string, number>(checkinSleep);
  detailedSleep.forEach((entry, date) => sleepByDate.set(date, Number(entry.hours)));
  const sleep = [...sleepByDate.values()];
  const sleepQualityEntries = [...detailedSleep.values()].filter((x: any) => ["good", "okay", "poor"].includes(String(x.quality || "").toLowerCase())).length;
  const hydration = (data.hydration || []).filter((x: any)=>within(x.date));
  const meals = data.meals.filter((x: any)=>within(x.date));
  const medicationTaken = data.medications.reduce((n: number, m: any) => {
    const log = Array.isArray(m.takenLog) ? m.takenLog : [];
    if (log.length) return n + log.filter((date: string) => within(date)).length;
    const legacyDate = typeof m.takenAt === "string" ? m.takenAt.slice(0, 10) : "";
    return n + (within(legacyDate) ? 1 : 0);
  }, 0);
  const expenses = data.expenses.filter((x: any)=>within(x.date)).reduce((n: number,x: any)=>n+Number(x.amount||0),0);
  const income = data.income.filter((x: any)=>within(x.date)).reduce((n: number,x: any)=>n+Number(x.amount||0),0);
  const goals = data.goals || [];
  const avgSleep = sleep.length ? sleep.reduce((n: number,hours: number)=>n+hours,0)/sleep.length : null;
  const dayCount = period === "daily" ? 1 : period === "weekly" ? 7 : period === "monthly" ? Number(end.slice(8,10)) : 12;
  const days = period === "yearly"
    ? Array.from({length:12},(_,i)=>`${end.slice(0,4)}-${String(i+1).padStart(2,"0")}`)
    : Array.from({length:Math.min(dayCount,31)},(_,i)=>addDays(start,i));
  return {
    period, start, end, taskCount: tasks.length, tasksCompleted: completed,
    completionRate: tasks.length ? Math.round(completed/tasks.length*100) : null,
    studyCompleted: study.filter((x: any)=>x.done).length,
    activitySessions: activity.length, activityMinutes: activity.reduce((n: number,x: any)=>n+Number(x.minutes||0),0),
    sleepAverageHours: avgSleep, sleepQualityEntries, hydrationGlasses: hydration.reduce((n: number,x: any)=>n+Math.max(0,Number(x.glasses)||0),0), mealsLogged: meals.length, medicationDosesLogged: medicationTaken, expenses, income, net: income-expenses,
    goalsTotal: goals.length, goalsInProgress: goals.filter((g: any)=>Number(g.progress||0)>0 && Number(g.progress||0)<100).length,
    goalsCompleted: goals.filter((g: any)=>Number(g.progress||0)>=100).length,
    daily: days.map(date=>({date,label:period==="yearly"?date.slice(5):date,tasksCompleted:data.tasks.filter(t=>t.done && (period==="yearly"?(t.completedOn||t.due||"").startsWith(date):(t.completedOn||t.due)===date)).length,activityMinutes:(data.activityLogs||[]).filter((x:any)=>period==="yearly"?(x.date||"").startsWith(date):x.date===date).reduce((n:number,x:any)=>n+Number(x.minutes||0),0),hydrationGlasses:hydration.filter((x:any)=>period==="yearly"?(x.date||"").startsWith(date):x.date===date).reduce((n:number,x:any)=>n+Number(x.glasses||0),0)})),
    generatedAt: now.toISOString(),
  };
}

export function analyticsCsv(data: Data, period: Period = "weekly") {
  const a = buildAnalytics(data,period);
  const rows = [["Metric","Value"],["Period",a.period],["From",a.start],["To",a.end],["Tasks completed",String(a.tasksCompleted)],["Task completion rate",a.completionRate === null ? "No data" : `${a.completionRate}%`],["Study completed",String(a.studyCompleted)],["Workout sessions",String(a.activitySessions)],["Workout minutes",String(a.activityMinutes)],["Average logged sleep hours",a.sleepAverageHours === null ? "No data" : a.sleepAverageHours.toFixed(1)],["Sleep quality entries",String(a.sleepQualityEntries)],["Hydration glasses logged",String(a.hydrationGlasses)],["Meals logged",String(a.mealsLogged)],["Medication doses marked taken",String(a.medicationDosesLogged)],["Income",String(a.income)],["Expenses",String(a.expenses)],["Goals completed",String(a.goalsCompleted)]];
  return rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
}
