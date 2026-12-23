import { z } from "zod";

import { levels, modes } from "@/config/settings";
import { day, text, topicLevel, tutorialId } from "@/content/common";
import { codeLessonSchema, designLessonSchema } from "@/content/lesson";
import { promptHash, questionSchema } from "@/content/question";
import { makeTopicId } from "@/content/syllabus";
import { parseTutorialId, tutorialSchema } from "@/content/tutorial";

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

const anyObject = z.looseObject({});

/** JSON has no undefined; dropping it keeps comparisons with the database exact. */
const compact = (value: object) =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));

export function toQuestion(raw: unknown) {
  const { id, track, topic, level, syl, tut, type, q, a, x, ex, ...rest } =
    anyObject.parse(raw);
  const question = questionSchema.parse({
    id,
    trackId: track,
    topicId: syl,
    tutorialId: tut ?? null,
    tag: topic,
    type: type ?? "choice",
    level,
    prompt: q,
    body: compact({ ...rest, answer: a, wrong: x, example: ex }),
  });
  return { ...question, promptHash: promptHash(question.prompt, question.body.code) };
}

const tutorialKeys = z.looseObject({ track: text, n: z.int().positive(), added: day });

export function toTutorial(raw: unknown) {
  const { track, n, added, id, title, minutes, ex, ...rest } = tutorialKeys.parse(raw);
  const tutorial = tutorialSchema.parse({ id, title, minutes, body: { ...rest, example: ex } });
  const place = parseTutorialId(tutorial.id);
  const topicId = makeTopicId(track, n);
  if (place.topicId !== topicId) throw new Error(`id does not belong to topic ${topicId}`);
  return { ...tutorial, ...place, added };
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

const lessonKeys = z.looseObject({ added: day });

export function toLesson(kind: "code" | "design", raw: unknown) {
  const { added, id, minutes, ...rest } = lessonKeys.parse(raw);
  // Repeated from the plan, which decides.
  const repeated = ["track", "title", "level", "kind"];
  const body = Object.fromEntries(Object.entries(rest).filter(([key]) => !repeated.includes(key)));
  const schema = kind === "code" ? codeLessonSchema : designLessonSchema;
  return { ...schema.parse({ id, minutes, body }), added };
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
  level: z.enum(levels).default("senior"),
  mode: z.enum(modes).default("quiz"),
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
