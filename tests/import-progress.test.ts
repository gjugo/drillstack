import { readFileSync } from "node:fs";

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import {
  answer,
  contentDone,
  dailyProgress,
  reviewCard,
  topicChoice,
  trackChoice,
  userSettings,
} from "@/db/schema";
import { streak } from "@/domain/streak";
import { profileSchema, trackOrder } from "@/services/import/artifact";
import { importContent } from "@/services/import/content";
import { importProgress, type ProgressExport } from "@/services/import/progress";
import { getTotals } from "@/services/progress";
import { ensureAdmin } from "@/services/users";

import { readContent, readProgress } from "../scripts/read-export";
import { createTestDb, dump } from "./db";
import { exampleExport } from "./fixtures/export";

let db: Database;
let userId: string;
beforeEach(async () => {
  db = await createTestDb();
  await importContent(db, exampleExport());
  userId = (await ensureAdmin(db, "Admin@Example.com")).id;
});

const example = (): ProgressExport => ({
  cards: [
    {
      name: "java",
      data: {
        "java-018": { b: 3, due: "2026-12-28", last: "2026-12-21", r: 2, w: 1 },
        "java-020": { b: 4, due: null, last: "2026-12-20", r: 1, w: 0 },
        "java-gone": { b: 1, due: "2026-12-22", last: "2026-12-21", r: 0, w: 1 },
      },
    },
  ],
  profile: {
    xp: 150,
    level: "mid",
    mode: "flash",
    days: {
      "2026-12-20": { n: 11, ok: 6, pts: 90, done: true },
      "2026-12-21": { n: 4, ok: 4, pts: 60, done: false },
    },
    mixDays: { "2026-12-21": 1 },
    tracks: ["react", "java"],
    tut: {
      read: { "java-01": "2026-12-20", "java-99": "2026-12-20" },
      tracks: ["java"],
      off: { "java-02": 1 },
      prio: { "java-03": 1 },
    },
    code: { done: { "java-01": "2026-12-21" }, off: { react: 1 } },
    arch: { done: { "gcp-01": "2026-12-21" }, off: {} },
  },
});

describe("an example profile", () => {
  test("fills every table", async () => {
    const { report } = await importProgress(db, userId, example());
    expect(report.rejected.map(({ id, detail }) => [id, detail])).toEqual([
      ["java-gone", "the question does not exist"],
      ["tutorial/java-99", "tutorial java-99 does not exist"],
    ]);
    expect(await db.select().from(reviewCard).orderBy(reviewCard.questionId)).toEqual([
      { userId, questionId: "java-018", box: 3, dueOn: "2026-12-28", rightCount: 2, wrongCount: 1, lastOn: "2026-12-21" },
      { userId, questionId: "java-020", box: 4, dueOn: null, rightCount: 1, wrongCount: 0, lastOn: "2026-12-20" },
    ]);
    expect(await db.select().from(dailyProgress).orderBy(dailyProgress.day)).toEqual([
      { userId, day: "2026-12-20", answered: 11, correct: 6, points: 90, reviewDone: true, mixDone: false, isFull: false },
      { userId, day: "2026-12-21", answered: 4, correct: 4, points: 60, reviewDone: false, mixDone: true, isFull: false },
    ]);
    expect(await db.select().from(contentDone).orderBy(contentDone.kind)).toMatchObject([
      { userId, kind: "code", contentId: "java-01", doneOn: "2026-12-21" },
      { userId, kind: "design", contentId: "gcp-01", doneOn: "2026-12-21" },
      { userId, kind: "tutorial", contentId: "java-01", doneOn: "2026-12-20" },
    ]);
    expect((await db.select().from(userSettings))[0]).toMatchObject({ level: "mid", mode: "flash" });
    expect(await db.select().from(topicChoice).orderBy(topicChoice.topicId)).toEqual([
      { userId, topicId: "java-02", state: "off" },
      { userId, topicId: "java-03", state: "priority" },
    ]);
    const choices = await db.select().from(trackChoice).orderBy(trackChoice.position);
    const chosen = (area: string) => choices.filter((c) => c.area === area).map((c) => c.track);
    expect(chosen("quiz")).toEqual(["react", "java"]);
    expect(chosen("tutorial")).toEqual(["java"]);
    expect(chosen("code")).not.toContain("react");
    expect(chosen("design")).toEqual(["aws", "gcp"]);
  });

  test("never creates ranked answers", async () => {
    await importProgress(db, userId, example());
    expect(await db.select().from(answer)).toEqual([]);
  });

  test("a second import changes nothing", async () => {
    await importProgress(db, userId, example());
    const before = await dump(db);
    const { report } = await importProgress(db, userId, example());
    expect(report.items.filter((i) => i.result === "created" || i.result === "updated")).toEqual([]);
    expect(await dump(db)).toEqual(before);
  });

  test("a newer export updates progress but not settings changed in the app", async () => {
    await importProgress(db, userId, example());
    await db.update(userSettings).set({ level: "junior" }).where(eq(userSettings.userId, userId));
    const newer = example();
    (newer.profile as { days: Record<string, object> }).days["2026-12-21"] = { n: 11, ok: 9, pts: 120, done: true };
    await importProgress(db, userId, newer);
    expect((await getTotals(db, userId, "2026-12-21")).points).toBe(210);
    expect((await db.select().from(userSettings))[0].level).toBe("junior");
  });

  test("an empty track list means what it meant in the old app", async () => {
    const tracksOf = async (area: "quiz" | "tutorial") =>
      (await db.select().from(trackChoice).where(eq(trackChoice.area, area)).orderBy(trackChoice.position)).map(
        (c) => c.track,
      );
    const profile = { xp: 0, days: {} };

    await importProgress(db, userId, { cards: [], profile: { ...profile, tracks: ["react", "java"] } });
    expect(await tracksOf("tutorial")).toEqual(["react", "java"]);

    await db.delete(trackChoice);
    await importProgress(db, userId, { cards: [], profile });
    expect(await tracksOf("quiz")).toEqual(trackOrder);
    expect(await tracksOf("tutorial")).toEqual(trackOrder);
  });

  test("a topic switched on again in the app stays on", async () => {
    await importProgress(db, userId, example());
    await db.delete(topicChoice).where(eq(topicChoice.topicId, "java-02"));
    const { report } = await importProgress(db, userId, example());
    expect((await db.select().from(topicChoice)).map((c) => c.topicId)).toEqual(["java-03"]);
    expect(report.counts()["topic choice"]).toMatchObject({ created: 0, unchanged: 2 });
  });
});

// Personal files are not in the repository, so this runs on the owner's computer only.
const real = readProgress("seed");
test.skipIf(!real)("the real progress gives the points and streak of the artifact", async () => {
  const manifest = JSON.parse(readFileSync("seed/manifest.json", "utf8"));
  await importContent(db, readContent("seed"));
  const { report, exportedPoints } = await importProgress(db, userId, real!);
  expect(report.rejected).toEqual([]);
  // The old app would show these values on the day of the export.
  const today = "2026-12-23";
  const finished = Object.entries(profileSchema.parse(real!.profile).days)
    .filter(([, { done }]) => done)
    .map(([day]) => day);
  expect(finished).not.toEqual([]);
  const totals = await getTotals(db, userId, today);
  expect(totals).toMatchObject({
    points: manifest.points,
    days: manifest.days_practised,
    streak: streak(finished, today),
  });
  expect(exportedPoints).toBe(manifest.points);
  expect(await db.select().from(reviewCard)).toHaveLength(manifest.review_cards);

  const before = await dump(db);
  await importProgress(db, userId, real!);
  expect(await dump(db)).toEqual(before);
});
