import { and, eq, inArray, isNotNull } from "drizzle-orm";

import type { SourceType } from "@/config/settings";
import {
  hashSource,
  makeExplanationId,
  makeSourceKey,
  stepTitles,
  type Breakdown,
  type ExplanationText,
  type Guided,
  type StepText,
  type Walkthrough,
} from "@/content/explanation";
import type { Database } from "@/db/client";
import { explanation, lesson, question, topic, tutorial } from "@/db/schema";
import { possibleVariants, questionVariants, type Variant } from "@/domain/explanations";

/** What readers get to see about one item. */
export type Texts = { simple?: string; walkthrough?: Walkthrough; steps?: StepText[]; breakdown?: Breakdown; guided?: Guided };

type Question = typeof question.$inferSelect;
type Tutorial = typeof tutorial.$inferSelect;
type Lesson = typeof lesson.$inferSelect;

/** The version of an item. It leaves out what an explanation does not depend on, such as the level. */
export const hashOf = {
  question: ({ prompt, body }: Pick<Question, "prompt" | "body">) => hashSource({ prompt, body }),
  tutorial: ({ title, body }: Pick<Tutorial, "title" | "body">) => hashSource({ title, body }),
  lesson: ({ body }: Pick<Lesson, "body">) => hashSource({ body }),
};

/** The released texts of these items, without those that belong to an older version. */
export async function getTexts(db: Database, type: SourceType, items: { id: string; hash: string }[], variants = possibleVariants[type]) {
  const ids = items.flatMap(({ id }) => variants.map((variant) => makeExplanationId(type, id, variant)));
  const rows = ids.length
    ? await db.select().from(explanation).where(and(inArray(explanation.id, ids), eq(explanation.status, "live")))
    : [];
  const hashes = new Map(items.map(({ id, hash }) => [id, hash]));
  const texts = new Map<string, Texts>(items.map(({ id }) => [id, {}]));
  for (const { contentId, sourceHash, ...row } of rows) {
    if (hashes.get(contentId) !== sourceHash) continue;
    const own = texts.get(contentId)!;
    const { variant, body } = row as ExplanationText; // checked together when they were saved
    if (variant === "simple") own.simple = body.text;
    else if (variant === "walkthrough") own.walkthrough = body;
    else if (variant === "steps") own.steps = body.steps;
    else if (variant === "breakdown") own.breakdown = body;
    else own.guided = body;
  }
  return texts;
}

/** An item that can be explained. */
export type Source = {
  type: SourceType;
  id: string;
  trackId: string;
  title: string;
  createdAt: Date;
  sourceHash: string;
  /** What has to be written for it. */
  needed: readonly Variant[];
  /** Lessons only. */
  steps?: string[];
  /** Everything that a writer has to know. */
  item: object;
};

/** Items that readers can see, or the one with this id. */
export async function getSources(db: Database, only?: { type: SourceType; id: string }): Promise<Source[]> {
  const wants = (type: SourceType) => !only || only.type === type;
  // One after the other: this also runs inside transactions, which have one connection.
  const questions = wants("question")
    ? await db.select().from(question).where(and(eq(question.status, "live"), only && eq(question.id, only.id)))
    : [];
  const tutorials = wants("tutorial")
    ? await db
        .select({ tutorial, trackId: topic.trackId, level: topic.level })
        .from(tutorial)
        .innerJoin(topic, eq(topic.id, tutorial.topicId))
        .where(and(eq(tutorial.status, "live"), only && eq(tutorial.id, only.id)))
    : [];
  const lessons =
    wants("code") || wants("design")
      ? await db
          .select()
          .from(lesson)
          .where(and(eq(lesson.status, "live"), isNotNull(lesson.body), only && and(eq(lesson.id, only.id), eq(lesson.kind, only.type as Lesson["kind"]))))
      : [];
  return [
    ...questions.map(({ id, trackId, createdAt, tag, type, level, prompt, body }) => ({
      type: "question" as const,
      id,
      trackId,
      title: prompt,
      createdAt,
      sourceHash: hashOf.question({ prompt, body }),
      needed: questionVariants({ type, trackId, level }),
      item: { tag, type, level, prompt, body },
    })),
    ...tutorials.map(({ tutorial: { id, title, createdAt, body }, trackId, level }) => ({
      type: "tutorial" as const,
      id,
      trackId,
      title,
      createdAt,
      sourceHash: hashOf.tutorial({ title, body }),
      needed: possibleVariants.tutorial,
      item: { title, level, body },
    })),
    ...lessons.map(({ id, kind, track, title, level, createdAt, body }) => ({
      type: kind,
      id,
      trackId: track,
      title,
      createdAt,
      sourceHash: hashOf.lesson({ body }),
      needed: possibleVariants[kind],
      steps: stepTitles(kind, body!),
      item: { title, level, body },
    })),
  ];
}

/**
 * One item as the tool for Claude returns it, with the texts written for its
 * present version. Drafts and hidden ones are among them: they are not missing.
 */
export async function getSource(db: Database, type: SourceType, id: string) {
  const [source] = await getSources(db, { type, id });
  if (!source) return null;
  const { trackId, sourceHash, needed, steps, item } = source;
  const { variant, status, body } = explanation;
  const ids = possibleVariants[type].map((variant) => makeExplanationId(type, id, variant));
  const written = await db
    .select({ variant, status, body })
    .from(explanation)
    .where(and(inArray(explanation.id, ids), eq(explanation.sourceHash, sourceHash)))
    .orderBy(variant);
  return { type, id, trackId, sourceHash, variants: needed, ...(steps && { steps }), item, written };
}

/**
 * All sources, the ids of the explanations that fit their present version, and
 * the keys of the items that were corrected since they were explained. Drafts
 * and hidden ones count: nobody has to write them again.
 */
export async function getExplained(db: Database) {
  const { id, contentType, contentId, sourceHash } = explanation;
  const [sources, rows] = await Promise.all([getSources(db), db.select({ id, contentType, contentId, sourceHash }).from(explanation)]);
  const hashes = new Map(sources.map((s) => [makeSourceKey(s.type, s.id), s.sourceHash]));
  const written = new Set<string>();
  const corrected = new Set<string>();
  for (const row of rows) {
    const key = makeSourceKey(row.contentType, row.contentId);
    if (hashes.get(key) === row.sourceHash) written.add(row.id);
    else corrected.add(key);
  }
  return { sources, written, corrected };
}

/** The oldest live explanation of each form that can be saved again as it is. */
export async function getExplanationExamples(db: Database) {
  const { id, contentType: type, contentId, variant, sourceHash } = explanation;
  const rows = await db.select({ id, type, contentId, variant, sourceHash }).from(explanation).where(eq(explanation.status, "live")).orderBy(explanation.createdAt, id);
  const found = new Map<string, string>();
  for (const row of rows) {
    // A walkthrough of a tutorial is longer than one of a question.
    const form = row.variant === "walkthrough" ? row.type : row.variant;
    if (found.has(form)) continue;
    const [source] = await getSources(db, { type: row.type, id: row.contentId });
    if (source?.sourceHash === row.sourceHash) found.set(form, row.id);
  }
  return db
    .select({ type, id: contentId, variant, sourceHash, body: explanation.body })
    .from(explanation)
    .where(inArray(id, [...found.values()]))
    .orderBy(id);
}
