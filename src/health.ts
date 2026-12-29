import { addDays, isToday, today, weekStart } from "./dates";
import type { Data } from "./types";

export type HealthSummary = {
  workoutsThisWeek: number; workoutMinutesThisWeek: number; sleepAverageHours: number | null;
  sleepQualityEntries: number; waterToday: number; mealsThisWeek: number; medicationCount: number; medicationTakenToday: number;
  recoveryNote: string;
};

/** Summarises only user-entered health records. No diagnosis or treatment inference. */
export function buildHealthSummary(data: Data): HealthSummary {
  const workouts = (data.activityLogs || []).filter((x: any) => x.date >= weekStart() && x.date <= today());
  const checkinSleep = new Map<string, number>();
  (data.checkins || []).forEach((entry: any) => {
    const hours = Number(entry.sleepHours);
    if (entry.date >= addDays(today(), -6) && entry.date <= today() && Number.isFinite(hours) && hours > 0 && !checkinSleep.has(entry.date)) checkinSleep.set(entry.date, hours);
  });
  const detailedSleep = new Map<string, any>();
  (data.sleepLogs || []).forEach((entry: any) => {
    const hours = Number(entry.hours);
    if (entry.date >= addDays(today(), -6) && entry.date <= today() && Number.isFinite(hours) && hours > 0 && !detailedSleep.has(entry.date)) detailedSleep.set(entry.date, entry);
  });
  // Detailed sleep records override legacy check-ins; newest entries are first in the saved list.
  const sleepByDate = new Map<string, number>(checkinSleep);
  detailedSleep.forEach((entry, date) => sleepByDate.set(date, Number(entry.hours)));
  const sleeps = [...sleepByDate.values()];
  const sleepQualityEntries = [...detailedSleep.values()].filter((entry: any) => ["good", "okay", "poor"].includes(String(entry.quality || "").toLowerCase())).length;
  const medications = data.medications || [];
  const taken = medications.filter((m: any) => (Array.isArray(m.takenLog) && m.takenLog.includes(today())) || isToday(m.takenAt)).length;
  const avg = sleeps.length ? sleeps.reduce((a: number,b: number)=>a+b,0)/sleeps.length : null;
  return {
    workoutsThisWeek: workouts.length,
    workoutMinutesThisWeek: workouts.reduce((n: number,x: any)=>n+Math.max(0,Number(x.minutes)||0),0),
    sleepAverageHours: avg,
    sleepQualityEntries,
    waterToday: (data.hydration || []).filter((x: any)=>x.date===today()).reduce((n: number,x: any)=>n+Math.max(0,Number(x.glasses)||0),0),
    mealsThisWeek: (data.meals || []).filter((x: any)=>x.date>=weekStart() && x.date<=today()).length,
    medicationCount: medications.length,
    medicationTakenToday: taken,
    recoveryNote: avg === null ? "Log sleep to build a personal trend." : "Sleep summary reflects logged hours only; it is not a medical assessment.",
  };
}

export function addMedicationTaken(data: Data, medicationId: string, date = today()) {
  return data.medications.map((m: any) => m.id !== medicationId ? m : { ...m, takenLog: [...new Set([...(Array.isArray(m.takenLog)?m.takenLog:[]),date])], lastTakenAt: new Date().toISOString() });
}
