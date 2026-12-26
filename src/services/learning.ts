import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";

import { maxTutorialParts } from "@/content/common";
import { getDb, type Database } from "@/db/client";
import { contentDone, dailyProgress, lesson, question, topic, tutorial } from "@/db/schema";
import { allowance } from "@/domain/allowance";
import { nextContent, type ContentPlan } from "@/domain/next-content";

import { getChosenTracks, getTopicStates } from "./choices";
import { UserError } from "./errors";
import { getDone, newPart } from "./progress";
import { asUser, getToday, isGuest } from "./users";

export type LessonKind = (typeof lesson.$inferSelect)["kind"];
export type ContentKind = (typeof contentDone.$inferSelect)["kind"];

/** Readers see live items; the admin can look at a draft before the release. */
type Shown = "live" | "draft";

/** One tutorial with its place in the reading order. The same for everyone. */
export async function getTutorial(id: string, status: Shown = "live", db: Database = getDb()) {
  const [row] = await db
    .select({ tutorial, topic })
    .from(tutorial)
    .innerJoin(topic, eq(topic.id, tutorial.topicId))
    .where(and(eq(tutorial.id, id), eq(tutorial.status, status)));
  if (!row) return null;
  const { body, title, minutes, part } = row.tutorial;
  const { id: topicId, trackId, level } = row.topic;
  return { id, title, minutes, part, body, topicId, trackId, level };
}

/** One written coding example or system design. The same for everyone. */
export async function getLesson(kind: LessonKind, id: string, status: Shown = "live", db: Database = getDb()) {
  const [row] = await db
    .select()
    .from(lesson)
    .where(and(eq(lesson.id, id), eq(lesson.kind, kind), eq(lesson.status, status), isNotNull(lesson.body)));
  if (!row) return null;
  const { title, track, category, level, minutes, body } = row;
  return { id, title, track, category, level, minutes, body: body! };
}

/** Finished items of one kind, oldest first. */
async function getHistory(db: Database, userId: string, kind: ContentKind) {
  return db
    .select({ id: contentDone.contentId, doneOn: contentDone.doneOn })
    .from(contentDone)
    .where(and(eq(contentDone.userId, userId), eq(contentDone.kind, kind)))
    .orderBy(asc(contentDone.doneOn), asc(contentDone.finishedAt), asc(contentDone.contentId));
}

/** What decides the order of the user's tutorials. */
export async function getTutorialPlan(userId: string, db: Database = getDb()) {
  const [tracks, states, history, topics, hidden] = await Promise.all([
    getChosenTracks(userId, "tutorial", db),
    getTopicStates(userId, db),
    getHistory(db, userId, "tutorial"),
    db.select().from(topic).orderBy(topic.position),
    db.select({ id: tutorial.id }).from(tutorial).where(eq(tutorial.status, "retired")),
  ]);
  const withState = (state: string) => new Set([...states].filter(([, s]) => s === state).map(([id]) => id));
  const plan: ContentPlan = {
    tracks: tracks.filter((t) => t.isChosen).map((t) => t.id),
    topics: new Map(tracks.map((t) => [t.id, topics.filter((x) => x.trackId === t.id).map((x) => x.id)])),
    off: withState("off"),
    priority: withState("priority"),
    history: history.map((h) => h.id),
    hidden: new Set(hidden.map((t) => t.id)),
    parts: maxTutorialParts,
  };
  return { plan, tracks, states, history, topics };
}

/** The same for coding examples or system designs. */
export async function getLessonPlan(userId: string, kind: LessonKind, db: Database = getDb()) {
  const [tracks, history, lessons] = await Promise.all([
    getChosenTracks(userId, kind, db),
    getHistory(db, userId, kind),
    db
      .select({
        id: lesson.id,
        track: lesson.track,
        category: lesson.category,
        title: lesson.title,
        focus: lesson.focus,
        level: lesson.level,
        minutes: lesson.minutes,
        status: lesson.status,
      })
      .from(lesson)
      .where(and(eq(lesson.kind, kind), inArray(lesson.status, ["live", "planned", "draft"])))
      .orderBy(lesson.position),
  ]);
  const plan: ContentPlan = {
    tracks: tracks.filter((t) => t.isChosen).map((t) => t.id),
    topics: new Map(tracks.map((t) => [t.id, lessons.filter((l) => l.track === t.id).map((l) => l.id)])),
    history: history.map((h) => h.id),
  };
  return { plan, tracks, history, lessons };
}

export type TopicItem = Awaited<ReturnType<typeof getTutorials>>["tracks"][number]["topics"][number];

/** Tutorials whose questions can join the daily review. */
async function getReviewable(db: Database) {
  const rows = await db
    .selectDistinct({ id: tutorial.id })
    .from(tutorial)
    // The same rule as in the quiz: its own questions, or general ones about its topic.
    .innerJoin(question, sql`${question.tutorialId} = ${tutorial.id} or (${question.tutorialId} is null and ${question.topicId} = ${tutorial.topicId})`)
    .where(and(eq(tutorial.status, "live"), eq(question.status, "live"), eq(question.type, "choice")));
  return new Set(rows.map((r) => r.id));
}

/** All topics with the user's choices, what was read today and what comes next. */
export async function getTutorials(userId: string, db: Database = getDb()) {
  const [today, isGuestUser, { plan, tracks, states, history, topics }, reviewable, tutorials] = await Promise.all([
    getToday(userId, db),
    isGuest(userId, db),
    getTutorialPlan(userId, db),
    getReviewable(db),
    db
      .select({ id: tutorial.id, topicId: tutorial.topicId, part: tutorial.part, title: tutorial.title, minutes: tutorial.minutes })
      .from(tutorial)
      .where(eq(tutorial.status, "live"))
      .orderBy(tutorial.part),
  ]);
  const doneOn = new Map(history.map((h) => [h.id, h.doneOn]));
  const written = new Map(tutorials.map((t) => [t.id, t]));
  // The first one has to lead to a review: "learn first, then be asked about it" is what a newcomer comes for.
  const isFirst = !history.some((h) => reviewable.has(h.id));
  const first = isFirst ? nextContent({ ...plan, isAvailable: (id) => written.has(id) && reviewable.has(id) }) : undefined;
  const { next, isUsedUp, isOpen } = allowance({
    isGuest: isGuestUser,
    history,
    today,
    next: first ?? nextContent({ ...plan, isAvailable: (id) => written.has(id) }),
  });
  const trackOf = new Map(topics.map((t) => [t.id, tracks.find((x) => x.id === t.trackId)?.title ?? t.trackId]));
  const card = (id: string | undefined) => {
    const t = id ? written.get(id) : undefined;
    if (!t) return null;
    return { id: t.id, title: t.title, minutes: t.minutes, trackTitle: trackOf.get(t.topicId)!, part: t.part };
  };
  return {
    doneToday: history.filter((h) => h.doneOn === today).flatMap((h) => card(h.id) ?? []),
    next: card(next),
    isUsedUp,
    tracks: tracks.map((t) => ({
      ...t,
      topics: topics.filter((x) => x.trackId === t.id).map(({ id, title, focus, level }) => ({
        id,
        title,
        focus,
        level,
        state: states.get(id) ?? null,
        parts: tutorials
          .filter((x) => x.topicId === id)
          .map((x) => ({ id: x.id, part: x.part, title: x.title, doneOn: doneOn.get(x.id) ?? null, isOpen: isOpen(x.id), hasQuestions: reviewable.has(x.id) })),
      })),
    })),
  };
}

/** The same for coding examples or system designs. */
export async function getLessons(userId: string, kind: LessonKind, db: Database = getDb()) {
  const [today, isGuestUser, { plan, tracks, history, lessons }] = await Promise.all([
    getToday(userId, db),
    isGuest(userId, db),
    getLessonPlan(userId, kind, db),
  ]);
  const doneOn = new Map(history.map((h) => [h.id, h.doneOn]));
  const live = new Set(lessons.filter((l) => l.status === "live").map((l) => l.id));
  const { next, isUsedUp, isOpen } = allowance({
    isGuest: isGuestUser,
    history,
    today,
    next: nextContent({ ...plan, isAvailable: (id) => live.has(id) }),
  });
  const items = lessons.map(({ status, ...l }) => ({
    ...l,
    trackTitle: tracks.find((t) => t.id === l.track)?.title ?? l.track,
    isWritten: status === "live",
    doneOn: doneOn.get(l.id) ?? null,
    isOpen: live.has(l.id) && isOpen(l.id),
  }));
  return {
    // Without corrected ones that wait for their release: nobody can open them.
    doneToday: history.filter((h) => h.doneOn === today).flatMap((h) => items.filter((l) => l.id === h.id && l.isWritten)),
    next: items.find((l) => l.id === next) ?? null,
    isUsedUp,
    tracks: tracks.map((t) => ({ ...t, lessons: items.filter((l) => l.track === t.id) })),
  };
}

export async function getDoneOn(userId: string, kind: ContentKind, id: string, db: Database = getDb()) {
  const [row] = await db
    .select({ doneOn: contentDone.doneOn })
    .from(contentDone)
    .where(and(eq(contentDone.userId, userId), eq(contentDone.kind, kind), eq(contentDone.contentId, id)));
  return row?.doneOn ?? null;
}

/** Marks a tutorial as read or a lesson as done, and returns the part of the day this finished. A second time changes nothing. */
export const finishContent = (userId: string, kind: ContentKind, id: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const exists = kind === "tutorial" ? await getTutorial(id, "live", tx) : await getLesson(kind, id, "live", tx);
    if (!exists) throw new UserError("This item does not exist any more.");
    const today = await getToday(userId, tx);
    if (await isGuest(userId, tx)) {
      const history = await getHistory(tx, userId, kind);
      if (history.some((h) => h.id === id)) return null;
      if (allowance({ isGuest: true, history, today, next: id }).isUsedUp) throw new UserError("Guests get one of these a day. The next one is ready tomorrow.");
    }
    const before = await getDone(tx, userId);
    await tx.insert(contentDone).values({ userId, kind, contentId: id, doneOn: today }).onConflictDoNothing();
    return newPart(before, await getDone(tx, userId), today);
  });

/** Takes back what was finished today, for example by a stray tap. Earlier days stay as they are. */
export const reopenContent = (userId: string, kind: ContentKind, id: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const today = await getToday(userId, tx);
    const removed = await tx
      .delete(contentDone)
      .where(and(eq(contentDone.userId, userId), eq(contentDone.kind, kind), eq(contentDone.contentId, id), eq(contentDone.doneOn, today)))
      .returning();
    if (!removed.length) throw new UserError("Only what you finished today can be undone.");
    // There is something to do again.
    await tx.update(dailyProgress).set({ isFull: false }).where(and(eq(dailyProgress.userId, userId), eq(dailyProgress.day, today)));
  });
