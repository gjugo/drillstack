import { and, eq } from "drizzle-orm";
import { z } from "zod";

import type { Database } from "@/db/client";
import {
  contentDone,
  dailyProgress,
  lesson,
  question,
  reviewCard,
  topic,
  topicChoice,
  trackChoice,
  tutorial,
  userSettings,
} from "@/db/schema";

import { cardSchema, profileSchema, trackOrder } from "./artifact";
import type { Document } from "./content";
import { idsOf } from "./ids";
import { compare, ImportReport } from "./report";

export type ProgressExport = { cards: Document[]; profile: unknown };

/**
 * Loads the personal progress of one user. For cards, days and finished
 * content the export wins. Settings and choices are only filled in when the
 * user has none yet. Old answers were not stored one by one, so nothing here
 * creates an `answer`, and nothing counts for the leaderboard.
 */
export async function importProgress(db: Database, userId: string, files: ProgressExport) {
  const report = new ImportReport();
  const profile = report.attempt("profile", "profile", () => profileSchema.parse(files.profile));
  if (!profile) return { report, exportedPoints: undefined };

  await db.transaction(async (tx) => {
    // review cards
    const questions = await idsOf(tx, question);
    const cards = new Map(
      (await tx.select().from(reviewCard).where(eq(reviewCard.userId, userId))).map((c) => [c.questionId, c]),
    );
    for (const { name, data } of files.cards) {
      const file = report.attempt("card", name, () => z.record(z.string(), z.unknown()).parse(data));
      for (const [questionId, raw] of Object.entries(file ?? {})) {
        const card = report.attempt("card", questionId, () => {
          if (!questions.has(questionId)) throw new Error("the question does not exist");
          return cardSchema.parse(raw);
        });
        if (!card) continue;
        const row = {
          userId,
          questionId,
          box: card.b,
          dueOn: card.due,
          rightCount: card.r,
          wrongCount: card.w,
          lastOn: card.last,
        };
        const stored = cards.get(questionId);
        const change = compare(stored, row);
        if (change !== "unchanged")
          await tx
            .insert(reviewCard)
            .values(row)
            .onConflictDoUpdate({ target: [reviewCard.userId, reviewCard.questionId], set: row });
        report.add("card", questionId, change);
      }
    }

    // days
    const days = new Map(
      (await tx.select().from(dailyProgress).where(eq(dailyProgress.userId, userId))).map((d) => [d.day, d]),
    );
    for (const day of new Set([...Object.keys(profile.days), ...Object.keys(profile.mixDays)])) {
      const { n, ok, pts, done } = profile.days[day] ?? { n: 0, ok: 0, pts: 0, done: false };
      const row = {
        userId,
        day,
        answered: n,
        correct: ok,
        points: pts,
        reviewDone: done,
        mixDone: Boolean(profile.mixDays[day]),
      };
      const change = compare(days.get(day), row);
      if (change !== "unchanged")
        await tx
          .insert(dailyProgress)
          .values(row)
          .onConflictDoUpdate({ target: [dailyProgress.userId, dailyProgress.day], set: row });
      report.add("day", day, change);
    }

    // finished content
    const lessons = await tx.select({ id: lesson.id, kind: lesson.kind, track: lesson.track }).from(lesson);
    const content = {
      tutorial: await idsOf(tx, tutorial),
      code: new Set(lessons.filter((l) => l.kind === "code").map((l) => l.id)),
      design: new Set(lessons.filter((l) => l.kind === "design").map((l) => l.id)),
    };
    const finished = new Map(
      (await tx.select().from(contentDone).where(eq(contentDone.userId, userId))).map((d) => [
        `${d.kind}/${d.contentId}`,
        d,
      ]),
    );
    const done = [
      { kind: "tutorial" as const, items: profile.tut.read },
      { kind: "code" as const, items: profile.code.done },
      { kind: "design" as const, items: profile.arch.done },
    ];
    for (const { kind, items } of done)
      for (const [contentId, doneOn] of Object.entries(items)) {
        const id = `${kind}/${contentId}`;
        if (!content[kind].has(contentId)) {
          report.add("done", id, "rejected", `${kind} ${contentId} does not exist`);
          continue;
        }
        const row = { userId, kind, contentId, doneOn };
        const change = compare(finished.get(id), row);
        if (change !== "unchanged")
          await tx
            .insert(contentDone)
            .values(row)
            .onConflictDoUpdate({
              target: [contentDone.userId, contentDone.kind, contentDone.contentId],
              set: row,
            });
        report.add("done", id, change);
      }

    // settings
    const settings = await tx
      .insert(userSettings)
      .values({ userId, level: profile.level, mode: profile.mode })
      .onConflictDoNothing()
      .returning();
    report.add("settings", "level and mode", settings.length ? "created" : "unchanged");

    // chosen tracks
    const lessonTracks = (kind: "code" | "design", off: Record<string, unknown>) =>
      [...new Set(lessons.filter((l) => l.kind === kind).map((l) => l.track))]
        .sort()
        .filter((track) => !off[track]);
    // As in the old app: no quiz tracks means all, no tutorial tracks means the same as the quiz.
    const quizTracks = profile.tracks.length ? profile.tracks : trackOrder;
    const tutorialTracks = profile.tut.tracks.length ? profile.tut.tracks : quizTracks;
    const areas = [
      { area: "quiz" as const, tracks: quizTracks },
      { area: "tutorial" as const, tracks: tutorialTracks },
      { area: "code" as const, tracks: lessonTracks("code", profile.code.off) },
      { area: "design" as const, tracks: lessonTracks("design", profile.arch.off) },
    ];
    for (const { area, tracks } of areas) {
      const chosen = await tx
        .select()
        .from(trackChoice)
        .where(and(eq(trackChoice.userId, userId), eq(trackChoice.area, area)));
      if (!chosen.length && tracks.length)
        await tx.insert(trackChoice).values(tracks.map((track, position) => ({ userId, area, track, position })));
      report.add("tracks", area, chosen.length || !tracks.length ? "unchanged" : "created");
    }

    // topics switched off or marked as priority
    const topics = await idsOf(tx, topic);
    const hasChoices = (await tx.$count(topicChoice, eq(topicChoice.userId, userId))) > 0;
    const states = [
      ...Object.keys(profile.tut.off).map((topicId) => ({ topicId, state: "off" as const })),
      ...Object.keys(profile.tut.prio).map((topicId) => ({ topicId, state: "priority" as const })),
    ];
    for (const { topicId, state } of states) {
      if (!topics.has(topicId)) {
        report.add("topic choice", topicId, "rejected", "the topic does not exist");
        continue;
      }
      const inserted = hasChoices
        ? []
        : await tx
            .insert(topicChoice)
            .values({ userId, topicId, state })
            .onConflictDoNothing()
            .returning();
      report.add("topic choice", topicId, inserted.length ? "created" : "unchanged");
    }
  });

  return { report, exportedPoints: profile.xp };
}
