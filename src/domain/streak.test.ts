import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { describe, expect, test } from "vitest";

import { addDays } from "./day";
import { streak } from "./streak";

describe("streak", () => {
  const today = "2026-12-23";

  test("counts back from today", () => {
    expect(streak(["2026-12-22", today, "2026-12-21"], today)).toEqual({ current: 3, best: 3 });
  });
  test("an unfinished today does not break it", () => {
    expect(streak(["2026-12-21", "2026-12-22"], today).current).toBe(2);
  });
  test("a missed day does", () => {
    expect(streak(["2026-12-19", "2026-12-20", "2026-12-21"], today)).toEqual({ current: 0, best: 3 });
  });
  test("nothing done yet", () => {
    expect(streak([], today)).toEqual({ current: 0, best: 0 });
  });
});

// The old app is not in the repository, so this runs on the owner's computer only.
const oldApp = "reference/interview-drill.html";
test.skipIf(!existsSync(oldApp))("agrees with the old app", () => {
  // Runs the original rules (object L) from the reference HTML.
  const html = readFileSync(oldApp, "utf8");
  const start = html.indexOf("const L={");
  const end = html.indexOf("if(typeof module", start);
  expect(start).toBeGreaterThan(0);
  const old = runInNewContext(`${html.slice(start, end)};L`) as {
    streak(days: Record<string, { done: boolean }>, today: string): { cur: number; best: number };
  };

  // every pattern of finished days over ten days, around New Year
  const days = Array.from({ length: 10 }, (_, i) => addDays("2026-12-26", i));
  const today = days.at(-1)!;
  for (let pattern = 0; pattern < 2 ** days.length; pattern++) {
    const done = days.filter((_, i) => pattern & (1 << i));
    const { cur, best } = old.streak(
      Object.fromEntries(days.map((day) => [day, { done: done.includes(day) }])),
      today,
    );
    expect(streak(done, today)).toEqual({ current: cur, best });
  }
});
