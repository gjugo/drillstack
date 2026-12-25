import { expect, test } from "vitest";

import { isPlausible, maxRankedPerDay, parseNickname, periodStart } from "./leaderboard";

test("a week starts on Monday and a month on the first, at midnight UTC", () => {
  const start = (period: "week" | "month", now: string) => periodStart(period, new Date(now))?.toISOString();
  expect(start("week", "2026-12-25T10:00:00Z")).toBe("2026-12-21T00:00:00.000Z");
  expect(start("week", "2026-12-21T00:00:00Z")).toBe("2026-12-21T00:00:00.000Z");
  expect(start("week", "2026-12-20T23:59:59Z")).toBe("2026-12-14T00:00:00.000Z");
  expect(start("week", "2027-01-01T12:00:00Z")).toBe("2026-12-28T00:00:00.000Z");
  expect(start("month", "2026-12-31T23:59:59Z")).toBe("2026-12-01T00:00:00.000Z");
  expect(periodStart("all")).toBeNull();
});

test("answers that no reader could give do not count", () => {
  const shownAt = new Date("2026-12-25T10:00:00Z");
  const after = (ms: number, rankedToday = 0) => isPlausible({ shownAt, answeredAt: new Date(shownAt.getTime() + ms), rankedToday });
  expect(after(999)).toBe(false);
  expect(after(1000)).toBe(true);
  expect(after(5000, maxRankedPerDay - 1)).toBe(true);
  expect(after(5000, maxRankedPerDay)).toBe(false);
  expect(isPlausible({ shownAt: null, answeredAt: shownAt, rankedToday: 0 })).toBe(false);
});

test("nicknames are short, readable and not made to look like another", () => {
  for (const name of ["Ann", "Željko Š", "Đorđe", "dev_42", "Jean-Luc", "a".repeat(20)]) expect(parseNickname(name)).toBe(name);
  expect(parseNickname("  Ann  ")).toBe("Ann");
  expect(parseNickname("Ａｎｎ")).toBe("Ann"); // wide letters
  for (const name of ["", "ab", "a".repeat(21), "a  b", "-ann", "ann.", "Аnn" /* Cyrillic A */, "ann@example.com", "a\u202enn", "<b>ann</b>", "ann\nbob"])
    expect(parseNickname(name)).toBeNull();
  // Latin letters too, but they look like "Ang", "Ali", "Ann!" and "Đuro".
  for (const name of ["An\u0261", "A\u01c0i", "Ann\u01c3", "\u00d0uro"]) expect(parseNickname(name)).toBeNull();
});
