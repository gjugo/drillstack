import { sql } from "drizzle-orm";
import { beforeAll, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { answer, lesson, question, quizSession, topic, track, user, userSettings } from "@/db/schema";

import { createTestDb } from "./db";

let db: Database;
let sessionId: string;

/** The name of the constraint that stops a statement. */
async function violated(statement: Promise<unknown>) {
  try {
    await statement;
  } catch (error) {
    const cause = (error as { cause?: { constraint?: string } }).cause;
    return cause?.constraint;
  }
  return "nothing";
}

beforeAll(async () => {
  db = await createTestDb();
  await db.insert(user).values({ id: "u", email: "u@example.com", name: "U" });
  await db.insert(track).values({ id: "java", title: "Java", position: 0 });
  await db.insert(topic).values({ id: "java-01", trackId: "java", position: 0, title: "T", level: "intro" });
  await db.insert(question).values({
    id: "q",
    topicId: "java-01",
    trackId: "java",
    tag: "T",
    level: 1,
    prompt: "?",
    promptHash: "h",
    body: { answer: "a", wrong: ["b", "c", "d"], why: "w" },
  });
  const sessions = await db
    .insert(quizSession)
    .values([
      { userId: "u", kind: "daily", day: "2026-12-22", mode: "quiz", required: 1 },
      { userId: "u", kind: "daily", day: "2026-12-23", mode: "quiz", required: 1 },
    ])
    .returning();
  sessionId = sessions[0].id;
  await db.insert(answer).values({
    userId: "u", sessionId, questionId: "q", isCorrect: true, points: 5, ranked: true,
  });
});

test("a question scores once per session and ranks once per user", async () => {
  const again = { userId: "u", questionId: "q", isCorrect: true, points: 5 };
  expect(await violated(db.insert(answer).values({ ...again, sessionId, ranked: false }))).toBe(
    "answer_session_question",
  );
  expect(await violated(db.insert(answer).values({ ...again, ranked: true }))).toBe("answer_ranked_once");
  expect(await violated(db.insert(answer).values({ ...again, points: -1, ranked: false }))).toBe(
    "answer_points_check",
  );
});

test("the leaderboard needs a nickname", async () => {
  expect(await violated(db.insert(userSettings).values({ userId: "u", onLeaderboard: true }))).toBe(
    "user_settings_nickname_check",
  );
});

test("only a planned lesson may be empty", async () => {
  const row = { kind: "code" as const, track: "java", title: "L", level: "basic" as const };
  expect(await violated(db.insert(lesson).values({ ...row, id: "java-01", position: 0 }))).toBe("nothing");
  expect(
    await violated(db.insert(lesson).values({ ...row, id: "java-02", position: 1, status: "live" })),
  ).toBe("lesson_body_check");
});

test("the constraints written by hand exist", async () => {
  expect(await violated(db.execute(sql`update "user" set role = 'owner'`))).toBe("user_role_check");
  const { rows } = (await db.execute(
    sql`select indexdef from pg_indexes where indexname = 'answer_ranked_time'`,
  )) as unknown as { rows: { indexdef: string }[] };
  expect(rows[0].indexdef).toContain("INCLUDE (user_id, points) WHERE ranked");
});
