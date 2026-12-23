import { addDays, type Day } from "./day";

/**
 * Consecutive days with a finished daily review. An unfinished today does not
 * break the streak yet.
 */
export function streak(finishedDays: Iterable<Day>, today: Day) {
  const done = new Set(finishedDays);

  let current = 0;
  let day = done.has(today) ? today : addDays(today, -1);
  while (done.has(day)) {
    current++;
    day = addDays(day, -1);
  }

  let best = 0;
  let run = 0;
  let previous: Day | undefined;
  for (const day of [...done].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best };
}
