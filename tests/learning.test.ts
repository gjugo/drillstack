import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { contentDone, dailyProgress, lesson, user } from "@/db/schema";
import { localDay } from "@/domain/day";
import { chooseTrack, getChosenTracks, setTopicState } from "@/services/choices";
import { importContent } from "@/services/import/content";
import { finishContent, getLesson, getLessons, getTutorial, getTutorials } from "@/services/learning";
import { getProgress } from "@/services/progress";
import { getSettings, saveSettings } from "@/services/users";

import { createTestDb } from "./db";
import { fullExport } from "./fixtures/export";

let db: Database;
const today = localDay("Europe/Zagreb");

beforeEach(async () => {
  db = await createTestDb();
  await importContent(db, fullExport());
  await db.insert(user).values(["ann", "bob"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
});

test("tutorials: next, read today, and extra parts only for a priority topic", async () => {
  expect((await getTutorials("ann", db)).next?.id).toBe("java-01");
  const celebration = await finishContent("ann", "tutorial", "java-01", db);
  expect(celebration).toEqual({ section: "tutorial", doneToday: 1, rewards: [] });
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
  expect(await getLesson("code", "java-02", db)).toBeNull(); // planned
  expect(await getLesson("design", "java-01", db)).toBeNull(); // another kind
  expect(await getTutorial("java-99", db)).toBeNull();
  await expect(finishContent("ann", "code", "java-02", db)).rejects.toThrow("does not exist");
  await db.update(lesson).set({ status: "retired" }).where(eq(lesson.id, "java-01"));
  expect(await getLesson("code", "java-01", db)).toBeNull();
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
  const celebration = await finishContent("ann", "design", "aws-01", db);
  expect(celebration).toMatchObject({ section: "design", doneToday: 5, rewards: [{ kind: "badge" }] });
  expect((await getProgress("ann", db)).done.get(today)?.size).toBe(5);
  expect((await getProgress("bob", db)).done.size).toBe(0);
});
