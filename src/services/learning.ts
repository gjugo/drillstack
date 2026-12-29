import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";

import { maxTutorialParts } from "@/content/common";
import { getDb, type Database } from "@/db/client";
import { contentDone, dailyProgress, lesson, question, topic, tutorial } from "@/db/schema";
import { allowance } from "@/domain/allowance";
import { nextContent, nextTutorial, type ContentPlan } from "@/domain/next-content";
import { covers } from "@/domain/questions";

import { getChosenTracks, getTopicStates } from "./choices";
import { UserError } from "./errors";
import { getTexts, hashOf } from "./explanations";
import { refuseGuest } from "./guests";
import { getDone, newPart } from "./progress";
import { asUser, getToday, isGuest } from "./users";

export type LessonKind = (typeof lesson.$inferSelect)["kind"];
export type ContentKind = (typeof contentDone.$inferSelect)["kind"];

/** Readers see live items; the admin can look at a draft before the release. */
type Shown = "live" | "draft";

const isTutorial = (id: string, status: Shown) => and(eq(tutorial.id, id), eq(tutorial.status, status));
const isLesson = (kind: LessonKind, id: string, status: Shown) =>
  and(eq(lesson.id, id), eq(lesson.kind, kind), eq(lesson.status, status), isNotNull(lesson.body));

/** One tutorial with its place in the reading order. The same for everyone. */
export async function getTutorial(id: string, status: Shown = "live", db: Database = getDb()) {
  const [row] = await db.select({ tutorial, topic }).from(tutorial).innerJoin(topic, eq(topic.id, tutorial.topicId)).where(isTutorial(id, status));
  if (!row) return null;
  const { body, title, minutes, part } = row.tutorial;
  const { id: topicId, trackId, level } = row.topic;
  const { walkthrough } = (await getTexts(db, "tutorial", [{ id, hash: hashOf.tutorial({ title, body }) }])).get(id)!;
  return { id, title, minutes, part, body, topicId, trackId, level, walkthrough };
}

/** One written coding example or system design. The same for everyone. */
export async function getLesson(kind: LessonKind, id: string, status: Shown = "live", db: Database = getDb()) {
  const [row] = await db
    .select()
    .from(lesson)
    .where(isLesson(kind, id, status));
  if (!row) return null;
  const { title, track, category, level, minutes, body } = row;
  const { steps: stepTexts } = (await getTexts(db, kind, [{ id, hash: hashOf.lesson({ body }) }])).get(id)!;
  return { id, title, track, category, level, minutes, body: body!, stepTexts };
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

/** All topics with the user's choices, what was read today and what comes next. */
export async function getTutorials(userId: string, db: Database = getDb()) {
  const [today, isGuestUser, { plan, tracks, states, history, topics }, asked, tutorials] = await Promise.all([
    getToday(userId, db),
    isGuest(userId, db),
    getTutorialPlan(userId, db),
    // A review needs multiple choice.
    db
      .selectDistinct({ tutorialId: question.tutorialId, topicId: question.topicId })
      .from(question)
      .where(and(eq(question.status, "live"), eq(question.type, "choice"))),
    db
      .select({ id: tutorial.id, topicId: tutorial.topicId, part: tutorial.part, title: tutorial.title, minutes: tutorial.minutes })
      .from(tutorial)
      .where(eq(tutorial.status, "live"))
      .orderBy(tutorial.part),
  ]);
  const doneOn = new Map(history.map((h) => [h.id, h.doneOn]));
  const written = new Map(tutorials.map((t) => [t.id, t]));
  const reviewable = new Set(tutorials.filter((t) => asked.some((q) => covers(t, q))).map((t) => t.id));
  const { next, isUsedUp, isOpen } = allowance({
    isGuest: isGuestUser,
    history,
    today,
    next: nextTutorial({ ...plan, isWritten: (id) => written.has(id), isReviewable: (id) => reviewable.has(id) }),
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

/** Whether a reader may open an item. Guests open only what their allowance gives them, everyone else all of them. */
export async function isOpenTo(user: { id: string; isAnonymous?: boolean | null }, kind: ContentKind, id: string, db: Database = getDb()) {
  if (!user.isAnonymous) return true;
  const items =
    kind === "tutorial"
      ? (await getTutorials(user.id, db)).tracks.flatMap((t) => t.topics).flatMap((t) => t.parts)
      : (await getLessons(user.id, kind, db)).tracks.flatMap((t) => t.lessons);
  return items.some((item) => item.id === id && item.isOpen);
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
    const [found] =
      kind === "tutorial"
        ? await tx.select({ id: tutorial.id }).from(tutorial).where(isTutorial(id, "live"))
        : await tx.select({ id: lesson.id }).from(lesson).where(isLesson(kind, id, "live"));
    if (!found) throw new UserError("This item does not exist any more.");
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

/** Takes back what was finished today, for example by a stray tap. Earlier days stay as they are. Guests would get round their one item a day with it. */
export const reopenContent = (userId: string, kind: ContentKind, id: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    await refuseGuest(userId, "Guests cannot undo this. With an account you can.", tx);
    const today = await getToday(userId, tx);
    const removed = await tx
      .delete(contentDone)
      .where(and(eq(contentDone.userId, userId), eq(contentDone.kind, kind), eq(contentDone.contentId, id), eq(contentDone.doneOn, today)))
      .returning();
    if (!removed.length) throw new UserError("Only what you finished today can be undone.");
    // Another item of this kind keeps the part done. Otherwise there is something to do again.
    if (await tx.$count(contentDone, and(eq(contentDone.userId, userId), eq(contentDone.kind, kind), eq(contentDone.doneOn, today)))) return;
    await tx.update(dailyProgress).set({ isFull: false }).where(and(eq(dailyProgress.userId, userId), eq(dailyProgress.day, today)));
  });
