import { eq, sql } from "drizzle-orm";

import { codeLessonSchema, designLessonSchema } from "@/content/lesson";
import { parseQuestion } from "@/content/question";
import { parseTutorialId, tutorialSchema } from "@/content/tutorial";
import { getDb, type Database } from "@/db/client";
import { contentImport, lesson, question, topic, tutorial } from "@/db/schema";

import { idOf } from "./import/content";
import { idsOf, type Tx } from "./import/ids";
import { loadKnownQuestions } from "./import/known-questions";
import { compare, ImportReport, type ItemResult } from "./import/report";
import type { LessonKind } from "./learning";

/**
 * Content written from outside, one item at a time or in small groups. The
 * input is unchecked: whatever is wrong with an item becomes its `detail`.
 */

type Options = { replace?: boolean };

/** Runs one save after the other, and keeps a line for every item. */
function write(db: Database, tool: string, change: (tx: Tx, report: ImportReport) => Promise<void>): Promise<ItemResult[]> {
  return db.transaction(async (tx) => {
    // Two at once could both find an id or a text unused.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('content'))`);
    const report = new ImportReport();
    await change(tx, report);
    if (report.items.length)
      await tx
        .insert(contentImport)
        .values(report.items.map(({ id, result, detail }) => ({ tool, contentId: id, result, detail })));
    return report.items;
  });
}

/** Nothing is overwritten by accident, for example when two runs use the same id. */
function decide(stored: object | undefined, next: { id: string }, { replace }: Options) {
  const change = compare(stored, next);
  if (change === "updated" && !replace)
    throw new Error(`${next.id} already exists with other content; use a new id, or replace: true to change it`);
  return change;
}

const hidden = (status: string | undefined) => (status === "retired" ? "this item is hidden and stays so" : "");

export const saveQuestions = (items: unknown[], options: Options = {}, db: Database = getDb()) =>
  write(db, "save_questions", async (tx, report) => {
    const known = await loadKnownQuestions(tx);
    const seen = new Set<string>();
    for (const [index, raw] of items.entries()) {
      const saved = report.attempt("question", idOf(raw) ?? `question ${index + 1}`, () => {
        const row = parseQuestion(raw);
        known.check(row);
        const change = decide(known.questions.get(row.id), row, options);
        if (seen.has(row.id)) throw new Error("this id occurs twice in this call");
        seen.add(row.id);
        return { row, change };
      });
      if (!saved) continue;
      const { row, change } = saved;
      if (change === "created") await tx.insert(question).values(row);
      else if (change === "updated") await tx.update(question).set(row).where(eq(question.id, row.id));
      known.remember(row);
      report.add("question", row.id, change);
    }
  });

export const saveTutorial = (raw: unknown, options: Options = {}, db: Database = getDb()) =>
  write(db, "save_tutorial", async (tx, report) => {
    const topics = await idsOf(tx, topic);
    const stored = new Map((await tx.select().from(tutorial)).map((t) => [t.id, t]));
    const saved = report.attempt("tutorial", idOf(raw) ?? "tutorial", () => {
      const parsed = tutorialSchema.parse(raw);
      const row = { ...parsed, ...parseTutorialId(parsed.id) };
      if (!topics.has(row.topicId)) throw new Error(`topic ${row.topicId} does not exist`);
      const before = row.part === 2 ? row.topicId : `${row.topicId}-p${row.part - 1}`;
      if (row.part > 1 && !stored.has(before)) throw new Error(`write ${before} first`);
      return { row, change: decide(stored.get(row.id), row, options) };
    });
    if (!saved) return;
    const { row, change } = saved;
    if (change === "created") await tx.insert(tutorial).values(row);
    else if (change === "updated") await tx.update(tutorial).set(row).where(eq(tutorial.id, row.id));
    report.add("tutorial", row.id, change, hidden(stored.get(row.id)?.status));
  });

/** Title, level and place come from the plan; only a planned lesson can be written. */
export const saveLesson = (kind: LessonKind, raw: unknown, options: Options = {}, db: Database = getDb()) =>
  write(db, kind === "code" ? "save_code_example" : "save_system_design", async (tx, report) => {
    const planned = new Map((await tx.select().from(lesson).where(eq(lesson.kind, kind))).map((l) => [l.id, l]));
    const saved = report.attempt(kind, idOf(raw) ?? "lesson", () => {
      const row = (kind === "code" ? codeLessonSchema : designLessonSchema).parse(raw);
      const stored = planned.get(row.id);
      if (!stored) throw new Error(`${row.id} is not in the plan; get_content_status lists the ids`);
      const isNew = stored.status === "planned";
      return { row, stored, isNew, change: isNew ? ("created" as const) : decide(stored, row, options) };
    });
    if (!saved) return;
    const { row, stored, isNew, change } = saved;
    if (change !== "unchanged")
      await tx
        .update(lesson)
        .set({ ...row, ...(isNew && { status: "live" as const, createdAt: new Date() }) })
        .where(eq(lesson.id, row.id));
    report.add(kind, row.id, change, hidden(stored.status));
  });

const tables = { question, tutorial, code: lesson, design: lesson };
export type RetirableType = keyof typeof tables;

/** Hides an item. It is never deleted: progress refers to it. */
export const retireContent = (type: RetirableType, id: string, reason: string, db: Database = getDb()) =>
  write(db, "retire_content", async (tx, report) => {
    const table = tables[type];
    const [stored] = await tx.select().from(table).where(eq(table.id, id));
    const exists = stored && stored.status !== "planned" && (!("kind" in stored) || stored.kind === type);
    if (!exists) return report.add(type, id, "rejected", `there is no ${type} with this id`);
    if (stored.status === "retired") return report.add(type, id, "unchanged", "was hidden before");
    await tx.update(table).set({ status: "retired" }).where(eq(table.id, id));
    report.add(type, id, "updated", `hidden: ${reason}`);
  });
