import { and, asc, eq, isNotNull } from "drizzle-orm";

import { maxTutorialParts } from "@/content/common";
import { getDb, type Database } from "@/db/client";
import { contentDone, lesson, topic, tutorial } from "@/db/schema";
import { nextContent } from "@/domain/next-content";

import { getChosenTracks, getTopicStates } from "./choices";
import { UserError } from "./errors";
import { celebrate, getDone } from "./progress";
import { asUser, getToday } from "./users";

export type LessonKind = (typeof lesson.$inferSelect)["kind"];
export type ContentKind = (typeof contentDone.$inferSelect)["kind"];

/** One tutorial with its place in the reading order. The same for everyone. */
export async function getTutorial(id: string, db: Database = getDb()) {
  const [row] = await db
    .select({ tutorial, topic })
    .from(tutorial)
    .innerJoin(topic, eq(topic.id, tutorial.topicId))
    .where(and(eq(tutorial.id, id), eq(tutorial.status, "live")));
  if (!row) return null;
  const { body, title, minutes, part } = row.tutorial;
  const { id: topicId, trackId, level } = row.topic;
  return { id, title, minutes, part, body, topicId, trackId, level };
}

/** One written coding example or system design. The same for everyone. */
export async function getLesson(kind: LessonKind, id: string, db: Database = getDb()) {
  const [row] = await db
    .select()
    .from(lesson)
    .where(and(eq(lesson.id, id), eq(lesson.kind, kind), eq(lesson.status, "live"), isNotNull(lesson.body)));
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

export type TopicItem = Awaited<ReturnType<typeof getTutorials>>["tracks"][number]["topics"][number];

/** All topics with the user's choices, what was read today and what comes next. */
export async function getTutorials(userId: string, db: Database = getDb()) {
  const [today, tracks, states, history, topics, tutorials] = await Promise.all([
    getToday(userId, db),
    getChosenTracks(userId, "tutorial", db),
    getTopicStates(userId, db),
    getHistory(db, userId, "tutorial"),
    db.select().from(topic).orderBy(topic.position),
    db
      .select({ id: tutorial.id, topicId: tutorial.topicId, part: tutorial.part, title: tutorial.title, minutes: tutorial.minutes })
      .from(tutorial)
      .where(eq(tutorial.status, "live"))
      .orderBy(tutorial.part),
  ]);
  const doneOn = new Map(history.map((h) => [h.id, h.doneOn]));
  const withState = (state: string) => new Set([...states].filter(([, s]) => s === state).map(([id]) => id));
  const written = new Map(tutorials.map((t) => [t.id, t]));
  const topicsOf = (trackId: string) => topics.filter((t) => t.trackId === trackId);

  const next = nextContent({
    tracks: tracks.filter((t) => t.isChosen).map((t) => t.id),
    topics: new Map(tracks.map((t) => [t.id, topicsOf(t.id).map((x) => x.id)])),
    off: withState("off"),
    priority: withState("priority"),
    history: history.map((h) => h.id),
    isAvailable: (id) => written.has(id),
    parts: maxTutorialParts,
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
    tracks: tracks.map((t) => ({
      ...t,
      topics: topicsOf(t.id).map(({ id, title, focus, level }) => ({
        id,
        title,
        focus,
        level,
        state: states.get(id) ?? null,
        parts: tutorials
          .filter((x) => x.topicId === id)
          .map((x) => ({ id: x.id, part: x.part, title: x.title, doneOn: doneOn.get(x.id) ?? null })),
      })),
    })),
  };
}

/** The same for coding examples or system designs. */
export async function getLessons(userId: string, kind: LessonKind, db: Database = getDb()) {
  const [today, tracks, history, lessons] = await Promise.all([
    getToday(userId, db),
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
      .where(eq(lesson.kind, kind))
      .orderBy(lesson.position),
  ]);
  const doneOn = new Map(history.map((h) => [h.id, h.doneOn]));
  const items = lessons
    .filter((l) => l.status === "live" || l.status === "planned")
    .map(({ status, ...l }) => ({
      ...l,
      trackTitle: tracks.find((t) => t.id === l.track)?.title ?? l.track,
      isWritten: status === "live",
      doneOn: doneOn.get(l.id) ?? null,
    }));
  const next = nextContent({
    tracks: tracks.filter((t) => t.isChosen).map((t) => t.id),
    topics: new Map(tracks.map((t) => [t.id, items.filter((l) => l.track === t.id).map((l) => l.id)])),
    history: history.map((h) => h.id),
    isAvailable: (id) => items.some((l) => l.id === id && l.isWritten),
  });
  return {
    doneToday: history.filter((h) => h.doneOn === today).flatMap((h) => items.filter((l) => l.id === h.id)),
    next: items.find((l) => l.id === next) ?? null,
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

/** Marks a tutorial as read or a lesson as done. A second time changes nothing. */
export const finishContent = (userId: string, kind: ContentKind, id: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const exists = kind === "tutorial" ? await getTutorial(id, tx) : await getLesson(kind, id, tx);
    if (!exists) throw new UserError("This item does not exist any more.");
    const today = await getToday(userId, tx);
    const before = await getDone(tx, userId);
    await tx.insert(contentDone).values({ userId, kind, contentId: id, doneOn: today }).onConflictDoNothing();
    return celebrate(before, await getDone(tx, userId), today);
  });
