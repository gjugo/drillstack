import { and, asc, desc, eq, gte, sql } from "drizzle-orm";

import { getDb, type Database } from "@/db/client";
import { contentImport, lesson, question, topic, track, tutorial, user } from "@/db/schema";
import { missingNext } from "@/domain/next-content";
import { similarity } from "@/domain/similarity";

import { getLessonPlan, getTutorialPlan, type LessonKind } from "./learning";

/** What the content has and lacks. Nothing here says which user wants what. */

export const contentTypes = ["question", "tutorial", "code", "design"] as const;
export type ContentType = (typeof contentTypes)[number];

const listed = 10;
const enoughQuestions = 5;

/** The ids that users will reach next, those that most of them wait for first. */
async function wantedBy(db: Database, missing: (userId: string) => Promise<string[]>) {
  const waiting = new Map<string, number>();
  for (const { id } of await db.select({ id: user.id }).from(user).orderBy(user.createdAt))
    for (const item of await missing(id)) waiting.set(item, (waiting.get(item) ?? 0) + 1);
  return [...waiting].sort(([, a], [, b]) => b - a).map(([id]) => id);
}

/** Wanted items first, then the rest in its own order. */
function ranked<T extends { id: string }>(wanted: string[], rest: T[], find: (id: string) => T | undefined) {
  const first = wanted.flatMap((id) => find(id) ?? []);
  const ids = new Set(first.map((item) => item.id));
  return [
    ...first.map((item) => ({ ...item, reason: "readers reach it next" })),
    ...rest.filter((item) => !ids.has(item.id)).map((item) => ({ ...item, reason: "next in the list" })),
  ].slice(0, listed);
}

export function getContentStatus(type: ContentType, db: Database = getDb()) {
  if (type === "question") return questionStatus(db);
  if (type === "tutorial") return tutorialStatus(db);
  return lessonStatus(type, db);
}

const getSyllabus = (db: Database) =>
  db
    .select({ id: topic.id, trackId: topic.trackId, title: topic.title, focus: topic.focus, level: topic.level, tags: topic.quizTags })
    .from(topic)
    .innerJoin(track, eq(track.id, topic.trackId))
    .orderBy(track.position, topic.position);

const wantedTutorials = (db: Database, isWritten: (id: string) => boolean) =>
  wantedBy(db, async (userId) => missingNext((await getTutorialPlan(userId, db)).plan, isWritten));

async function tutorialStatus(db: Database) {
  const topics = await getSyllabus(db);
  const tutorials = await db.select().from(tutorial).orderBy(tutorial.part);
  // Hidden ones count as written: their id is taken.
  const written = new Set(tutorials.map((t) => t.id));
  const topicOf = new Map(topics.map((t) => [t.id, t]));

  const describe = (id: string) => {
    const [topicId, part] = id.split("-p");
    const place = topicOf.get(topicId);
    if (!place) return undefined;
    const { trackId, title, focus, level } = place;
    const inTrack = topics.filter((t) => t.trackId === trackId);
    return {
      id,
      trackId,
      topic: title,
      focus,
      level,
      part: Number(part ?? 1),
      topicsBefore: inTrack.slice(0, inTrack.indexOf(place)).slice(-8).map((t) => t.title),
      partsBefore: tutorials
        .filter((t) => t.topicId === topicId)
        .map(({ title, body }) => ({ title, intro: body.intro, concepts: body.concepts.map((c) => c.term) })),
    };
  };
  const missing = topics.filter((t) => !written.has(t.id));
  return {
    tracks: countPerTrack(topics, (t) => ({ topics: 1, written: written.has(t.id) ? 1 : 0 })),
    next: ranked(
      await wantedTutorials(db, (id) => written.has(id)),
      missing.slice(0, listed * 2).flatMap((t) => describe(t.id) ?? []),
      describe,
    ),
  };
}

async function questionStatus(db: Database) {
  const topics = await getSyllabus(db);
  const live = await db
    .select({ id: question.id, topicId: question.topicId, trackId: question.trackId, level: question.level, type: question.type })
    .from(question)
    .where(eq(question.status, "live"));
  const tutorials = await db
    .select({ id: tutorial.id, topicId: tutorial.topicId })
    .from(tutorial)
    .where(eq(tutorial.status, "live"))
    .orderBy(tutorial.part);
  const perTopic = Map.groupBy(live, (q) => q.topicId);
  const tutorialsOf = Map.groupBy(tutorials, (t) => t.topicId);

  const short = topics
    .map(({ id, ...t }) => ({
      id,
      ...t,
      questions: perTopic.get(id)?.length ?? 0,
      tutorials: (tutorialsOf.get(id) ?? []).map((x) => x.id),
    }))
    .filter((t) => t.questions < enoughQuestions);
  // Questions come up once their topic was read, so topics with a tutorial are worth most.
  short.sort((a, b) => Number(!!b.tutorials.length) - Number(!!a.tutorials.length));
  const wanted = new Set((await wantedTutorials(db, () => false)).map((id) => id.split("-p")[0]));
  const byId = new Map(short.map((t) => [t.id, t]));
  return {
    tracks: countPerTrack(live, (q) => ({
      questions: 1,
      open: q.type === "open" ? 1 : 0,
      level1: q.level === 1 ? 1 : 0,
      level2: q.level === 2 ? 1 : 0,
      level3: q.level === 3 ? 1 : 0,
    })),
    next: ranked([...wanted], short, (id) => byId.get(id)),
  };
}

async function lessonStatus(kind: LessonKind, db: Database) {
  const lessons = await db.select().from(lesson).where(eq(lesson.kind, kind)).orderBy(lesson.track, lesson.position);
  const planned = lessons
    .filter((l) => l.status === "planned")
    .map(({ id, track, category, title, focus, level }) => ({ id, track, ...(category && { category }), title, focus, level }));
  const byId = new Map(planned.map((l) => [l.id, l]));
  const wanted = await wantedBy(db, async (userId) =>
    missingNext((await getLessonPlan(userId, kind, db)).plan, (id) => !byId.has(id)),
  );
  return {
    tracks: countPerTrack(lessons.map((l) => ({ ...l, trackId: l.track })), (l) => ({
      planned: 1,
      written: l.status === "planned" ? 0 : 1,
    })),
    next: ranked(wanted, planned, (id) => byId.get(id)),
  };
}

/** Adds up numbers per track, in the order the tracks first appear. */
function countPerTrack<T extends { trackId: string }>(items: T[], count: (item: T) => Record<string, number>) {
  const tracks: Record<string, Record<string, number>> = {};
  for (const item of items) {
    const sum = (tracks[item.trackId] ??= {});
    for (const [name, n] of Object.entries(count(item))) sum[name] = (sum[name] ?? 0) + n;
  }
  return tracks;
}

/** Finished items in the form the save tools take. The oldest ones set the standard. */
export async function getExamples(type: ContentType, trackId?: string, db: Database = getDb()) {
  if (type === "question") {
    const { id, topicId, trackId: track, tutorialId, tag, type: kind, level, prompt, body } = question;
    const read = (wanted: "choice" | "open", count: number) =>
      db
        .select({ id, topicId, trackId: track, tutorialId, tag, type: kind, level, prompt, body })
        .from(question)
        .where(and(eq(question.status, "live"), eq(kind, wanted), trackId ? eq(track, trackId) : undefined))
        .orderBy(desc(level), asc(question.createdAt), asc(id))
        .limit(count);
    return [...(await read("choice", 2)), ...(await read("open", 1))];
  }
  if (type === "tutorial") {
    const { id, title, minutes, body } = tutorial;
    return db
      .select({ id, title, minutes, body })
      .from(tutorial)
      .innerJoin(topic, eq(topic.id, tutorial.topicId))
      .where(and(eq(tutorial.status, "live"), trackId ? eq(topic.trackId, trackId) : undefined))
      .orderBy(asc(tutorial.createdAt), asc(id))
      .limit(2);
  }
  // One is long enough.
  const { id, minutes, body } = lesson;
  return db
    .select({ id, minutes, body })
    .from(lesson)
    .where(and(eq(lesson.kind, type), eq(lesson.status, "live"), trackId ? eq(lesson.track, trackId) : undefined))
    .orderBy(asc(lesson.createdAt), asc(id))
    .limit(1);
}

/** All questions of a topic, and those of any topic that read like the given text. */
export async function findSimilarQuestions(topicId: string, prompt?: string, db: Database = getDb()) {
  const rows = await db
    .select({ id: question.id, topicId: question.topicId, level: question.level, status: question.status, prompt: question.prompt })
    .from(question)
    .orderBy(question.id);
  return {
    onTopic: rows.filter((q) => q.topicId === topicId),
    similar: prompt
      ? rows
          .map((q) => ({ ...q, similarity: Math.round(similarity(prompt, q.prompt) * 100) / 100 }))
          .filter((q) => q.similarity >= 0.3)
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, 10)
      : [],
  };
}

/** What the tools saved, changed or refused lately, newest first. */
export const getRecentImports = (days: number, db: Database = getDb()) =>
  db
    .select()
    .from(contentImport)
    .where(gte(contentImport.createdAt, sql`now() - make_interval(days => ${days})`))
    .orderBy(desc(contentImport.id))
    .limit(500);
