import type { AutonomyAlert } from "./types";

export function isOpportunityDeadlinePassed(value?: string | null, now = Date.now()): boolean {
  if (!value) return false;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [year, month, day] = value.trim().split("-").map(Number);
    const endOfDeadlineDay = new Date(year, month - 1, day + 1, 0, 0, 0, 0).getTime() - 1;
    return endOfDeadlineDay < now;
  }
  return timestamp < now;
}

export function matchesOpportunityFilters(
  item: AutonomyAlert,
  options: { category?: string; query?: string; savedIds?: readonly string[]; savedOnly?: boolean },
): boolean {
  const details = item.details || {};
  const category = options.category || "all";
  if (options.savedOnly && !(options.savedIds || []).includes(item.id)) return false;
  if (category !== "all" && !(details.categories || []).includes(category)) return false;
  const haystack = [
    item.title, item.summary, item.publisher, details.country, details.organiser,
    details.eligibility, (details.categories || []).join(" "),
  ].join(" ").toLowerCase();
  const query = (options.query || "").trim().toLowerCase();
  return !query || haystack.includes(query);
}


/** Schedules one local reminder for the morning before a confirmed deadline.
 * If that time has already passed, it falls back to 08:00 on the deadline date.
 * The caller must still respect the user's notification permission/settings.
 */
export function opportunityReminderTime(value?: string | null, now = new Date()): Date | null {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  let deadline: Date;
  if (iso) deadline = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 0, 0, 0, 0);
  else {
    const parsed = new Date(value);
    if (!Number.isFinite(parsed.getTime())) return null;
    deadline = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0);
  }
  if (!Number.isFinite(deadline.getTime())) return null;
  const endOfDeadlineDay = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate() + 1, 0, 0, 0, 0);
  if (endOfDeadlineDay.getTime() <= now.getTime()) return null;
  const reminder = new Date(deadline);
  reminder.setDate(reminder.getDate() - 1);
  reminder.setHours(9, 0, 0, 0);
  if (reminder.getTime() <= now.getTime()) {
    reminder.setTime(deadline.getTime());
    reminder.setHours(8, 0, 0, 0);
  }
  return reminder.getTime() > now.getTime() ? reminder : null;
}
