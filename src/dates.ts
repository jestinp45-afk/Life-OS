// Calendar dates in the phone's own time zone (toISOString() would give the UTC date).
const pad = (n: number) => String(n).padStart(2, "0");
export const localDate = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => localDate();
export const thisMonth = () => today().slice(0, 7);
export const toDateTime = (date: string, time: string): Date | null => {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || "");
  const t = /^(\d{1,2}):(\d{2})/.exec(time || "");
  return d && t ? new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]) : null;
};
export const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return localDate(new Date(y, m - 1, d + days));
};
export const weekStart = () => addDays(today(), -((new Date().getDay() + 6) % 7));
export const isToday = (iso?: string | null) => !!iso && localDate(new Date(iso)) === today();
