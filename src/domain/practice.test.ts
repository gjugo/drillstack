import { expect, test } from "vitest";

import { makeReport, phaseIds, phasesOf, phaseToDo, weakestPhase, type Bar, type ScoredPhase } from "./practice";

/** 'M' is a covered point of the level mid, 'm' one that was missed; the same for senior (s) and staff (x). */
const scored = (id: ScoredPhase["id"], points: string, seconds = 60): ScoredPhase => ({
  id,
  seconds,
  points: [...points].map((letter, i) => ({
    text: `${id} ${i}`,
    level: ({ m: "mid", s: "senior", x: "staff" } as Record<string, Bar>)[letter.toLowerCase()],
    isCovered: letter !== letter.toLowerCase(),
  })),
});
const reached = (...phases: string[]) => makeReport(phases.map((points, i) => scored(phaseIds[i], points))).reached;

test("the phases have a fixed order, whatever the order of the text", () => {
  expect(phasesOf({ deep: 1, design: 1, interfaces: 1, data: 1, requirements: 1 })).toEqual(["requirements", "data", "interfaces", "design", "deep"]);
});

test("a question without interfaces has four phases", () => {
  expect(phasesOf({ deep: 1, design: 1, data: 1, requirements: 1, interfaces: undefined })).toEqual(["requirements", "data", "design", "deep"]);
});

test("a level is reached from 60 % of its points, over all phases", () => {
  expect(reached("MMm", "Mm")).toBe("mid"); // 3 of 5
  expect(reached("MMm", "mm")).toBeNull(); // 2 of 5
  expect(reached("MSSSss")).toBe("senior");
  expect(reached("MSSsss")).toBe("mid");
  expect(reached("MSX")).toBe("staff");
});

test("a higher level needs the ones below it", () => {
  expect(reached("mSX")).toBeNull();
  expect(reached("MsX")).toBe("mid");
});

test("a level without points is neither reached nor in the way", () => {
  expect(reached("MX")).toBe("staff");
  expect(reached("M")).toBe("mid");
  expect(reached("SX")).toBe("staff");
});

test("nothing ticked is a report too", () => {
  const report = makeReport([scored("requirements", "ms"), scored("data", "x")]);
  expect(report).toMatchObject({ covered: 0, total: 3, reached: null, seconds: 120 });
  expect(report.levels).toEqual([
    { level: "mid", covered: 0, total: 1 },
    { level: "senior", covered: 0, total: 1 },
    { level: "staff", covered: 0, total: 1 },
  ]);
});

test("the report names what was missed in each phase", () => {
  const { phases } = makeReport([scored("requirements", "Ms", 90), scored("data", "M")]);
  expect(phases).toEqual([
    { id: "requirements", seconds: 90, covered: 1, total: 2, missed: [{ text: "requirements 1", level: "senior" }] },
    { id: "data", seconds: 60, covered: 1, total: 1, missed: [] },
  ]);
});

test("the next points to learn are at most three, from the lowest level up", () => {
  const { next } = makeReport([scored("requirements", "Mxs"), scored("data", "ms")]);
  expect(next).toEqual([
    { text: "data 0", level: "mid" },
    { text: "requirements 2", level: "senior" },
    { text: "data 1", level: "senior" },
  ]);
});

test("the phase to do is the first one without a score", () => {
  const phases = { requirements: 1, data: 1, design: 1, deep: 1 };
  const done = { notes: "", seconds: 0, points: [], isScored: true };
  expect(phaseToDo(phases, {})).toBe("requirements");
  expect(phaseToDo(phases, { requirements: done, data: { ...done, isScored: false } })).toBe("data");
  expect(phaseToDo(phases, { requirements: done, data: done, design: done, deep: done })).toBeNull();
});

test("the weakest phase has the smallest share over all practices", () => {
  const first = [scored("requirements", "Mm"), scored("deep", "MMMm")];
  const second = [scored("requirements", "MM"), scored("deep", "mmmm")];
  expect(weakestPhase([first])).toBe("requirements");
  expect(weakestPhase([first, second])).toBe("deep"); // 3 of 8 against 3 of 4
});

test("without a gap or a practice there is no weakest phase, and of two equal ones the earlier counts", () => {
  expect(weakestPhase([])).toBeNull();
  expect(weakestPhase([[scored("data", "MM"), scored("deep", "X")]])).toBeNull();
  expect(weakestPhase([[scored("deep", "Mm"), scored("data", "Mm")]])).toBe("data");
});
