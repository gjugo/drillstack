import { beforeEach, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { question, reviewCard } from "@/db/schema";
import { addDays } from "@/domain/day";
import { finishContent } from "@/services/learning";
import { getQuiz, startQuiz, submitAnswer } from "@/services/quiz";
import { getNextPart, getTodaysParts } from "@/services/today";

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
