import { and, eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { contentDone, dailyProgress, lesson, question, tutorial, user } from "@/db/schema";
import { chooseTrack, getChosenTracks, setTopicState } from "@/services/choices";
import { finishContent, getLesson, getLessons, getTutorial, getTutorials, reopenContent } from "@/services/learning";
import { getProgress } from "@/services/progress";
import { finishItem } from "@/services/today";
import { getSettings, saveSettings } from "@/services/users";

import { createFilledDb, today } from "./db";

let db: Database;

beforeEach(async () => {
  db = await createFilledDb();
});

test("tutorials: next, read today, and extra parts only for a priority topic", async () => {
  expect((await getTutorials("ann", db)).next?.id).toBe("java-01");
  const celebration = await finishItem("ann", "tutorial", "java-01", db);
  expect(celebration).toEqual({ section: "tutorial", doneToday: 1, available: 5, wasFull: false, rewards: [] });
  expect(await getTutorials("ann", db)).toMatchObject({ doneToday: [{ id: "java-01" }], next: null });
  await setTopicState("ann", ["java-01"], "priority", db);
  expect((await getTutorials("ann", db)).next?.id).toBe("java-01-p2");
  await setTopicState("ann", ["java-01"], "off", db);
  expect((await getTutorials("ann", db)).next).toBeNull();
  expect((await getTutorials("bob", db)).next?.id).toBe("java-01");
});

test("finishing twice keeps the first day and celebrates once", async () => {
  await finishContent("ann", "code", "java-01", db);
  expect(await finishContent("ann", "code", "java-01", db)).toBeNull();
  expect(await db.select().from(contentDone)).toMatchObject([{ userId: "ann", kind: "code", doneOn: today }]);
});

test("only written content can be opened or finished", async () => {
  expect(await getLesson("code", "java-02", "live", db)).toBeNull(); // planned
  expect(await getLesson("design", "java-01", "live", db)).toBeNull(); // another kind
  expect(await getTutorial("java-99", "live", db)).toBeNull();
  await expect(finishContent("ann", "code", "java-02", db)).rejects.toThrow("does not exist");
  await db.update(lesson).set({ status: "retired" }).where(eq(lesson.id, "java-01"));
  expect(await getLesson("code", "java-01", "live", db)).toBeNull();
});

test("a finished lesson that goes back to draft is not offered as a link", async () => {
  await finishContent("ann", "code", "java-01", db);
  expect((await getLessons("ann", "code", db)).doneToday).toMatchObject([{ id: "java-01" }]);
  await db.update(lesson).set({ status: "draft" }).where(eq(lesson.id, "java-01"));
  const { doneToday, tracks } = await getLessons("ann", "code", db);
  expect(doneToday).toEqual([]);
  expect(tracks[0].lessons.find((l) => l.id === "java-01")).toMatchObject({ doneOn: today, isWritten: false });
});

test("lessons follow the chosen tracks", async () => {
  const design = await getLessons("ann", "design", db);
  expect(design.tracks.map((t) => t.title)).toEqual(["AWS", "Google Cloud"]);
  expect(design.next?.id).toBe("aws-01");
  await chooseTrack("ann", "design", "aws", false, db);
  expect((await getLessons("ann", "design", db)).next).toBeNull(); // gcp-01 is only planned
});

test("one area always stays chosen, and areas do not affect each other", async () => {
  const chosen = async (area: "quiz" | "tutorial") =>
    (await getChosenTracks("ann", area, db)).filter((t) => t.isChosen).map((t) => t.id);
  expect(await chosen("quiz")).toEqual(["java", "design"]);
  await chooseTrack("ann", "quiz", "java", false, db);
  expect(await chosen("quiz")).toEqual(["design"]);
  await expect(chooseTrack("ann", "quiz", "design", false, db)).rejects.toThrow("Keep at least one");
  await expect(chooseTrack("ann", "quiz", "cobol", true, db)).rejects.toThrow("does not exist");
  expect(await chosen("tutorial")).toEqual(["java", "design"]);
});

test("settings have defaults and change one at a time", async () => {
  expect(await getSettings("ann", db)).toEqual({ level: "senior", mode: "quiz", timezone: "Europe/Zagreb", quiet: false });
  await saveSettings("ann", { quiet: true }, db);
  await saveSettings("ann", { level: "mid" }, db);
  expect(await getSettings("ann", db)).toMatchObject({ level: "mid", quiet: true });
});

test("the last of five sections wins the badge", async () => {
  await db.insert(dailyProgress).values({ userId: "ann", day: today, reviewDone: true, mixDone: true });
  await finishContent("ann", "tutorial", "java-01", db);
  await finishContent("ann", "code", "java-01", db);
  const celebration = await finishItem("ann", "design", "aws-01", db);
  expect(celebration).toMatchObject({ section: "design", doneToday: 5, rewards: [{ kind: "badge" }] });
  expect((await getProgress("ann", db)).done.get(today)?.parts.size).toBe(5);
  expect((await getProgress("bob", db)).done.size).toBe(0);
});

test("nothing left to do makes a full day, even when a part had nothing to offer", async () => {
  await db.update(lesson).set({ status: "retired" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  await db.insert(dailyProgress).values({ userId: "ann", day: today, reviewDone: true, mixDone: true });
  expect(await finishItem("ann", "tutorial", "java-01", db)).toMatchObject({ doneToday: 3, available: 4, rewards: [] });
  expect(await finishItem("ann", "design", "aws-01", db)).toMatchObject({ doneToday: 4, available: 4, rewards: [{ kind: "badge" }] });
  expect((await getProgress("ann", db)).done.get(today)).toMatchObject({ isFull: true });
  // What is written later does not take the day away again.
  await db.update(lesson).set({ status: "live" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  expect((await getProgress("ann", db)).done.get(today)).toMatchObject({ isFull: true });
});

test("what was finished today can be undone, and the day is not full any more", async () => {
  await db.update(lesson).set({ status: "retired" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  await db.insert(dailyProgress).values({ userId: "ann", day: today, reviewDone: true, mixDone: true });
  await finishItem("ann", "tutorial", "java-01", db);
  await finishItem("ann", "design", "aws-01", db);
  await reopenContent("ann", "design", "aws-01", db);
  const day = (await getProgress("ann", db)).done.get(today)!;
  expect([...day.parts]).toEqual(["review", "mix", "tutorial"]);
  expect(day.isFull).toBe(false);
  expect((await getLessons("ann", "design", db)).next?.id).toBe("aws-01");
});

test("undoing a second tutorial leaves a full day as it is, because the part is still done", async () => {
  const [records] = await db.select().from(tutorial).where(eq(tutorial.id, "java-01"));
  await db.insert(tutorial).values({ ...records, id: "java-02", topicId: "java-02" });
  await db.update(lesson).set({ status: "retired" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  await db.insert(dailyProgress).values({ userId: "ann", day: today, reviewDone: true, mixDone: true });
  await finishItem("ann", "tutorial", "java-01", db);
  await finishItem("ann", "design", "aws-01", db);
  await finishItem("ann", "tutorial", "java-02", db);
  await reopenContent("ann", "tutorial", "java-02", db);
  expect((await getProgress("ann", db)).done.get(today)).toMatchObject({ isFull: true });
});

test("a part that turns up after a full day does not win the badge again", async () => {
  await db.update(lesson).set({ status: "retired" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  await db.insert(dailyProgress).values({ userId: "ann", day: today, reviewDone: true, mixDone: true });
  await finishItem("ann", "tutorial", "java-01", db);
  expect(await finishItem("ann", "design", "aws-01", db)).toMatchObject({ wasFull: false, rewards: [{ kind: "badge" }] });
  await db.update(lesson).set({ status: "live" }).where(and(eq(lesson.kind, "code"), eq(lesson.id, "java-01")));
  expect(await finishItem("ann", "code", "java-01", db)).toEqual({ section: "code", doneToday: 5, available: 5, wasFull: true, rewards: [] });
});

test("only the own items of today can be undone", async () => {
  await db.insert(contentDone).values({ userId: "ann", kind: "code", contentId: "java-01", doneOn: "2026-01-01" });
  await finishContent("bob", "tutorial", "java-01", db);
  await expect(reopenContent("ann", "code", "java-01", db)).rejects.toThrow("today");
  await expect(reopenContent("ann", "tutorial", "java-01", db)).rejects.toThrow("today");
  expect(await db.$count(contentDone)).toBe(2);
});

test("a guest cannot undo, or one item a day would be no limit", async () => {
  await db.update(user).set({ isAnonymous: true }).where(eq(user.id, "ann"));
  await finishContent("ann", "code", "java-01", db);
  await expect(reopenContent("ann", "code", "java-01", db)).rejects.toThrow("Guests");
  expect((await getLessons("ann", "code", db)).isUsedUp).toBe(true);
});

test("a newcomer begins with a tutorial that has questions, even if another one is earlier in the order", async () => {
  const next = async () => (await getTutorials("ann", db)).next?.id;
  const [general] = await db.select().from(question).where(eq(question.id, "java-018"));
  const [records] = await db.select().from(tutorial).where(eq(tutorial.id, "java-01"));
  await db.update(question).set({ status: "retired" }).where(eq(question.topicId, "java-01"));
  await db.insert(tutorial).values({ ...records, id: "java-02", topicId: "java-02" });
  expect(await next()).toBe("java-01"); // none has questions: the usual order
  await db.insert(question).values({ ...general, id: "new", promptHash: "new", topicId: "java-02", tutorialId: "java-02" });
  expect(await next()).toBe("java-02");
  await finishContent("ann", "tutorial", "java-02", db);
  expect(await next()).toBe("java-01");
  const topics = (await getTutorials("ann", db)).tracks[0].topics;
  expect(topics.slice(0, 2).map((t) => t.parts[0].hasQuestions)).toEqual([false, true]);
});
