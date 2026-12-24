import { eq } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { question, rateLimit, user } from "@/db/schema";
import { startQuiz } from "@/services/quiz";
import { getOpenReports, reportQuestion } from "@/services/reports";

import { hideAction, releaseAction, resolveReportsAction } from "@/app/(app)/admin/actions";
import { deleteAccountAction, reportQuestionAction, saveSettingsAction } from "@/app/(app)/actions";

import { createFilledDb } from "./db";

const state = vi.hoisted(() => ({ db: undefined as unknown, userId: "ann" }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => state.db }));
vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: state.userId, email: `${state.userId}@example.com` }) }));

let db: Database;
const id = "bulk-java-1";
const statusOf = async () => (await db.select().from(question).where(eq(question.id, id)))[0].status;

beforeEach(async () => {
  state.db = db = await createFilledDb();
  await db.update(user).set({ role: "admin" }).where(eq(user.id, "bob"));
  await db.update(question).set({ status: "draft" }).where(eq(question.id, id));
  state.userId = "ann";
});

test("only an admin can release, hide and close reports", async () => {
  const all = [
    () => releaseAction({ type: "question", ids: [id] }),
    () => hideAction({ type: "question", id }),
    () => resolveReportsAction({ questionId: id }),
  ];
  for (const action of all) expect(await action()).toEqual({ error: "Only an admin can do this." });
  expect(await statusOf()).toBe("draft");

  state.userId = "bob";
  expect(await all[0]()).toEqual({ data: undefined });
  expect(await statusOf()).toBe("live");
  await db.delete(question).where(eq(question.type, "open"));
  await startQuiz("ann", "mix", db);
  const [asked] = await db.query.sessionItem.findMany({ limit: 1 });
  await reportQuestion("ann", asked.questionId, "Wrong", db);
  await hideAction({ type: "question", id: asked.questionId });
  expect(await getOpenReports(db)).toEqual([]);
});

test("an account is deleted only with its own address", async () => {
  expect(await deleteAccountAction({ email: "bob@example.com" })).toEqual({ error: "This is not the address of your account." });
  expect(await db.$count(user)).toBe(2);
});

test("a report needs a text of a sensible length", async () => {
  for (const text of ["", "  ", "x".repeat(1001), "a\u0000b"])
    expect((await reportQuestionAction({ questionId: id, text })).error).toContain("not understood");
});

test("too many actions are stopped before they do anything", async () => {
  expect(await saveSettingsAction({ quiet: true })).toEqual({ data: undefined });
  await db.update(rateLimit).set({ count: 10_000 });
  expect((await saveSettingsAction({ quiet: false })).error).toContain("Wait a minute");
});
