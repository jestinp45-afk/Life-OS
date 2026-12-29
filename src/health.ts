import { addDays, today, weekStart } from "./dates";
import type { Data } from "./types";

export type HealthSummary = {
  workoutsThisWeek: number; workoutMinutesThisWeek: number; sleepAverageHours: number | null;
  waterToday: number; mealsThisWeek: number; medicationCount: number; medicationTakenToday: number;
  recoveryNote: string;
};

/** Summarises only user-entered health records. No diagnosis or treatment inference. */
export function buildHealthSummary(data: Data): HealthSummary {
  const workouts = (data.activityLogs || []).filter((x: any) => x.date >= weekStart() && x.date <= today());
  const sleeps = (data.sleepLogs || []).filter((x: any) => x.date >= addDays(today(),-6) && x.date <= today()).map((x: any) => Number(x.hours)).filter((x: number) => Number.isFinite(x) && x > 0);
  const medications = data.medications || [];
  const taken = medications.filter((m: any) => Array.isArray(m.takenLog) && m.takenLog.includes(today())).length;
  const avg = sleeps.length ? sleeps.reduce((a: number,b: number)=>a+b,0)/sleeps.length : null;
  return {
    workoutsThisWeek: workouts.length,
    workoutMinutesThisWeek: workouts.reduce((n: number,x: any)=>n+Math.max(0,Number(x.minutes)||0),0),
    sleepAverageHours: avg,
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
