/** A calendar day in the user's own time zone, 'YYYY-MM-DD'. */
export type Day = string;

/** Pure calendar arithmetic in UTC, so summer time cannot shift a day. */
export function addDays(day: Day, count: number): Day {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function localDay(timeZone: string, now = new Date()): Day {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** 0 is Monday, 6 is Sunday. */
export function weekday(day: Day) {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** The seven days of the week that contains this day, from Monday. */
export function weekOf(day: Day): Day[] {
  const monday = addDays(day, -weekday(day));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** '2026-12' */
export type Month = string;
export const monthOf = (day: Day): Month => day.slice(0, 7);

export function addMonths(month: Month, count: number): Month {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}

export function daysOfMonth(month: Month): Day[] {
  const first = `${month}-01`;
  const next = `${addMonths(month, 1)}-01`;
  const count = (Date.parse(next) - Date.parse(first)) / 86_400_000;
  return Array.from({ length: count }, (_, i) => addDays(first, i));
}

export function formatDay(day: Day, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}
