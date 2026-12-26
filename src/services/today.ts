import { sections, type SectionId } from "@/config/sections";
import { getDb, type Database } from "@/db/client";
import { dailyProgress } from "@/db/schema";
import { countParts, nextPart, type PartState } from "@/domain/next-part";
import { isFullWithout, newRewards, sectionsDone } from "@/domain/rewards";

import { finishContent, getLessons, getTutorials, type ContentKind } from "./learning";
import { getProgress, type Celebration, type FinishedPart } from "./progress";
import { getQuiz, getQuizShares, hasSet, submitAnswer, type GivenAnswer, type QuizKind } from "./quiz";
import { asUser } from "./users";

type Part = PartState & {
  /** The tutorial or lesson that waits. */
  item: { id: string; title: string } | null;
  /** A guest had today's. */
  isUsedUp: boolean;
};

async function getState(userId: string, db: Database) {
  const [progress, shares] = await Promise.all([getProgress(userId, db), getQuizShares(userId, db)]);
  const finished = progress.done.get(progress.today)?.parts;

  async function load(id: SectionId): Promise<Part> {
    if (finished?.has(id)) return { share: 1, isReady: true, item: null, isUsedUp: false };
    if (id === "review" || id === "mix") {
      const share = shares[id];
      // Picking questions takes several queries, so only for a set without an answer.
      const isReady = share > 0 || (await hasSet(userId, id === "review" ? "daily" : "mix", db));
      return { share, isReady, item: null, isUsedUp: false };
    }
    const { next: item, isUsedUp } = await (id === "tutorial" ? getTutorials(userId, db) : getLessons(userId, id, db));
    return { share: 0, isReady: Boolean(item), item, isUsedUp };
  }
  return { progress, shares, finished, load };
}

/** What the user has done today and what is next. */
export async function getTodaysParts(userId: string, db: Database = getDb()) {
  const { progress, load } = await getState(userId, db);
  const parts = Object.fromEntries(await Promise.all(sections.map(async ({ id }) => [id, await load(id)] as const))) as Record<SectionId, Part>;
  return { progress, parts, available: countParts(parts), next: nextPart(parts) };
}

/** Only what is next, without a look at the parts after it. The same order as `nextPart`. */
export async function getNextPart(userId: string, db: Database = getDb()) {
  const { shares, finished, load } = await getState(userId, db);
  const open = sections.filter(({ id }) => !finished?.has(id));
  const isBegun = (id: SectionId) => (id === "review" || id === "mix") && shares[id] > 0 && shares[id] < 1;
  for (const section of [...open.filter((s) => isBegun(s.id)), ...open.filter((s) => !isBegun(s.id))]) {
    const { share, isReady, item } = await load(section.id);
    if (isReady && share < 1) return { ...section, item };
  }
  return null;
}

/**
 * What a finished part means for the day. If nothing else is left to do, the day
 * is full, even when a part had nothing to offer. That is noted at this moment:
 * nobody can tell later what there was to do.
 */
async function celebrate(userId: string, { section, day }: FinishedPart, db: Database): Promise<Celebration> {
  const { progress, available: open } = await getTodaysParts(userId, db);
  // A set of yesterday may be finished after midnight. What yesterday had to offer is not known any more.
  const available = day === progress.today ? open : sections.length;
  const doneToday = sectionsDone(progress.done, day);
  // Something new may turn up after a full day. It does not win the same rewards again.
  const wasFull = Boolean(progress.done.get(day)?.isFull);
  if (wasFull) return { section, doneToday, available, wasFull, rewards: [] };
  const isFull = isFullWithout(doneToday, available);
  if (isFull)
    await asUser(db, userId, (tx) =>
      tx
        .insert(dailyProgress)
        .values({ userId, day, isFull: true })
        .onConflictDoUpdate({ target: [dailyProgress.userId, dailyProgress.day], set: { isFull: true } }),
    );
  const done = isFull ? new Map(progress.done).set(day, { ...progress.done.get(day)!, isFull }) : progress.done;
  return { section, doneToday, available, wasFull, rewards: newRewards(done, day) };
}

/** Marks a tutorial as read or a lesson as done. */
export async function finishItem(userId: string, kind: ContentKind, id: string, db: Database = getDb()) {
  const finished = await finishContent(userId, kind, id, db);
  return finished && celebrate(userId, finished, db);
}

/** Scores an answer, and says what it means for the day if it was the last one of its set. */
export async function answerQuestion(userId: string, answer: { sessionId: string; questionId: string; given: GivenAnswer }, db: Database = getDb()) {
  const { finished, ...result } = await submitAnswer(userId, answer, db);
  return { ...result, celebration: finished && (await celebrate(userId, finished, db)) };
}

/** Where the user stands in a set. If looking at it has closed it, that counts for the day too. */
export async function openQuiz(userId: string, kind: QuizKind, db: Database = getDb()) {
  const quiz = await getQuiz(userId, kind, db);
  if (quiz.status === "finished" && quiz.justFinished) await celebrate(userId, quiz.justFinished, db);
  return quiz;
}

export type AnswerResult = Awaited<ReturnType<typeof answerQuestion>>;
