import { expect, test } from "vitest";

import { hasOldApp, oldRules, seeded } from "../../tests/old-app";

import { mostWanted, nextContent, nextTutorial, ranked, upcoming } from "./next-content";

const topics = new Map([
  ["java", ["java-01", "java-02", "java-03"]],
  ["react", ["react-01", "react-02"]],
]);
const plan = { tracks: ["java", "react"], topics, history: [] as string[], isAvailable: () => true, parts: 4 };

test("tracks take turns in reading order", () => {
  expect(nextContent(plan)).toBe("java-01");
  expect(nextContent({ ...plan, history: ["java-01"] })).toBe("react-01");
  expect(nextContent({ ...plan, history: ["java-01", "react-01"] })).toBe("java-02");
});
test("priority topics lead and continue with extra parts", () => {
  const priority = new Set(["react-02"]);
  expect(nextContent({ ...plan, priority })).toBe("react-02");
  // every second one may be something else
  expect(nextContent({ ...plan, priority, history: ["react-02"] })).toBe("java-01");
  expect(nextContent({ ...plan, priority, history: ["react-02", "java-01"] })).toBe("react-02-p2");
});
test("skips topics that are off or not written yet", () => {
  expect(nextContent({ ...plan, off: new Set(["java-01"]) })).toBe("java-02");
  expect(nextContent({ ...plan, isAvailable: (id) => id === "react-02" })).toBe("react-02");
  expect(nextContent({ ...plan, isAvailable: () => false })).toBeUndefined();
});

test("a hidden part does not block the parts after it", () => {
  const priority = new Set(["java-01"]);
  const next = (hidden: string[], history: string[]) =>
    nextContent({ ...plan, tracks: ["java"], priority, history, hidden: new Set(hidden), isAvailable: (id) => !hidden.includes(id) });
  expect(next([], ["java-01"])).toBe("java-01-p2");
  expect(next(["java-01-p2"], ["java-01"])).toBe("java-01-p3");
  expect(next(["java-01"], [])).toBe("java-01-p2");
});

test.skipIf(!hasOldApp)("agrees with the old app", () => {
  type Flags = Record<string, 1>;
  const old = oldRules<{
    tutPick(
      o: { tracks: string[]; topics: Record<string, string[]>; off: Flags; prio: Flags; read: Flags; hist: string[]; skip: Set<string>; has(id: string): boolean },
      parts: number,
    ): string | null;
  }>();
  const flags = (ids: Iterable<string>): Flags => Object.fromEntries([...ids].map((id) => [id, 1]));

  for (let seed = 1; seed <= 300; seed++) {
    const random = seeded(seed);
    const all = new Map(["java", "react", "seo"].map((t) => [t, Array.from({ length: 5 }, (_, i) => `${t}-0${i + 1}`)]));
    const tracks = [...all.keys()].filter(() => random() < 0.8);
    const some = (share: number) => new Set([...all.values()].flat().filter(() => random() < share));
    const [off, missing] = [some(0.2), some(0.2)];
    const priority = new Set([...some(0.2)].filter((id) => !off.has(id)));
    const isAvailable = (id: string) => !missing.has(id);
    const parts = seed % 2 ? 4 : 1;

    // work through the whole plan, one item after the other
    const history: string[] = [];
    for (;;) {
      const next = nextContent({ tracks, topics: all, off, priority, history, isAvailable, parts });
      expect(next ?? null).toBe(
        old.tutPick(
          { tracks, topics: Object.fromEntries(all), off: flags(off), prio: flags(priority), read: flags(history), hist: history, skip: new Set(), has: isAvailable },
          parts,
        ),
      );
      if (!next) break;
      history.push(next);
    }
  }
});

test("a newcomer starts with a tutorial that has questions, if there is one", () => {
  const next = (history: string[], reviewable: string[]) =>
    nextTutorial({ ...plan, history, isWritten: () => true, isReviewable: (id) => reviewable.includes(id) });
  expect(next([], ["java-02"])).toBe("java-02");
  expect(next([], [])).toBe("java-01");
  expect(next(["java-02"], ["java-02", "java-03"])).toBe("react-01");
});

test("a star goes before a tutorial that has questions", () => {
  const next = (priority: string[]) =>
    nextTutorial({ ...plan, priority: new Set(priority), isWritten: () => true, isReviewable: (id) => id === "java-02" });
  expect(next(["react-01"])).toBe("react-01");
  expect(next(["react-01", "java-02"])).toBe("java-02");
});

test("looks ahead as if every item on the way was finished", () => {
  expect(upcoming(plan)).toEqual(["java-01", "react-01", "java-02", "react-02", "java-03"]);
  expect(upcoming(plan, 2)).toEqual(["java-01", "react-01"]);
  expect(upcoming({ ...plan, history: ["java-01"], priority: new Set(["react-02"]) }, 2)).toEqual(["react-02", "react-02-p2"]);
});

test("what most users wait for comes first", () => {
  expect(mostWanted([["a", "b"], ["b", "c"], []])).toEqual(["b", "a", "c"]);
});

test("wanted items come first in the order of their reasons, and each one once", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id }));
  const groups = [
    { ids: ["c"], reason: "corrected" },
    { ids: ["c", "gone", "b"], reason: "wanted" },
  ];
  const find = (id: string) => items.find((i) => i.id === id);
  expect(ranked(groups, items, find, 3)).toEqual([
    { id: "c", reason: "corrected" },
    { id: "b", reason: "wanted" },
    { id: "a", reason: "next in the list" },
  ]);
});
