import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import type { ExplanationBody } from "@/content/explanation";
import type { LessonBody } from "@/content/lesson";
import type { QuestionBody } from "@/content/question";
import type { TutorialBody } from "@/content/tutorial";

// Relative, because drizzle-kit loads this file without the @ alias.
import { sourceTypes } from "../../config/settings";
import { topicLevels } from "../../content/common";
import { questionTypes } from "../../content/question";
import { variants } from "../../domain/explanations";

import { oneOf } from "./helpers";

const contentStatus = ["draft", "live", "retired"] as const;
const lessonStatus = ["planned", ...contentStatus] as const;
const lessonKinds = ["code", "design"] as const;
const importResults = ["created", "updated", "unchanged", "rejected"] as const;

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const track = pgTable("track", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  position: integer("position").notNull(),
});

export const topic = pgTable(
  "topic",
  {
    id: text("id").primaryKey(), // 'java-17'
    trackId: text("track_id")
      .notNull()
      .references(() => track.id),
    position: integer("position").notNull(), // reading order, not the number in the id
    title: text("title").notNull(),
    focus: text("focus").notNull().default(""),
    level: text("level", { enum: topicLevels }).notNull(),
    quizTags: text("quiz_tags").array().notNull().default([]),
  },
  (t) => [
    unique("topic_track_position").on(t.trackId, t.position),
    oneOf("topic_level_check", t.level, topicLevels),
  ],
);

export const tutorial = pgTable(
  "tutorial",
  {
    id: text("id").primaryKey(), // 'java-17' or 'java-17-p2'
    topicId: text("topic_id")
      .notNull()
      .references(() => topic.id),
    part: integer("part").notNull().default(1),
    title: text("title").notNull(),
    minutes: integer("minutes").notNull(),
    body: jsonb("body").$type<TutorialBody>().notNull(),
    status: text("status", { enum: contentStatus }).notNull().default("live"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("tutorial_topic_part").on(t.topicId, t.part),
    check("tutorial_part_check", sql`${t.part} between 1 and 4`),
    oneOf("tutorial_status_check", t.status, contentStatus),
  ],
);

export const question = pgTable(
  "question",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topic.id),
    // May differ from the topic's track: a design prompt can belong to an AI topic.
    trackId: text("track_id")
      .notNull()
      .references(() => track.id),
    tutorialId: text("tutorial_id").references(() => tutorial.id), // set when written from a tutorial
    tag: text("tag").notNull(), // short topic name shown on the card
    type: text("type", { enum: questionTypes }).notNull().default("choice"),
    level: integer("level").notNull(),
    prompt: text("prompt").notNull(),
    promptHash: text("prompt_hash").notNull().unique(), // hash of the normalised text and code
    body: jsonb("body").$type<QuestionBody>().notNull(),
    status: text("status", { enum: contentStatus }).notNull().default("live"),
    createdAt: createdAt(),
  },
  (t) => [
    oneOf("question_type_check", t.type, questionTypes),
    check("question_level_check", sql`${t.level} between 1 and 3`),
    oneOf("question_status_check", t.status, contentStatus),
    index("question_topic_idx").on(t.topicId).where(sql`status = 'live'`),
    index("question_track_idx")
      .on(t.trackId, t.level)
      .where(sql`status = 'live'`),
  ],
);

/** Coding examples and system designs: planned first, written later. */
export const lesson = pgTable(
  "lesson",
  {
    id: text("id").primaryKey(), // 'spring-01', 'gcp-02'
    kind: text("kind", { enum: lessonKinds }).notNull(),
    track: text("track").notNull(), // content track, or 'gcp' / 'aws'
    category: text("category"), // system designs only: ai, business, data, classic
    position: integer("position").notNull(),
    title: text("title").notNull(),
    focus: text("focus").notNull().default(""),
    level: text("level", { enum: topicLevels }).notNull(),
    minutes: integer("minutes"),
    body: jsonb("body").$type<LessonBody>(), // null while it is only planned
    status: text("status", { enum: lessonStatus }).notNull().default("planned"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("lesson_kind_track_position").on(t.kind, t.track, t.position),
    oneOf("lesson_kind_check", t.kind, lessonKinds),
    oneOf("lesson_status_check", t.status, lessonStatus),
    check(
      "lesson_body_check",
      sql`${t.status} = 'planned' or ${t.body} is not null`,
    ),
  ],
);

/**
 * More texts for an item, written in advance: simple words, a walkthrough, or
 * help for each step. `sourceHash` is the version of the item they belong to.
 */
export const explanation = pgTable(
  "explanation",
  {
    id: text("id").primaryKey(), // 'question:java-018:simple'
    contentType: text("content_type", { enum: sourceTypes }).notNull(),
    contentId: text("content_id").notNull(),
    variant: text("variant", { enum: variants }).notNull(),
    sourceHash: text("source_hash").notNull(),
    body: jsonb("body").$type<ExplanationBody>().notNull(),
    status: text("status", { enum: contentStatus }).notNull().default("live"),
    createdAt: createdAt(),
  },
  (t) => [
    oneOf("explanation_content_type_check", t.contentType, sourceTypes),
    oneOf("explanation_variant_check", t.variant, variants),
    oneOf("explanation_status_check", t.status, contentStatus),
  ],
);

export const contentImport = pgTable(
  "content_import",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    tool: text("tool").notNull(),
    contentId: text("content_id").notNull(),
    result: text("result", { enum: importResults }).notNull(),
    detail: text("detail").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [oneOf("content_import_result_check", t.result, importResults)],
);
