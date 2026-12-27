import { z } from "zod";

import { levels, modes } from "@/config/settings";
import { day, text, topicLevel, tutorialId } from "@/content/common";
import { walkthroughSchema } from "@/content/explanation";
import { codeLessonSchema, designLessonSchema } from "@/content/lesson";
import { parseQuestion } from "@/content/question";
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
  return parseQuestion({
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

const walkKeys = z.looseObject({
  key: z.string().regex(/^[qt]-./, "must look like q-java-018 or t-java-17"),
  added: day,
  screens: z.array(anyObject),
  diagrams: z.record(z.string(), anyObject).optional(),
});

/** Empty values mean "nothing" in the old app. */
const filled = (value: object) =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)));

/** The old app wrote an actor by name or by number. */
const oldSequence = z.looseObject({
  actors: z.array(z.string()),
  messages: z.array(z.looseObject({ from: z.union([z.string(), z.number()]), to: z.union([z.string(), z.number()]) })),
});
const oldTables = z.looseObject({ tables: z.array(z.looseObject({ columns: z.array(anyObject) })) });

function toPicture(visual: unknown) {
  if (!visual) return {};
  const { type, ...rest } = anyObject.parse(visual);
  if (type === "sequence") {
    const { actors, messages } = oldSequence.parse(rest);
    const name = (actor: string | number) => (typeof actor === "number" ? actors[actor] : actor);
    return { sequence: { actors, messages: messages.map((m) => ({ ...m, from: name(m.from), to: name(m.to) })) } };
  }
  if (type === "tables") {
    const { tables, ...model } = oldTables.parse(rest);
    return { model: { ...model, tables: tables.map((t) => ({ note: "", ...t, columns: t.columns.map(filled) })) } };
  }
  if (type === "stack" || type === "timeline") return { [type]: rest.items };
  throw new Error(`unknown picture ${String(type)}`);
}

/** A walkthrough that the old app wrote when somebody asked for it. */
export function toWalkthrough(raw: unknown) {
  const { key, added, screens, diagrams } = walkKeys.parse(raw);
  const body = walkthroughSchema.parse({
    ...(diagrams && { diagrams }),
    screens: screens.map(({ title, text, code, show, focus, visual }) => filled({ title, text, code, diagram: show, focus, ...toPicture(visual) })),
  });
  return { type: key.startsWith("q-") ? ("question" as const) : ("tutorial" as const), id: key.slice(2), added, body };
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
