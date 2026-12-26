import { and, eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { dailyProgress, lesson, question, reviewCard } from "@/db/schema";
import { addDays } from "@/domain/day";
import { finishContent } from "@/services/learning";
import { getProgress } from "@/services/progress";
import { getQuiz, startQuiz, submitAnswer } from "@/services/quiz";
import { getNextPart, getTodaysParts, openQuiz } from "@/services/today";

import { createFilledDb, today } from "./db";

let db: Database;
beforeEach(async () => {
  db = await createFilledDb();
});

test("a new user begins with the first tutorial, because there is nothing to review", async () => {
  const { parts, next } = await getTodaysParts("ann", db);
  expect(parts.review.isReady).toBe(false);
  expect(next).toBe("tutorial");
  expect((await getNextPart("ann", db))?.id).toBe(next);
  expect(parts.tutorial.item?.id).toBeTruthy();
});

test("after the first tutorial the review comes next", async () => {
  await finishContent("ann", "tutorial", "java-01", db);
  const { parts, next } = await getTodaysParts("ann", db);
  expect(parts.tutorial.share).toBe(1);
  expect(next).toBe("review");
  expect((await getNextPart("ann", db))?.id).toBe(next);
});

test("a review with nothing due is not offered", async () => {
  await finishContent("ann", "tutorial", "java-01", db);
  const questions = await db.select({ id: question.id }).from(question);
  await db.insert(reviewCard).values(questions.map(({ id }) => ({ userId: "ann", questionId: id, box: 3, lastOn: today, dueOn: addDays(today, 7), rightCount: 1 })));
  const { parts, next } = await getTodaysParts("ann", db);
  expect(parts.review.isReady).toBe(false);
  expect(next).toBe("mix");
  expect((await getNextPart("ann", db))?.id).toBe(next);
});

test("a review that was opened stays on offer, even if its questions were answered elsewhere since", async () => {
  await finishContent("ann", "tutorial", "java-01", db);
  await startQuiz("ann", "daily", db);
  const questions = await db.select({ id: question.id }).from(question);
  await db.insert(reviewCard).values(questions.map(({ id }) => ({ userId: "ann", questionId: id, box: 3, lastOn: today, dueOn: addDays(today, 7), rightCount: 1 })));
  const { parts, next } = await getTodaysParts("ann", db);
  expect(parts.review.isReady).toBe(true);
  expect(next).toBe("review");
  expect((await getNextPart("ann", db))?.id).toBe(next);
});

test("a set that was begun comes before a review that was not", async () => {
  await finishContent("ann", "tutorial", "java-01", db);
  await startQuiz("ann", "mix", db);
  const quiz = await getQuiz("ann", "mix", db);
  if (quiz.status !== "question") throw new Error(quiz.status);
  await submitAnswer("ann", { sessionId: quiz.sessionId, questionId: quiz.question.id, given: { option: 0 } }, db);
  const { next } = await getTodaysParts("ann", db);
  expect(next).toBe("mix");
  expect((await getNextPart("ann", db))?.id).toBe(next);
});

test("a review that ends because its last question was taken away still makes a full day", async () => {
  await db.update(lesson).set({ status: "retired" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  await db.insert(dailyProgress).values({ userId: "ann", day: today, mixDone: true });
  await finishContent("ann", "tutorial", "java-01", db);
  await finishContent("ann", "design", "aws-01", db);
  await startQuiz("ann", "daily", db);
  for (let isLast = false; !isLast; ) {
    const quiz = await openQuiz("ann", "daily", db);
    if (quiz.status !== "question") throw new Error(quiz.status);
    const { sessionId, question: q, number, total } = quiz;
    isLast = number === total;
    if (isLast) await db.update(question).set({ status: "draft" }).where(eq(question.id, q.id));
    else await submitAnswer("ann", { sessionId, questionId: q.id, given: { option: 0 } }, db);
  }
  expect((await getProgress("ann", db)).done.get(today)).toMatchObject({ isFull: false });
  expect((await openQuiz("ann", "daily", db)).status).toBe("finished");
  expect((await getProgress("ann", db)).done.get(today)).toMatchObject({ isFull: true });
});
