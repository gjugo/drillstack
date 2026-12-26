import { eq, sql } from "drizzle-orm";

import type { SectionId } from "@/config/sections";
import { getDb, type Database } from "@/db/client";
import { contentDone, dailyProgress, question, reviewCard, track } from "@/db/schema";
import type { Day } from "@/domain/day";
import type { DoneMap, NewReward } from "@/domain/rewards";
import { streak } from "@/domain/streak";

import { getToday } from "./users";

const getDays = (db: Database, userId: string) =>
  db.select().from(dailyProgress).where(eq(dailyProgress.userId, userId)).orderBy(dailyProgress.day);

type DayRow = Awaited<ReturnType<typeof getDays>>[number];

const totals = (days: DayRow[], today: Day) => ({
  points: days.reduce((total, d) => total + d.points, 0),
  streak: streak(days.filter((d) => d.reviewDone).map((d) => d.day), today),
});

/** Total points and streak of one user. */
export async function getTotals(db: Database, userId: string, today: Day) {
  const days = await getDays(db, userId);
  return { days: days.length, pointsToday: days.find((d) => d.day === today)?.points ?? 0, ...totals(days, today) };
}

function doneMap(days: DayRow[], finished: { kind: SectionId; doneOn: Day }[]): DoneMap {
  const done = new Map<Day, { parts: Set<SectionId>; isFull: boolean }>();
  function add(day: Day, section: SectionId) {
    const entry = done.get(day) ?? { parts: new Set(), isFull: false };
    entry.parts.add(section);
    done.set(day, entry);
  }
  for (const { day, reviewDone, mixDone, isFull } of days) {
    done.set(day, { parts: new Set(), isFull });
    if (reviewDone) add(day, "review");
    if (mixDone) add(day, "mix");
  }
  for (const { kind, doneOn } of finished) add(doneOn, kind);
  return done;
}

const getFinished = (db: Database, userId: string) =>
  db
    .select({ kind: contentDone.kind, doneOn: contentDone.doneOn })
    .from(contentDone)
    .where(eq(contentDone.userId, userId));

/** The finished sections of every day, and which days were full. */
export async function getDone(db: Database, userId: string) {
  const [days, finished] = [await getDays(db, userId), await getFinished(db, userId)];
  return doneMap(days, finished);
}

/** Everything the progress screens show. */
export async function getProgress(userId: string, db: Database = getDb()) {
  const [today, days, finished] = await Promise.all([
    getToday(userId, db),
    getDays(db, userId),
    getFinished(db, userId),
  ]);
  return { today, days, done: doneMap(days, finished), ...totals(days, today) };
}

/** Right and wrong answers per track, for tracks that were practised. */
export const getAccuracy = (userId: string, db: Database = getDb()) =>
  db
    .select({
      id: track.id,
      title: track.title,
      right: sql<number>`sum(${reviewCard.rightCount})::int`,
      answered: sql<number>`sum(${reviewCard.rightCount} + ${reviewCard.wrongCount})::int`,
    })
    .from(reviewCard)
    .innerJoin(question, eq(question.id, reviewCard.questionId))
    .innerJoin(track, eq(track.id, question.trackId))
    .where(eq(reviewCard.userId, userId))
    .groupBy(track.id)
    .orderBy(track.position);

/** A section that has just been finished, and what that wins. */
export type Celebration = { section: SectionId; doneToday: number; /** Parts that had something to do. */ available: number; /** Before this section already, so its badge was won then. */ wasFull: boolean; rewards: NewReward[] };

export type FinishedPart = { section: SectionId; day: Day };

/** The section that was finished between two looks at the same day. */
export function newPart(before: DoneMap, after: DoneMap, day: Day): FinishedPart | null {
  const section = [...(after.get(day)?.parts ?? [])].find((s) => !before.get(day)?.parts.has(s));
  return section ? { section, day } : null;
}
