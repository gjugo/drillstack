import { z } from "zod";

import { day, text, topicId, topicLevel, tutorialId } from "@/content/common";
import { codeBodySchema, designBodySchema } from "@/content/lesson";
import { choiceBodySchema, openBodySchema, promptHash } from "@/content/question";
import { makeTopicId } from "@/content/syllabus";
import { tutorialBodySchema } from "@/content/tutorial";

/**
 * The documents of the old artifact, translated to our own content types.
 * Unknown fields are an error, so that nothing gets lost without a message.
 */

/** The order the old app showed; the export only has file names. */
export const trackOrder = [
  "ai",
  "java",
  "spring",
  "quarkus",
  "react",
  "next",
  "angular",
  "design",
  "security",
  "seo",
];

export const packSchema = z.strictObject({
  id: text,
  title: text,
  added: day,
  tut: tutorialId.optional(),
  questions: z.array(z.unknown()).min(1),
});

const rawQuestion = z.strictObject({
  id: text,
  track: text,
  topic: text,
  level: z.int().min(1).max(3),
  syl: topicId,
  tut: tutorialId.optional(),
  type: z.enum(["choice", "open"]).default("choice"),
  q: text,
  // checked by the body schemas, under their new names
  a: z.unknown(),
  x: z.unknown().optional(),
  ex: z.unknown().optional(),
  why: z.unknown().optional(),
  about: z.unknown().optional(),
  code: z.unknown().optional(),
  doc: z.unknown().optional(),
  rubric: z.unknown().optional(),
});

/** JSON has no undefined; dropping it keeps comparisons with the database exact. */
const compact = (value: object) =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));

export function toQuestion(raw: unknown) {
  const { id, track, topic, level, syl, tut, type, q, a, x, ex, ...rest } =
    rawQuestion.parse(raw);
  const content = compact({ ...rest, answer: a, wrong: x, example: ex });
  const body =
    type === "open" ? openBodySchema.parse(content) : choiceBodySchema.parse(content);
  return {
    id,
    trackId: track,
    topicId: syl,
    tutorialId: tut ?? null,
    tag: topic,
    type,
    level,
    prompt: q,
    promptHash: promptHash(q, body.code),
    body,
  };
}

const rawTutorial = z.looseObject({
  id: tutorialId,
  track: text,
  n: z.int().positive(),
  title: text,
  minutes: z.int().positive(),
  added: day,
});

export function toTutorial(raw: unknown) {
  const { id, track, n, title, minutes, added, ex, ...rest } = rawTutorial.parse(raw);
  const topicId = makeTopicId(track, n);
  const part = Number(/-p(\d)$/.exec(id)?.[1] ?? 1);
  if (id !== (part === 1 ? topicId : `${topicId}-p${part}`))
    throw new Error(`id does not belong to topic ${topicId}`);
  const body = tutorialBodySchema.parse({ ...rest, example: ex });
  return { id, topicId, part, title, minutes, body, added };
}

export const planSchema = z.strictObject({
  kind: z.literal("plan"),
  items: z.array(
    z.strictObject({
      id: text,
      track: text,
      kind: z.enum(["ai", "business", "data", "classic"]).optional(),
      title: text,
      focus: z.string(),
      level: topicLevel,
    }),
  ),
});

const rawLesson = z.looseObject({
  id: text,
  track: text,
  title: text,
  level: topicLevel,
  kind: z.string().optional(),
  minutes: z.int().positive(),
  added: day,
});

export function toLesson(kind: "code" | "design", raw: unknown) {
  const doc = rawLesson.parse(raw);
  // Columns; the title and level of the plan decide.
  const columns = ["id", "track", "title", "level", "kind", "minutes", "added"];
  const content = Object.fromEntries(
    Object.entries(doc).filter(([key]) => !columns.includes(key)),
  );
  const body =
    kind === "code" ? codeBodySchema.parse(content) : designBodySchema.parse(content);
  return { id: doc.id, minutes: doc.minutes, added: doc.added, body };
}

// personal progress ------------------------------------------------------

export const cardSchema = z.strictObject({
  b: z.int().min(1).max(5),
  due: day.nullable(),
  last: day,
  r: z.int().nonnegative(),
  w: z.int().nonnegative(),
});

const flags = z.record(z.string(), z.unknown()).default({});

const lessonProgress = z
  .looseObject({ done: z.record(z.string(), day).default({}), off: flags })
  .prefault({});

export const profileSchema = z.looseObject({
  xp: z.int().nonnegative(),
  level: z.enum(["junior", "mid", "senior"]).default("senior"),
  mode: z.enum(["quiz", "flash"]).default("quiz"),
  days: z.record(
    day,
    z.strictObject({
      n: z.int().nonnegative(),
      ok: z.int().nonnegative(),
      pts: z.int().nonnegative(),
      done: z.boolean(),
    }),
  ),
  mixDays: flags,
  tracks: z.array(z.string()).default([]),
  tut: z
    .looseObject({
      read: z.record(tutorialId, day).default({}),
      tracks: z.array(z.string()).default([]),
      off: flags,
      prio: flags,
    })
    .prefault({}),
  code: lessonProgress,
  arch: lessonProgress,
});
