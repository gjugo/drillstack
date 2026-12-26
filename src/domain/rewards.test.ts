import { expect, test } from "vitest";

import { sections, type SectionId } from "@/config/sections";

import { addDays, addMonths, daysOfMonth, weekday, weekOf, type Day } from "./day";
import { isFullWithout, newRewards, rewards, standing } from "./rewards";

const all = new Set<SectionId>(sections.map((s) => s.id));
/** This many full days in a row. */
const full = (from: Day, count: number) =>
  new Map(Array.from({ length: count }, (_, i) => [addDays(from, i), { parts: all }] as const));

test("weeks start on Monday and months have their own length", () => {
  expect(weekOf("2026-12-27")).toEqual(weekOf("2026-12-21"));
  expect([weekday("2026-12-21"), weekday("2026-12-27")]).toEqual([0, 6]);
  expect(daysOfMonth("2028-02")).toHaveLength(29);
  expect(addMonths("2026-12", 1)).toBe("2027-01");
  expect(addMonths("2026-01", -1)).toBe("2025-12");
});

test("tiers of medals and trophies", () => {
  const won = (prize: "medal" | "trophy", days: number[]) => days.map((n) => standing(prize, n).won);
  expect(won("medal", [2, 3, 4, 5, 6, 7])).toEqual([undefined, "bronze", "bronze", "silver", "silver", "gold"]);
  expect(won("trophy", [9, 10, 17, 18, 24, 25])).toEqual([undefined, "bronze", "bronze", "silver", "silver", "gold"]);
  expect(standing("medal", 3)).toEqual({ won: "bronze", next: "silver", daysForNext: 5 });
  expect(standing("medal", 7)).toEqual({ won: "gold", next: undefined, daysForNext: undefined });
});

test("a day can be full without the parts that had nothing to do", () => {
  expect([isFullWithout(3, 4), isFullWithout(4, 4), isFullWithout(5, 5)]).toEqual([false, true, false]);
});

test("a day without all five sections wins nothing", () => {
  const four = new Map([["2026-12-21", { parts: new Set<SectionId>(["review", "mix", "code", "design"]) }]]);
  expect(newRewards(four, "2026-12-21")).toEqual([]);
  expect(rewards(four)).toEqual({ medals: [], trophies: [], badges: [0, 0, 0, 0, 0, 0, 0] });
});

test("a day on which everything there was to do is done counts like one with all five", () => {
  const day = "2026-12-21";
  const three = new Map([[day, { parts: new Set<SectionId>(["review", "mix", "tutorial"]), isFull: true }]]);
  expect(newRewards(three, day)).toEqual([{ kind: "badge", weekday: 0 }]);
  expect(rewards(three).badges).toEqual([1, 0, 0, 0, 0, 0, 0]);
});

test("a medal is new only on the day it is reached", () => {
  expect(newRewards(full("2026-12-21", 2), "2026-12-22")).toEqual([{ kind: "badge", weekday: 1 }]);
  expect(newRewards(full("2026-12-21", 3), "2026-12-23")).toEqual([
    { kind: "badge", weekday: 2 },
    { kind: "medal", tier: "bronze", fullDays: 3 },
  ]);
  expect(newRewards(full("2026-12-21", 4), "2026-12-24")).toEqual([{ kind: "badge", weekday: 3 }]);
});

test("days of two weeks do not add up to one medal, but do to a trophy", () => {
  const { medals, trophies, badges } = rewards(full("2026-12-10", 10)); // Thursday to Saturday of the next week
  expect(medals).toEqual([
    { period: "2026-12-14", fullDays: 6, tier: "silver" },
    { period: "2026-12-07", fullDays: 4, tier: "bronze" },
  ]);
  expect(trophies).toEqual([{ period: "2026-12", fullDays: 10, tier: "bronze" }]);
  expect(badges).toEqual([1, 1, 1, 2, 2, 2, 1]);
});
