import { eq } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";

import { materialAction } from "@/app/(app)/actions";
import type { Database } from "@/db/client";
import { explanation, lesson, quizSession, sessionItem, tutorial, user } from "@/db/schema";
import { getMaterial } from "@/services/ask";
import { finishContent } from "@/services/learning";
import { getQuiz, revealSolution, submitAnswer } from "@/services/quiz";

import { createFilledDb, today } from "./db";

const state = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => state.db }));
vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: "ann", role: "user", isAnonymous: false }) }));

let db: Database;
const reader = { id: "ann", role: "user", isAnonymous: false };
const admin = { id: "bob", role: "admin", isAnonymous: false };
const guest = { id: "ann", role: "user", isAnonymous: true };
const refused = "This item is not open to you.";

beforeEach(async () => {
  state.db = db = await createFilledDb();
});

const becomeGuest = () => db.update(user).set({ isAnonymous: true }).where(eq(user.id, "ann"));

test("every kind of content becomes text, without ids", async () => {
  await db.update(lesson).set({ title: "A lesson" }); // in the made-up plan the id is also the title
  expect(await getMaterial(reader, "tutorial", "java-01", db)).toContain("- Title: Records\n- Track: Java\n- Level: Basic\n- Part: 1");
  expect(await getMaterial(reader, "code", "java-01", db)).toContain("### File: src/Hello.java");
  const design = await getMaterial(reader, "design", "aws-01", db);
  expect(design).toContain("- API -> Database (async)");
  for (const [kind, id] of [["tutorial", "java-01"], ["code", "java-01"], ["design", "aws-01"]] as const)
    expect(await getMaterial(reader, kind, id, db)).not.toContain(id);
});

test("texts written in advance stay out", async () => {
  expect(await db.$count(explanation, eq(explanation.contentId, "java-01"))).toBeGreaterThan(0);
  expect(await getMaterial(reader, "tutorial", "java-01", db)).not.toContain("How records work.");
});

test("a draft is for admins only, and what is not there is for nobody", async () => {
  await db.update(tutorial).set({ status: "draft" }).where(eq(tutorial.id, "java-01"));
  await db.update(lesson).set({ status: "draft" }).where(eq(lesson.id, "aws-01"));
  for (const [kind, id] of [["tutorial", "java-01"], ["design", "aws-01"]] as const) {
    await expect(getMaterial(reader, kind, id, db)).rejects.toThrow(refused);
    expect(await getMaterial(admin, kind, id, db)).toContain("- Title: ");
  }
  await expect(getMaterial(admin, "code", "java-02", db)).rejects.toThrow(refused); // planned
  await expect(getMaterial(admin, "design", "java-01", db)).rejects.toThrow(refused); // another kind
});

test("a guest gets what is open to them, and nothing else", async () => {
  await becomeGuest();
  expect(await getMaterial(guest, "tutorial", "java-01", db)).toContain("Records");
  await expect(getMaterial(guest, "tutorial", "java-01-p2", db)).rejects.toThrow(refused);
  expect(await getMaterial(guest, "code", "java-01", db)).toContain("### File: src/Hello.java");

  // After today's one the next has to wait, and the one that was read stays open.
  await db.insert(lesson).values({ ...(await db.select().from(lesson).where(eq(lesson.id, "java-01")))[0], id: "java-09", position: 99 });
  await finishContent("ann", "code", "java-01", db);
  await expect(getMaterial(guest, "code", "java-09", db)).rejects.toThrow(refused);
  expect(await getMaterial(guest, "code", "java-01", db)).toContain("### File: src/Hello.java");
});

test("the action takes only a kind and an id, and says when an item is not open", async () => {
  expect(await materialAction({ kind: "tutorial", id: "java-01" })).toMatchObject({ data: expect.stringContaining("Records") });
  expect(await materialAction({ kind: "tutorial", id: "nope" })).toEqual({ error: refused });
  expect(await materialAction({ kind: "question", id: "java-018" })).toHaveProperty("error");
});

test("a missed question has what its prompt needs: options as they were shown, and none for a card", async () => {
  const set = async (mode: "quiz" | "flash", kind: "mix" | "daily") => {
    const [{ id }] = await db.insert(quizSession).values({ userId: "ann", kind, day: today, mode, required: 1 }).returning();
    return id;
  };
  const options = ["Wrong 2", "Right", "Wrong 1", "Wrong 3"];
  const quiz = await set("quiz", "mix");
  await db.insert(sessionItem).values({ sessionId: quiz, questionId: "bulk-java-1", position: 0, options });
  await submitAnswer("ann", { sessionId: quiz, questionId: "bulk-java-1", given: { option: 0 } }, db);
  expect(await getQuiz("ann", "mix", db)).toMatchObject({ misses: [{ type: "choice", trackTitle: "Java", tag: "Records", level: 2, options }] });

  const cards = await set("flash", "daily");
  await db.insert(sessionItem).values({ sessionId: cards, questionId: "bulk-java-2", position: 0, options });
  await revealSolution("ann", cards, "bulk-java-2", db);
  await submitAnswer("ann", { sessionId: cards, questionId: "bulk-java-2", given: { knewIt: false } }, db);
  expect(await getQuiz("ann", "daily", db)).toMatchObject({ misses: [{ id: "bulk-java-2", options: null }] });
});
