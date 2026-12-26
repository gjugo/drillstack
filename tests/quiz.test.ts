import { and, eq, isNotNull } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { answer, dailyProgress, question, quizSession, reviewCard, sessionItem, tutorial } from "@/db/schema";
import { addDays } from "@/domain/day";
import { finishContent } from "@/services/learning";
import { extendQuiz, getQuiz, revealSolution, startQuiz, submitAnswer, type QuizKind } from "@/services/quiz";
import { saveSettings } from "@/services/users";

import { createFilledDb, today } from "./db";

let db: Database;
const [ann, bob] = ["ann", "bob"];

beforeEach(async () => {
  db = await createFilledDb();
});

async function current(kind: QuizKind = "daily", userId = ann) {
  const quiz = await getQuiz(userId, kind, db);
  if (quiz.status !== "question") throw new Error(`no question, but ${quiz.status}`);
  await db.update(sessionItem).set({ shownAt: new Date(Date.now() - 5000) }).where(isNotNull(sessionItem.shownAt)); // time to read
  return quiz;
}

/** The index of the right option, or of a wrong one. */
async function optionOf(q: { id: string; options: string[] | null }, right: boolean) {
  const [{ body }] = await db.select().from(question).where(eq(question.id, q.id));
  return q.options!.findIndex((o) => (o === body.answer) === right);
}

async function answerCurrent({ kind = "daily" as QuizKind, right = true } = {}) {
  const { sessionId, question: q } = await current(kind);
  if (q.type === "open") {
    await revealSolution(ann, sessionId, q.id, db);
    return submitAnswer(ann, { sessionId, questionId: q.id, given: { ticked: right ? [0, 1] : [] } }, db);
  }
  return submitAnswer(ann, { sessionId, questionId: q.id, given: { option: await optionOf(q, right) } }, db);
}

async function startReview() {
  await finishContent(ann, "tutorial", "java-01", db);
  await startQuiz(ann, "daily", db);
}

async function finishAll(kind: QuizKind = "daily") {
  let result;
  do result = await answerCurrent({ kind });
  while (!result.isLast);
  return result;
}

/** The first choice question of the set; everything before it is answered. */
async function firstChoice(kind: QuizKind = "daily") {
  while ((await current(kind)).question.type === "open") await answerCurrent({ kind });
  return current(kind);
}

describe("choosing the set", () => {
  test("the review holds ten questions on what was read", async () => {
    expect(await getQuiz(ann, "daily", db)).toMatchObject({ status: "ready", available: 0, hasRead: false });
    await expect(startQuiz(ann, "daily", db)).rejects.toThrow("no questions");
    await startReview();
    const items = await db.select().from(sessionItem);
    expect(items).toHaveLength(10); // the only open prompt belongs to a topic that was not read
    expect(items.every((i) => !i.questionId.startsWith("bulk-design"))).toBe(true);
  });

  test("starting twice at once makes one set", async () => {
    await finishContent(ann, "tutorial", "java-01", db);
    await Promise.all([startQuiz(ann, "daily", db), startQuiz(ann, "daily", db)]);
    expect(await db.select().from(quizSession)).toHaveLength(1);
  });

  test("mixed practice avoids the questions of today's review and adds an open prompt", async () => {
    await startReview();
    const review = new Set((await db.select().from(sessionItem)).map((i) => i.questionId));
    await startQuiz(ann, "mix", db);
    const all = (await db.select().from(sessionItem)).map((i) => i.questionId);
    expect(all).toHaveLength(21);
    expect(new Set(all).size).toBe(21);
    expect(all.filter((id) => !review.has(id))).toContain("design-o01");
  });
});

describe("before the answer", () => {
  test("nothing gives it away", async () => {
    await startReview();
    const { question: q } = await firstChoice();
    expect(Object.keys(q).sort()).toEqual(["code", "id", "level", "options", "prompt", "solution", "tag", "trackId", "trackTitle", "type"]);
    expect(q.solution).toBeNull();
    expect(q.options).toHaveLength(4);
    expect(JSON.stringify(q)).not.toContain("Secret");
  });

  test("a finished set shows what was missed, with the answer and the reason", async () => {
    await startReview();
    const { question: q } = await firstChoice();
    await answerCurrent({ right: false });
    await finishAll();
    const quiz = await getQuiz(ann, "daily", db);
    if (quiz.status !== "finished") throw new Error(quiz.status);
    expect(quiz.comingBack).toBe(1);
    expect(quiz.misses).toMatchObject([{ id: q.id, prompt: q.prompt, solution: { answer: "Right" } }]);
    expect(quiz.misses[0].solution.why).toBeTruthy();
  });

  test("a quiz question cannot be revealed", async () => {
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    await expect(revealSolution(ann, sessionId, q.id, db)).rejects.toThrow("Choose an answer first");
  });

  test("a flashcard shows no options, and must be revealed before it is judged", async () => {
    await saveSettings(ann, { mode: "flash" }, db);
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    expect(q.options).toBeNull();
    const given = { knewIt: true };
    await expect(submitAnswer(ann, { sessionId, questionId: q.id, given }, db)).rejects.toThrow("Look at the answer first");
    await revealSolution(ann, sessionId, q.id, db);
    expect((await current()).question.solution?.answer).toBe("Right"); // also after a reload
    const { points } = await submitAnswer(ann, { sessionId, questionId: q.id, given }, db);
    expect(points).toBe({ 1: 3, 2: 5, 3: 8 }[q.level]);
  });

  test("a corrected question gets new options", async () => {
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    const [{ body }] = await db.select().from(question).where(eq(question.id, q.id));
    await db.update(question).set({ body: { ...body, answer: "Corrected" } }).where(eq(question.id, q.id));
    const submit = submitAnswer(ann, { sessionId, questionId: q.id, given: { option: 0 } }, db);
    await expect(submit).rejects.toThrow("just been corrected");
    expect((await current()).question.options).toContain("Corrected");
  });

  test("a question that became an open prompt can still be answered", async () => {
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    await db.update(question).set({ type: "open", body: { answer: "Because.", rubric: ["One"] } }).where(eq(question.id, q.id));
    expect((await current()).question.options).toBeNull();
    await revealSolution(ann, sessionId, q.id, db);
    const { isCorrect } = await submitAnswer(ann, { sessionId, questionId: q.id, given: { ticked: [0] } }, db);
    expect(isCorrect).toBe(true);
  });

  test("the answer does not link to a hidden tutorial", async () => {
    await startReview();
    await db.update(tutorial).set({ status: "retired" }).where(eq(tutorial.id, "java-01"));
    expect((await answerCurrent()).solution.tutorial).toBeNull();
  });
});

describe("scoring", () => {
  test("a right answer writes the answer, the card and the day", async () => {
    await startReview();
    const { question: q } = await firstChoice();
    const result = await answerCurrent();
    expect(result).toMatchObject({ isCorrect: true, bonus: 0, returnsOn: addDays(today, 7), isLast: false });
    expect(result.solution).toMatchObject({ answer: "Right", tutorial: { id: "java-01" } });
    const points = { 1: 5, 2: 10, 3: 15 }[q.level];
    expect(await db.select().from(answer)).toMatchObject([{ questionId: q.id, isCorrect: true, points, ranked: true }]);
    expect(await db.select().from(reviewCard)).toMatchObject([{ questionId: q.id, box: 3 }]);
    expect(await db.select().from(dailyProgress)).toMatchObject([{ day: today, answered: 1, correct: 1, points }]);
  });

  test("a double click scores once and gets the same result", async () => {
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    const right = { sessionId, questionId: q.id, given: { option: await optionOf(q, true) } };
    const wrong = { ...right, given: { option: await optionOf(q, false) } };
    const [first, second] = await Promise.all([submitAnswer(ann, right, db), submitAnswer(ann, wrong, db)]);
    expect(second).toMatchObject({ isCorrect: first.isCorrect, points: first.points });
    expect(await db.select().from(answer)).toHaveLength(1);
    expect(await db.select().from(dailyProgress)).toMatchObject([{ answered: 1, points: first.points }]);
  });

  test("a wrong answer returns tomorrow", async () => {
    await startReview();
    await firstChoice();
    expect(await answerCurrent({ right: false })).toMatchObject({ isCorrect: false, points: 0, returnsOn: addDays(today, 1) });
  });

  test("the last answer finishes the review and pays the bonus once", async () => {
    await startReview();
    const result = await finishAll();
    expect(result).toMatchObject({ bonus: 20, finished: { section: "review" } });
    const [day] = await db.select().from(dailyProgress);
    const answers = await db.select().from(answer);
    expect(day).toMatchObject({ reviewDone: true, mixDone: false, answered: 10 });
    expect(day.points).toBe(20 + answers.reduce((sum, a) => sum + a.points, 0));

    await extendQuiz(ann, "daily", db);
    await extendQuiz(ann, "daily", db); // a second click adds nothing
    expect((await current()).total).toBe(15);
    expect(await finishAll()).toMatchObject({ bonus: 0, finished: null });
  });

  test("mixed practice is not a review, unless nothing has been read yet", async () => {
    await startQuiz(ann, "mix", db);
    expect(await finishAll("mix")).toMatchObject({ bonus: 20 });
    expect(await db.select().from(dailyProgress)).toMatchObject([{ reviewDone: true, mixDone: true }]);

    await db.delete(quizSession);
    await db.delete(dailyProgress);
    await finishContent(ann, "tutorial", "java-01", db);
    await startQuiz(ann, "mix", db);
    expect(await finishAll("mix")).toMatchObject({ bonus: 0, finished: { section: "mix" } });
    expect(await db.select().from(dailyProgress)).toMatchObject([{ reviewDone: false, mixDone: true }]);
  });

  test("mixed practice also keeps the streak while only topics without multiple choice were read", async () => {
    await finishContent(ann, "tutorial", "java-01", db);
    await db.update(question).set({ status: "retired" }).where(and(eq(question.topicId, "java-01"), eq(question.type, "choice")));
    await db.update(question).set({ topicId: "java-01", tutorialId: null }).where(eq(question.id, "design-o01"));
    expect(await getQuiz(ann, "daily", db)).toMatchObject({ status: "ready", available: 0, hasRead: true, canReview: false });
    await startQuiz(ann, "mix", db);
    expect(await finishAll("mix")).toMatchObject({ bonus: 20 });
    expect(await db.select().from(dailyProgress)).toMatchObject([{ reviewDone: true, mixDone: true }]);
  });

  test("impossible answers are refused", async () => {
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    for (const given of [{ option: 4 }, { option: -1 }, { knewIt: true }, { ticked: [0] }])
      await expect(submitAnswer(ann, { sessionId, questionId: q.id, given }, db)).rejects.toThrow();
    await expect(submitAnswer(ann, { sessionId, questionId: "design-o01", given: { option: 0 } }, db)).rejects.toThrow("not part of your set");
    expect(await db.select().from(answer)).toEqual([]);
  });

  test("an old set takes no answers, yesterday's still does", async () => {
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    const submit = async () => submitAnswer(ann, { sessionId, questionId: q.id, given: { option: await optionOf(q, true) } }, db);
    await db.update(quizSession).set({ day: addDays(today, -2) });
    await expect(submit()).rejects.toThrow("another day");
    await db.update(quizSession).set({ day: addDays(today, -1) });
    await submit();
    expect(await db.select().from(dailyProgress)).toMatchObject([{ day: addDays(today, -1), answered: 1 }]);
  });
});

describe("what counts for the leaderboard", () => {
  const ranked = async () => (await db.select().from(answer)).map((a) => a.ranked);

  test("not a question with a card from before", async () => {
    await startReview();
    const { question: q } = await firstChoice();
    await db.insert(reviewCard).values({ userId: ann, questionId: q.id, box: 3, lastOn: "2026-01-01", rightCount: 1 });
    await answerCurrent();
    expect(await ranked()).toEqual([false]);
  });

  test("not a question whose answer was looked at before", async () => {
    await saveSettings(ann, { mode: "flash" }, db);
    await startReview();
    const { sessionId, question: q } = await firstChoice();
    await revealSolution(ann, sessionId, q.id, db);
    // the next day, in quiz mode, the same question comes up again
    await db.update(quizSession).set({ day: addDays(today, -3) });
    const [next] = await db.insert(quizSession).values({ userId: ann, kind: "daily", day: today, mode: "quiz", required: 1 }).returning();
    await db.insert(sessionItem).values({ sessionId: next.id, position: 0, questionId: q.id });
    await answerCurrent();
    expect(await ranked()).toEqual([false]);
  });

  test("not flashcards and open prompts", async () => {
    await saveSettings(ann, { mode: "flash" }, db);
    await startQuiz(ann, "mix", db);
    for (;;) {
      const quiz = await getQuiz(ann, "mix", db);
      if (quiz.status !== "question") break;
      const { sessionId, question: q } = quiz;
      const { rubric } = await revealSolution(ann, sessionId, q.id, db);
      await submitAnswer(ann, { sessionId, questionId: q.id, given: rubric ? { ticked: [0, 1] } : { knewIt: true } }, db);
    }
    expect(new Set(await ranked())).toEqual(new Set([false]));
  });
});

test("nobody can answer or reveal in someone else's set", async () => {
  await startReview();
  const { sessionId, question: q } = await firstChoice();
  await expect(submitAnswer(bob, { sessionId, questionId: q.id, given: { option: 0 } }, db)).rejects.toThrow("not part of your set");
  await expect(revealSolution(bob, sessionId, q.id, db)).rejects.toThrow("not part of your set");
  expect(await getQuiz(bob, "daily", db)).toMatchObject({ status: "ready" });
});

test("a question that goes back to draft leaves a running set, and returns after the release", async () => {
  await startQuiz(ann, "mix", db);
  const { sessionId, question: q, total } = await current("mix");
  const setStatus = (status: "draft" | "live") => db.update(question).set({ status }).where(eq(question.id, q.id));
  await setStatus("draft");
  expect((await current("mix")).question.id).not.toBe(q.id);
  await expect(revealSolution(ann, sessionId, q.id, db)).rejects.toThrow("just been corrected");
  await expect(submitAnswer(ann, { sessionId, questionId: q.id, given: { option: 0 } }, db)).rejects.toThrow("just been corrected");
  await setStatus("live");
  expect(await current("mix")).toMatchObject({ question: { id: q.id }, total });
});

describe("a question of the set goes back to draft for good", () => {
  const toDraft = (id: string) => db.update(question).set({ status: "draft" }).where(eq(question.id, id));

  test("the others finish the review and pay the bonus", async () => {
    await startReview();
    await toDraft((await current()).question.id);
    expect(await finishAll()).toMatchObject({ bonus: 20, finished: { section: "review" } });
    expect(await db.select().from(dailyProgress)).toMatchObject([{ reviewDone: true, answered: 9 }]);
    // Nobody was asked it, so it is neither part of the result nor missed.
    expect(await getQuiz(ann, "daily", db)).toMatchObject({ status: "finished", right: 9, total: 9, comingBack: 0, misses: [], streak: 1 });
  });

  test("the review is finished once, also if it was the last open question", async () => {
    await startReview();
    for (let i = 0; i < 9; i++) await answerCurrent();
    const [{ points }] = await db.select().from(dailyProgress);
    await toDraft((await current()).question.id);
    await Promise.all([getQuiz(ann, "daily", db), getQuiz(ann, "daily", db)]);
    expect(await getQuiz(ann, "daily", db)).toMatchObject({ status: "finished", pointsToday: points + 20, streak: 1 });
    expect(await db.select().from(dailyProgress)).toMatchObject([{ reviewDone: true, answered: 9, points: points + 20 }]);
  });

  test("a set without any answer pays nothing", async () => {
    await startReview();
    for (const { questionId } of await db.select().from(sessionItem)) await toDraft(questionId);
    expect(await getQuiz(ann, "daily", db)).toMatchObject({ status: "finished", total: 0, streak: 0 });
    expect(await db.select().from(dailyProgress)).toEqual([]);
  });

  test("a set that lost all its questions is finished with an added one", async () => {
    await startReview();
    for (const { questionId } of await db.select().from(sessionItem)) await toDraft(questionId);
    await extendQuiz(ann, "daily", db);
    expect(await answerCurrent()).toMatchObject({ bonus: 20 });
    expect(await db.select().from(dailyProgress)).toMatchObject([{ reviewDone: true, answered: 1 }]);
  });
});
