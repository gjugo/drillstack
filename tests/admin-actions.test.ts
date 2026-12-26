import { eq } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { question, rateLimit, user } from "@/db/schema";
import { isInvited } from "@/services/invitations";
import { startQuiz } from "@/services/quiz";
import { getOpenReports, reportQuestion } from "@/services/reports";
import { getSettings } from "@/services/users";

import { hideAction, inviteAction, releaseAction, removeInvitationAction, resolveReportsAction, testErrorAction } from "@/app/(app)/admin/actions";
import { deleteAccountAction, reportQuestionAction, saveSettingsAction, startAccountAction } from "@/app/(app)/actions";

import { createFilledDb } from "./db";

const state = vi.hoisted(() => ({ db: undefined as unknown, userId: "ann" }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => state.db }));
vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: state.userId, email: `${state.userId}@example.com`, role: state.userId === "bob" ? "admin" : "user" }) }));

let db: Database;
const id = "bulk-java-1";
const statusOf = async () => (await db.select().from(question).where(eq(question.id, id)))[0].status;

beforeEach(async () => {
  state.db = db = await createFilledDb();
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

test("only an admin can invite somebody and take it back", async () => {
  const email = "eve@example.com";
  for (const action of [inviteAction, removeInvitationAction]) expect(await action({ email })).toEqual({ error: "Only an admin can do this." });
  expect(await isInvited(email, db)).toBe(false);
  state.userId = "bob";
  expect(await inviteAction({ email })).toEqual({ data: undefined });
  expect(await isInvited(email, db)).toBe(true);
  expect(await inviteAction({ email: "eve" })).toEqual({ error: "This is not a complete e-mail address." });
  expect(await removeInvitationAction({ email })).toEqual({ data: undefined });
  expect(await isInvited(email, db)).toBe(false);
});

test("only an admin can cause the test error, and it is not swallowed", async () => {
  expect(await testErrorAction()).toEqual({ error: "Only an admin can do this." });
  state.userId = "bob";
  await expect(testErrorAction()).rejects.toMatchObject({ name: "TestError" });
});

test("an account is deleted only with its own address", async () => {
  expect(await deleteAccountAction({ typed: "bob@example.com" })).toEqual({ error: "This does not belong to your account." });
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

test("a time zone that only the browser knows does not stop the first steps", async () => {
  const start = (timezone: string) => startAccountAction({ level: "mid", tracks: ["java"], timezone });
  expect(await start("Etc/Unknown")).toEqual({ data: "java-01" });
  expect(await getSettings("ann", db)).toMatchObject({ level: "mid", timezone: "Europe/Zagreb" });
  expect(await start("America/New_York")).toEqual({ data: "java-01" });
  expect(await getSettings("ann", db)).toMatchObject({ timezone: "America/New_York" });
});

test("any number of drafts can be released at once", async () => {
  state.userId = "bob";
  const ids = [...Array.from({ length: 600 }, (_, i) => `gone-${i}`), id];
  expect(await releaseAction({ type: "question", ids })).toEqual({ data: undefined });
  expect(await statusOf()).toBe("live");
});
