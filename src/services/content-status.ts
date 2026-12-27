import { and, asc, desc, eq, gte, ne, sql } from "drizzle-orm";

import type { ContentType, SourceType } from "@/config/settings";
import { makeExplanationId, makeSourceKey } from "@/content/explanation";
import { parseTutorialId } from "@/content/tutorial";
import { getDb, type Database } from "@/db/client";
import { contentImport, explanation, lesson, question, topic, track, tutorial, user } from "@/db/schema";
import { mostWanted, ranked, upcoming, type ContentPlan } from "@/domain/next-content";
import { similarity } from "@/domain/similarity";

import { getExplained, getExplanationExamples, getSource } from "./explanations";
import { byId } from "./import/ids";
import { getLessonPlan, getTutorialPlan, type LessonKind } from "./learning";

/** What the content has and lacks. Nothing here says which user wants what. */

const listed = 10;
const reachedNext = "readers reach it next";
const enoughQuestions = 5;

async function getWanted(db: Database, planOf: (userId: string) => Promise<ContentPlan>) {
  // Not the guests: most of them never come back, and anyone could make a hundred.
  const users = await db.select({ id: user.id }).from(user).where(sql`${user.isAnonymous} is not true`).orderBy(user.createdAt);
  return mostWanted(await Promise.all(users.map(async ({ id }) => upcoming(await planOf(id)))));
}

export function getContentStatus(type: ContentType, db: Database = getDb()) {
  if (type === "question") return questionStatus(db);
  if (type === "tutorial") return tutorialStatus(db);
  if (type === "explanation") return explanationStatus(db);
  return lessonStatus(type, db);
}

const getSyllabus = (db: Database) =>
  db
    .select({ id: topic.id, trackId: topic.trackId, title: topic.title, focus: topic.focus, level: topic.level, tags: topic.quizTags })
    .from(topic)
    .innerJoin(track, eq(track.id, topic.trackId))
    .orderBy(track.position, topic.position);

const wantedTutorials = (db: Database) =>
  getWanted(db, async (userId) => (await getTutorialPlan(userId, db)).plan);

async function tutorialStatus(db: Database) {
  const topics = await getSyllabus(db);
  const tutorials = await db
    .select({
      id: tutorial.id,
      topicId: tutorial.topicId,
      title: tutorial.title,
      intro: sql<string>`${tutorial.body}->>'intro'`,
      concepts: sql<{ term: string }[]>`${tutorial.body}->'concepts'`,
    })
    .from(tutorial)
    .orderBy(tutorial.part);
  // Hidden ones count as written: their id is taken.
  const written = new Set(tutorials.map((t) => t.id));
  const topicOf = byId(topics);

  const describe = (id: string) => {
    const { topicId, part } = parseTutorialId(id);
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
      part,
      topicsBefore: inTrack.slice(0, inTrack.indexOf(place)).slice(-8).map((t) => t.title),
      partsBefore: tutorials
        .filter((t) => t.topicId === topicId)
        .map(({ title, intro, concepts }) => ({ title, intro, concepts: concepts.map((c) => c.term) })),
    };
  };
  const missing = topics.filter((t) => !written.has(t.id));
  return {
    tracks: countPerTrack(topics, (t) => ({ topics: 1, written: written.has(t.id) ? 1 : 0 })),
    next: ranked(
      [{ ids: (await wantedTutorials(db)).filter((id) => !written.has(id)), reason: reachedNext }],
      missing.slice(0, listed * 2).flatMap((t) => describe(t.id) ?? []),
      describe,
      listed,
    ),
  };
}

async function questionStatus(db: Database) {
  const topics = await getSyllabus(db);
  // Drafts count, or the same gap would be filled again before they are released.
  const written = await db
    .select({ id: question.id, topicId: question.topicId, trackId: question.trackId, level: question.level, type: question.type })
    .from(question)
    .where(ne(question.status, "retired"));
  const tutorials = await db
    .select({ id: tutorial.id, topicId: tutorial.topicId })
    .from(tutorial)
    .where(ne(tutorial.status, "retired"))
    .orderBy(tutorial.part);
  const perTopic = Map.groupBy(written, (q) => q.topicId);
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
  const wanted = new Set((await wantedTutorials(db)).map((id) => parseTutorialId(id).topicId));
  const shortOf = byId(short);
  return {
    tracks: countPerTrack(written, (q) => ({
      questions: 1,
      open: q.type === "open" ? 1 : 0,
      level1: q.level === 1 ? 1 : 0,
      level2: q.level === 2 ? 1 : 0,
      level3: q.level === 3 ? 1 : 0,
    })),
    next: ranked([{ ids: wanted, reason: reachedNext }], short, (id) => shortOf.get(id), listed),
  };
}

const wantedLessons = (kind: LessonKind, db: Database) =>
  getWanted(db, async (userId) => (await getLessonPlan(userId, kind, db)).plan);

async function lessonStatus(kind: LessonKind, db: Database) {
  const lessons = await db
    .select({
      id: lesson.id,
      trackId: lesson.track,
      category: lesson.category,
      title: lesson.title,
      focus: lesson.focus,
      level: lesson.level,
      status: lesson.status,
    })
    .from(lesson)
    .where(eq(lesson.kind, kind))
    .orderBy(lesson.track, lesson.position);
  const planned = lessons
    .filter((l) => l.status === "planned")
    .map(({ id, trackId, category, title, focus, level }) => ({ id, trackId, ...(category && { category }), title, focus, level }));
  const plannedOf = byId(planned);
  const wanted = await wantedLessons(kind, db);
  return {
    tracks: countPerTrack(lessons, (l) => ({
      planned: 1,
      written: l.status === "planned" ? 0 : 1,
    })),
    next: ranked([{ ids: wanted, reason: reachedNext }], planned, (id) => plannedOf.get(id), listed),
  };
}

/** Items that lack an explanation, or whose explanation belongs to an older version. */
async function explanationStatus(db: Database) {
  const { sources, written, corrected } = await getExplained(db);
  const all = sources
    .filter((s) => s.needed.length)
    .map(({ needed, ...s }) => ({
      ...s,
      key: makeSourceKey(s.type, s.id),
      needed: needed.length,
      variants: needed.filter((variant) => !written.has(makeExplanationId(s.type, s.id, variant))),
    }));
  const missing = all.filter((s) => s.variants.length).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.key.localeCompare(b.key));
  const missingOf = new Map(missing.map((s) => [s.key, s]));
  const wanted = await Promise.all([
    wantedTutorials(db).then((ids) => ids.map((id) => makeSourceKey("tutorial", id))),
    ...(["code", "design"] as const).map(async (kind) => (await wantedLessons(kind, db)).map((id) => makeSourceKey(kind, id))),
  ]);
  const next = ranked(
    [
      { ids: corrected, reason: "its item was corrected, so readers have lost the old text" },
      { ids: wanted.flat(), reason: reachedNext },
    ],
    missing,
    (key) => missingOf.get(key),
    listed,
    (s) => s.key,
  );
  return {
    tracks: countPerTrack(all, (s) => ({ needed: s.needed, written: s.needed - s.variants.length })),
    next: next.map(({ type, id, trackId, title, variants, reason }) => ({ type, id, trackId, title, variants, reason })),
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
  if (type === "explanation") return getExplanationExamples(db);
  // One is long enough.
  const { id, minutes, body } = lesson;
  return db
    .select({ id, minutes, body })
    .from(lesson)
    .where(and(eq(lesson.kind, type), eq(lesson.status, "live"), trackId ? eq(lesson.track, trackId) : undefined))
    .orderBy(asc(lesson.createdAt), asc(id))
    .limit(1);
}

export const getContent = (type: SourceType, id: string, db: Database = getDb()) => getSource(db, type, id);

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

/** Everything that waits for its release, oldest first. */
export async function getDrafts(db: Database = getDb()) {
  const [questions, tutorials, lessons, explanations] = await Promise.all([
    db.select().from(question).where(eq(question.status, "draft")).orderBy(question.createdAt, question.id),
    db.select({ id: tutorial.id, title: tutorial.title }).from(tutorial).where(eq(tutorial.status, "draft")).orderBy(tutorial.createdAt, tutorial.id),
    db.select({ id: lesson.id, kind: lesson.kind, title: lesson.title }).from(lesson).where(eq(lesson.status, "draft")).orderBy(lesson.createdAt, lesson.id),
    db.select({ id: explanation.id, body: explanation.body }).from(explanation).where(eq(explanation.status, "draft")).orderBy(explanation.createdAt, explanation.id),
  ]);
  return { questions, tutorials, code: lessons.filter((l) => l.kind === "code"), design: lessons.filter((l) => l.kind === "design"), explanations };
}
