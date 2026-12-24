import { describe, expect, test } from "vitest";

import { levels, type Level } from "@/config/settings";

import { hasOldApp, oldRules, seeded } from "../../tests/old-app";

import { addDays } from "./day";
import { nextCard, nextOpenCard, pickMix, pickOpen, pickReview, type Candidate, type Card } from "./questions";
import type { Random } from "./random";
import { choicePoints, questionLevels, scoreOpen, type QuestionLevel } from "./scoring";

const today = "2026-12-24";
const question = (id: string, extra: Partial<Candidate> = {}): Candidate => ({
  id,
  trackId: "java",
  topicId: "java-01",
  type: "choice",
  level: 3,
  priority: false,
  addedOn: "2026-12-01",
  ...extra,
});
const card = (extra: Partial<Card> = {}): Card => ({
  box: 3,
  dueOn: addDays(today, 5),
  rightCount: 1,
  wrongCount: 0,
  lastOn: addDays(today, -2),
  ...extra,
});
const many = (count: number, prefix: string, extra?: Partial<Candidate>) =>
  Array.from({ length: count }, (_, i) => question(`${prefix}${i}`, extra));

describe("points", () => {
  test("per level and mode", () => {
    const points = (mode: "quiz" | "flash") => questionLevels.map((level) => choicePoints(level, true, mode));
    expect(points("quiz")).toEqual([5, 10, 15]);
    expect(points("flash")).toEqual([3, 5, 8]);
    expect(choicePoints(3, false, "quiz")).toBe(0);
  });
  test("an open prompt is right from 60 %", () => {
    expect(scoreOpen(3, 5)).toEqual({ isCorrect: true, points: 9 });
    expect(scoreOpen(2, 5)).toEqual({ isCorrect: false, points: 6 });
  });
});

describe("spaced repetition", () => {
  test("a wrong answer returns tomorrow", () => {
    expect(nextCard(card({ box: 5 }), false, today)).toMatchObject({ box: 1, dueOn: "2026-12-25", wrongCount: 1 });
  });
  test("right answers return after 7, 21 and 60 days", () => {
    const first = nextCard(undefined, true, today);
    expect(first).toEqual({ box: 3, dueOn: "2026-12-31", rightCount: 1, wrongCount: 0, lastOn: today });
    expect(nextCard(first, true, today)).toMatchObject({ box: 4, dueOn: "2027-01-14" });
    expect(nextCard(card({ box: 5 }), true, today)).toMatchObject({ box: 5, dueOn: "2027-02-22" });
  });
  test("after a miss, the next right answer returns after 3 days", () => {
    expect(nextCard(card({ box: 1 }), true, today)).toMatchObject({ box: 2, dueOn: "2026-12-27" });
  });
  test("an open prompt never falls due", () => {
    expect(nextOpenCard(undefined, true, today)).toMatchObject({ dueOn: null, rightCount: 1 });
  });
});

describe("daily review", () => {
  const pick = (questions: Candidate[], cards: [string, Card][] = [], count = 10) =>
    pickReview({ questions, cards: new Map(cards), today, count, level: "senior", random: seeded(1) });

  test("at most 60 % are due cards while there are new questions", () => {
    const due = many(9, "due");
    const ids = pick([...due, ...many(9, "new", { topicId: "java-02" })], due.map((q) => [q.id, card({ dueOn: today })]));
    expect(ids.filter((id) => id.startsWith("due"))).toHaveLength(6);
    expect(ids).toHaveLength(10);
  });
  test("priority topics come first", () => {
    const ids = pick([...many(5, "a"), question("hot", { topicId: "java-09", priority: true })], [], 1);
    expect(ids).toEqual(["hot"]);
  });
  test("never repeats what was answered today", () => {
    expect(pick([question("a")], [["a", card({ lastOn: today })]])).toEqual([]);
  });
  test("leaves out open prompts", () => {
    expect(pick([question("a", { type: "open" })])).toEqual([]);
  });
});

test("mixed practice takes only chosen tracks, and at most half due cards", () => {
  const due = many(9, "due");
  const ids = pickMix({
    questions: [...due, ...many(9, "react", { trackId: "react" }), ...many(9, "seo", { trackId: "seo" })],
    cards: new Map(due.map((q) => [q.id, card({ dueOn: today })])),
    tracks: ["java", "react"],
    today,
    count: 10,
    level: "senior",
    random: seeded(1),
  });
  expect(ids.filter((id) => id.startsWith("due"))).toHaveLength(5);
  expect(ids.filter((id) => id.startsWith("react"))).toHaveLength(5);
});

// The same random numbers must give the same choice, in the same order.
test.skipIf(!hasOldApp)("agrees with the old app", () => {
  type OldQuestion = { id: string; track: string; grp: string; type?: string; level: number; hot?: boolean; added: string };
  type OldCard = { b: number; due: string | null; r: number; w: number; last: string };
  type OldCards = Record<string, OldCard>;
  type Exclude = Set<string>;
  const old = oldRules<{
    points(q: { level: number }, ok: boolean, mode: string): number;
    nextCard(card: OldCard | undefined, ok: boolean, today: string): OldCard;
    pick(qs: OldQuestion[], cards: OldCards, tracks: string[], today: string, count: number, exclude: Exclude, rnd: Random, level: Level): string[];
    pickOpen(qs: OldQuestion[], cards: OldCards, exclude: Exclude, rnd: Random): string | null;
    review(qs: OldQuestion[], cards: OldCards, today: string, count: number, exclude: Exclude, rnd: Random, level: Level): string[];
  }>();
  const toOldCard = (c: Card): OldCard => ({ b: c.box, due: c.dueOn, r: c.rightCount, w: c.wrongCount, last: c.lastOn });

  for (const level of questionLevels)
    for (const mode of ["quiz", "flash"] as const)
      expect(choicePoints(level, true, mode)).toBe(old.points({ level }, true, mode));

  for (let seed = 1; seed <= 400; seed++) {
    const random = seeded(seed);
    const int = (max: number) => Math.floor(random() * max);
    const tracks = ["java", "react", "seo", "ai"].slice(0, 1 + int(4));
    const questions = Array.from({ length: int(60) }, (_, i) => {
      const trackId = ["java", "react", "seo", "ai"][int(4)];
      return question(`q${i}`, {
        trackId,
        topicId: `${trackId}-0${int(5)}`,
        type: random() < 0.15 ? "open" : "choice",
        level: (1 + int(3)) as QuestionLevel,
        priority: random() < 0.2,
        addedOn: addDays(today, -int(5)),
      });
    });
    const cards = new Map<string, Card>();
    for (const q of questions)
      if (random() < seed / 400)
        cards.set(q.id, card({ box: 1 + int(5), dueOn: random() < 0.1 ? null : addDays(today, int(12) - 6), lastOn: addDays(today, -int(8)) }));
    const exclude = new Set(questions.filter(() => random() < 0.1).map((q) => q.id));
    const level = levels[int(3)];
    const count = [10, 5][int(2)];

    const oldQuestions = questions.map((q) => ({ id: q.id, track: q.trackId, grp: q.topicId, type: q.type === "open" ? "open" : undefined, level: q.level, hot: q.priority || undefined, added: q.addedOn }));
    const oldCards = Object.fromEntries([...cards].map(([id, c]) => [id, toOldCard(c)]));
    const input = { questions, cards, today, count, exclude, level };

    expect(pickReview({ ...input, random: seeded(seed) })).toEqual(
      Array.from(old.review(oldQuestions, oldCards, today, count, exclude, seeded(seed), level)),
    );
    expect(pickMix({ ...input, tracks, random: seeded(seed) })).toEqual(
      Array.from(old.pick(oldQuestions, oldCards, tracks, today, count, exclude, seeded(seed), level)),
    );
    expect(pickOpen({ ...input, random: seeded(seed) }) ?? null).toBe(
      old.pickOpen(oldQuestions, oldCards, exclude, seeded(seed)),
    );
    for (const c of [undefined, ...cards.values()])
      for (const ok of [true, false])
        expect(toOldCard(nextCard(c, ok, today))).toEqual({ ...old.nextCard(c && toOldCard(c), ok, today) });
  }
});
