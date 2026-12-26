import { sections, type SectionId } from "@/config/sections";

import { monthOf, weekday, weekOf, type Day, type Month } from "./day";

/** `isFull`: everything there was to do that day is done, although some parts had nothing. */
export type DayDone = { parts: ReadonlySet<SectionId>; isFull?: boolean };
/** What was finished on every day. */
export type DoneMap = ReadonlyMap<Day, DayDone>;

export type Tier = "bronze" | "silver" | "gold";
type Prize = "medal" | "trophy";

/** Full days needed in one week for a medal, in one month for a trophy. */
export const needed: Record<Prize, Record<Tier, number>> = {
  medal: { bronze: 3, silver: 5, gold: 7 },
  trophy: { bronze: 10, silver: 18, gold: 25 },
};
const tiers = ["bronze", "silver", "gold"] as const;

/** One badge per weekday, from Monday. */
export const badges = ["Rocket", "Lightning", "Summit", "Gem", "Flame", "Sunrise", "Crown"] as const;

export const sectionsDone = (done: DoneMap, day: Day) => done.get(day)?.parts.size ?? 0;
export const isFullDay = (done: DoneMap, day: Day) => done.get(day)?.isFull || sectionsDone(done, day) === sections.length;

/** Whether a day with this many finished parts is full only because the others had nothing to do. */
export const isFullWithout = (doneParts: number, available: number) => doneParts >= available && doneParts < sections.length;

/** What was won with this many full days, and what comes next. */
export function standing(prize: Prize, fullDays: number) {
  const next = tiers.find((tier) => fullDays < needed[prize][tier]);
  return { won: tiers.findLast((tier) => fullDays >= needed[prize][tier]), next, daysForNext: next && needed[prize][next] };
}
function count<K>(keys: K[]) {
  const counts = new Map<K, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** Everything won so far. It follows from the full days, so no reward is stored. */
export function rewards(done: DoneMap) {
  const full = [...done.keys()].filter((day) => isFullDay(done, day)).sort();
  const won = <K extends string>(prize: Prize, counts: Map<K, number>) =>
    [...counts].flatMap(([period, fullDays]) => {
      const tier = standing(prize, fullDays).won;
      return tier ? [{ period, fullDays, tier }] : [];
    });
  return {
    /** Newest first. `period` is the Monday of the week. */
    medals: won<Day>("medal", count(full.map((day) => weekOf(day)[0]))).reverse(),
    trophies: won<Month>("trophy", count(full.map(monthOf))).reverse(),
    /** How often each weekday's badge was won, from Monday. */
    badges: badges.map((_, i) => full.filter((day) => weekday(day) === i).length),
  };
}

export type NewReward =
  | { kind: "badge"; weekday: number }
  | { kind: Prize; tier: Tier; fullDays: number };

/** What this day has just won, once its last section is finished. */
export function newRewards(done: DoneMap, day: Day): NewReward[] {
  if (!isFullDay(done, day)) return [];
  const fullIn = (belongs: (other: Day) => boolean) =>
    [...done.keys()].filter((other) => belongs(other) && isFullDay(done, other)).length;
  const prize = (kind: Prize, fullDays: number): NewReward[] => {
    const tier = standing(kind, fullDays).won;
    return tier && tier !== standing(kind, fullDays - 1).won ? [{ kind, tier, fullDays }] : [];
  };
  const week = new Set(weekOf(day));
  return [
    { kind: "badge", weekday: weekday(day) },
    ...prize("medal", fullIn((other) => week.has(other))),
    ...prize("trophy", fullIn((other) => monthOf(other) === monthOf(day))),
  ];
}
