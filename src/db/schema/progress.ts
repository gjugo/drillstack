import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { areas, contentKinds, defaultTimezone, levels, modes, quizKinds, topicStates } from "../../config/settings";

import type { PhaseStates } from "../../domain/practice";

import { user } from "./auth";
import { question, topic } from "./content";
import { oneOf } from "./helpers";

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

const questionId = () =>
  text("question_id")
    .notNull()
    .references(() => question.id);

export const userSettings = pgTable(
  "user_settings",
  {
    userId: userId().primaryKey(),
    level: text("level", { enum: levels }).notNull().default("senior"),
    mode: text("mode", { enum: modes }).notNull().default("quiz"),
    timezone: text("timezone").notNull().default(defaultTimezone),
    quiet: boolean("quiet").notNull().default(false),
    nickname: text("nickname"),
    onLeaderboard: boolean("on_leaderboard").notNull().default(false),
  },
  (t) => [
    oneOf("user_settings_level_check", t.level, levels),
    oneOf("user_settings_mode_check", t.mode, modes),
    check(
      "user_settings_nickname_check",
      sql`not ${t.onLeaderboard} or ${t.nickname} is not null`,
    ),
    // "Ann" and "ann" would look like the same person.
    uniqueIndex("user_settings_nickname_once").on(sql`lower(${t.nickname})`),
  ],
);

export const trackChoice = pgTable(
  "track_choice",
  {
    userId: userId(),
    area: text("area", { enum: areas }).notNull(),
    track: text("track").notNull(),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.area, t.track] }),
    oneOf("track_choice_area_check", t.area, areas),
  ],
);

export const topicChoice = pgTable(
  "topic_choice",
  {
    userId: userId(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topic.id),
    state: text("state", { enum: topicStates }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.topicId] }),
    oneOf("topic_choice_state_check", t.state, topicStates),
  ],
);

export const contentDone = pgTable(
  "content_done",
  {
    userId: userId(),
    kind: text("kind", { enum: contentKinds }).notNull(),
    contentId: text("content_id").notNull(),
    doneOn: date("done_on").notNull(), // the user's local date
    // Orders what was finished on the same day, so that tracks can take turns.
    finishedAt: timestamp("finished_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.kind, t.contentId] }),
    oneOf("content_done_kind_check", t.kind, contentKinds),
  ],
);

export const quizSession = pgTable(
  "quiz_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    kind: text("kind", { enum: quizKinds }).notNull(),
    day: date("day").notNull(),
    mode: text("mode", { enum: modes }).notNull(),
    required: integer("required").notNull(), // questions needed to finish the day's set
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    unique("quiz_session_user_kind_day").on(t.userId, t.kind, t.day),
    oneOf("quiz_session_kind_check", t.kind, quizKinds),
    oneOf("quiz_session_mode_check", t.mode, modes),
  ],
);

export const sessionItem = pgTable(
  "session_item",
  {
    sessionId: uuid("session_id")
      .notNull()
      .references(() => quizSession.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    questionId: questionId(),
    options: text("options").array(), // shuffled order as shown; null for open prompts
    // The user has seen the answer before answering, so it never counts for the leaderboard.
    revealedAt: timestamp("revealed_at", { withTimezone: true }),
    // When the question first left the server, to notice answers that nobody could give so fast.
    shownAt: timestamp("shown_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.sessionId, t.position] }),
    unique("session_item_question").on(t.sessionId, t.questionId),
  ],
);

export const answer = pgTable(
  "answer",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    userId: userId(),
    sessionId: uuid("session_id").references(() => quizSession.id, {
      onDelete: "set null",
    }),
    questionId: questionId(),
    isCorrect: boolean("is_correct").notNull(),
    points: integer("points").notNull(),
    ranked: boolean("ranked").notNull(), // counts for the leaderboard
    answeredAt: timestamp("answered_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("answer_session_question").on(t.sessionId, t.questionId), // a double click cannot score twice
    check("answer_points_check", sql`${t.points} >= 0`),
    uniqueIndex("answer_ranked_once")
      .on(t.userId, t.questionId)
      .where(sql`ranked`),
    index("answer_user").on(t.userId), // for deleting an account and for a guest who registers
    // INCLUDE (user_id, points) is added by hand in the migration.
    index("answer_ranked_time").on(t.answeredAt).where(sql`ranked`),
  ],
);

export const reviewCard = pgTable(
  "review_card",
  {
    userId: userId(),
    questionId: questionId(),
    box: integer("box").notNull(),
    dueOn: date("due_on"),
    rightCount: integer("right_count").notNull().default(0),
    wrongCount: integer("wrong_count").notNull().default(0),
    lastOn: date("last_on").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.questionId] }),
    index("review_card_due").on(t.userId, t.dueOn),
  ],
);

export const dailyProgress = pgTable(
  "daily_progress",
  {
    userId: userId(),
    day: date("day").notNull(),
    answered: integer("answered").notNull().default(0),
    correct: integer("correct").notNull().default(0),
    points: integer("points").notNull().default(0),
    reviewDone: boolean("review_done").notNull().default(false),
    mixDone: boolean("mix_done").notNull().default(false),
    // Everything there was to do is done, although not every part had something. Five finished parts need no mark.
    isFull: boolean("is_full").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** A design question that a user works through phase by phase. No points, no part of the day. */
export const practice = pgTable(
  "practice",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    questionId: questionId(),
    sourceHash: text("source_hash").notNull(), // the version of the question
    phases: jsonb("phases").$type<PhaseStates>().notNull().default({}),
    day: date("day").notNull(), // the user's local date at the start
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("practice_user").on(t.userId),
    // Two tabs cannot start the same practice twice.
    uniqueIndex("practice_open_once")
      .on(t.userId, t.questionId)
      .where(sql`finished_at is null`),
  ],
);

/** What a user says is wrong with a question. A second report of the same question replaces the first. */
export const questionReport = pgTable(
  "question_report",
  {
    userId: userId(),
    questionId: questionId(),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.questionId] })],
);
