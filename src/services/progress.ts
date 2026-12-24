import { eq } from "drizzle-orm";

import type { SectionId } from "@/config/sections";
import { getDb, type Database } from "@/db/client";
import { contentDone, dailyProgress, question, reviewCard, track } from "@/db/schema";
import type { Day } from "@/domain/day";
import { newRewards, sectionsDone, type DoneMap, type NewReward } from "@/domain/rewards";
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
  return { days: days.length, ...totals(days, today) };
}

function doneMap(days: DayRow[], finished: { kind: SectionId; doneOn: Day }[]): DoneMap {
  const done = new Map<Day, Set<SectionId>>();
  const add = (day: Day, section: SectionId) => done.set(day, (done.get(day) ?? new Set()).add(section));
  for (const { day, reviewDone, mixDone } of days) {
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

/** The finished sections of every day. */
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
export async function getAccuracy(userId: string, db: Database = getDb()) {
  const cards = await db
    .select({ id: track.id, title: track.title, right: reviewCard.rightCount, wrong: reviewCard.wrongCount })
    .from(reviewCard)
    .innerJoin(question, eq(question.id, reviewCard.questionId))
    .innerJoin(track, eq(track.id, question.trackId))
    .where(eq(reviewCard.userId, userId))
    .orderBy(track.position);
  const tracks = new Map<string, { id: string; title: string; right: number; answered: number }>();
  for (const { id, title, right, wrong } of cards) {
    const sum = tracks.get(id) ?? { id, title, right: 0, answered: 0 };
    tracks.set(id, { ...sum, right: sum.right + right, answered: sum.answered + right + wrong });
  }
  return [...tracks.values()];
}

/** A section that has just been finished, and what that wins. */
export type Celebration = { section: SectionId; doneToday: number; rewards: NewReward[] };

export function celebrate(before: DoneMap, after: DoneMap, day: Day): Celebration | null {
  const section = [...(after.get(day) ?? [])].find((s) => !before.get(day)?.has(s));
  if (!section) return null;
  return { section, doneToday: sectionsDone(after, day), rewards: newRewards(after, day) };
}
