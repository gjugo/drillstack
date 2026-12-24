import { and, eq, isNotNull } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { answer, question, quizSession, sessionItem, user, userSettings } from "@/db/schema";
import { maxRankedPerDay, periodStart, type BoardPeriod } from "@/domain/leaderboard";
import { getBoard, getNickname, joinBoard, leaveBoard } from "@/services/leaderboard";
import { getQuiz, revealSolution, startQuiz, submitAnswer } from "@/services/quiz";
import { saveSettings } from "@/services/users";

import { createFilledDb, today } from "./db";
import { createTestUsers, removeTestUsers } from "./fixtures/test-users";

let db: Database;
const [ann, bob] = ["ann", "bob"];

beforeEach(async () => {
  db = await createFilledDb();
  for (const id of [ann, bob]) await saveSettings(id, { quiet: false }, db);
});

describe("joining", () => {
  test("nobody is on the board without joining, and leaving forgets the name", async () => {
    await db.insert(answer).values({ userId: ann, questionId: "bulk-java-1", isCorrect: true, points: 5, ranked: true });
    expect(await getBoard(ann, "all", db)).toEqual([]);
    await joinBoard(ann, " Ann ", db);
    expect(await getNickname(ann, db)).toBe("Ann");
    expect(await getBoard(bob, "all", db)).toEqual([{ nickname: "Ann", points: 5, place: 1, isOwn: false }]);
    await leaveBoard(ann, db);
    expect(await getNickname(ann, db)).toBeNull();
    expect(await getBoard(ann, "all", db)).toEqual([]);
    expect(await db.$count(userSettings, isNotNull(userSettings.nickname))).toBe(0);
  });

  test("a nickname belongs to one user, however it is written", async () => {
    await joinBoard(ann, "Ann", db);
    await expect(joinBoard(bob, "aNN", db)).rejects.toThrow("Somebody else has this nickname already.");
    await joinBoard(ann, "ANN", db); // the same user may change it
    await expect(joinBoard(bob, "a", db)).rejects.toThrow("3 to 20 letters");
    expect(await getNickname(bob, db)).toBeNull();
  });
});

describe("the board of the test users", () => {
  const now = new Date("2026-12-23T12:00:00Z");

  test.each<BoardPeriod>(["week", "month", "all"])("%s: right points and places", async (period) => {
    const count = await createTestUsers(db, now);
    const since = periodStart(period, now);
    const points = new Map<string, number>();
    const names = new Map((await db.select().from(userSettings)).filter((s) => s.onLeaderboard).map((s) => [s.userId, s.nickname!]));
    for (const a of await db.select().from(answer))
      if (a.ranked && names.has(a.userId) && (!since || a.answeredAt >= since))
        points.set(names.get(a.userId)!, (points.get(names.get(a.userId)!) ?? 0) + a.points);
    const expected = [...points]
      .filter(([, total]) => total > 0)
      .map(([nickname, total]) => ({ nickname, points: total, place: 1 + [...points.values()].filter((p) => p > total).length }));

    const board = await getBoard(bob, period, db, now);
    expect(board).toHaveLength(50);
    expect(expected.length).toBeGreaterThan(50);
    for (const { nickname, points, place } of board) expect(expected).toContainEqual({ nickname, points, place });
    expect(board.map((r) => r.points)).toEqual(expected.map((r) => r.points).sort((a, b) => b - a).slice(0, 50));
    expect(board.some((r) => r.nickname === `Tester ${count}`)).toBe(false);
  });

  test("the periods differ, and the own place is shown below the first fifty", async () => {
    await createTestUsers(db, now);
    const top = async (period: BoardPeriod) => (await getBoard(bob, period, db, now))[0].points;
    expect(await top("week")).toBeLessThan(await top("month"));
    expect(await top("month")).toBeLessThan(await top("all"));

    const [weakest] = await db.select().from(userSettings).where(eq(userSettings.nickname, "Tester 1"));
    const board = await getBoard(weakest.userId, "all", db, now);
    expect(board).toHaveLength(51);
    expect(board.at(-1)).toMatchObject({ nickname: "Tester 1", isOwn: true });
    expect(board.at(-1)!.place).toBeGreaterThan(50);
  });

  test("they can be made again and removed, and nobody else is touched", async () => {
    await createTestUsers(db, now);
    await createTestUsers(db, now);
    await removeTestUsers(db);
    expect((await db.select().from(user)).map((u) => u.id).sort()).toEqual([ann, bob]);
  });
});

describe("what changes the board", () => {
  const boardPoints = async () => (await getBoard(ann, "week", db))[0]?.points ?? 0;

  /** Answers the open question of today's practice after a while, by default the right way. */
  async function answerNext(seconds = 5) {
    const quiz = await getQuiz(ann, "mix", db);
    if (quiz.status !== "question") return null;
    const { sessionId, question: q } = quiz;
    await db
      .update(sessionItem)
      .set({ shownAt: new Date(Date.now() - seconds * 1000) })
      .where(and(eq(sessionItem.sessionId, sessionId), eq(sessionItem.questionId, q.id)));
    const [{ body }] = await db.select().from(question).where(eq(question.id, q.id));
    if (q.options) return submitAnswer(ann, { sessionId, questionId: q.id, given: { option: q.options.indexOf(body.answer) } }, db);
    const { rubric } = await revealSolution(ann, sessionId, q.id, db);
    return submitAnswer(ann, { sessionId, questionId: q.id, given: rubric ? { ticked: [0] } : { knewIt: true } }, db);
  }

  beforeEach(() => joinBoard(ann, "Ann", db));

  test("a first answer does, the same question again does not", async () => {
    await startQuiz(ann, "mix", db);
    const first = await answerNext();
    expect(first!.points).toBeGreaterThan(0);
    expect(await boardPoints()).toBe(first!.points);

    // The set of another day has the same question again.
    const [{ questionId }] = await db.select().from(answer);
    await db.update(quizSession).set({ day: "2026-01-01" });
    const [again] = await db
      .insert(quizSession)
      .values({ userId: ann, kind: "mix", day: today, mode: "quiz", required: 1 })
      .returning();
    await db.insert(sessionItem).values({ sessionId: again.id, position: 0, questionId });
    expect((await answerNext())!.points).toBe(first!.points);
    expect(await boardPoints()).toBe(first!.points);
  });

  test("flashcards and open prompts do not", async () => {
    await saveSettings(ann, { mode: "flash" }, db);
    await startQuiz(ann, "mix", db);
    const types = new Set((await db.select({ type: question.type }).from(sessionItem).innerJoin(question, eq(question.id, sessionItem.questionId))).map((r) => r.type));
    expect(types).toEqual(new Set(["choice", "open"]));
    while (await answerNext());
    expect((await db.select().from(answer)).reduce((sum, a) => sum + a.points, 0)).toBeGreaterThan(0);
    expect(await boardPoints()).toBe(0);
  });

  test("an answer in less than a second does not, but pays personal points", async () => {
    await startQuiz(ann, "mix", db);
    expect((await answerNext(0))!.points).toBeGreaterThan(0);
    expect(await boardPoints()).toBe(0);
    await answerNext(2);
    expect(await boardPoints()).toBeGreaterThan(0);
  });

  test("the clock starts when the question is first shown, not when the page is loaded again", async () => {
    await startQuiz(ann, "mix", db);
    const shown = async () => (await db.select().from(sessionItem).where(isNotNull(sessionItem.shownAt))).map((i) => i.shownAt);
    await getQuiz(ann, "mix", db);
    const first = await shown();
    expect(first).toHaveLength(1);
    await getQuiz(ann, "mix", db);
    expect(await shown()).toEqual(first);
  });

  test("more answers in a day than anybody learns from do not", async () => {
    const [template] = await db.select().from(question).where(eq(question.id, "bulk-java-1"));
    const ids = Array.from({ length: maxRankedPerDay }, (_, i) => `many-${i}`);
    await db.insert(question).values(ids.map((id) => ({ ...template, id, prompt: id, promptHash: id, status: "retired" as const })));
    await db.insert(answer).values(ids.map((questionId) => ({ userId: ann, questionId, isCorrect: true, points: 5, ranked: true })));
    const before = await boardPoints();
    await startQuiz(ann, "mix", db);
    await answerNext();
    expect(await boardPoints()).toBe(before);

    // A day later new answers count again.
    await db.update(answer).set({ answeredAt: new Date(Date.now() - 25 * 60 * 60 * 1000) });
    await answerNext();
    expect(await db.$count(answer, eq(answer.ranked, true))).toBe(maxRankedPerDay + 1);
  });
});
