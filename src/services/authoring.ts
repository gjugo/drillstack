import { and, eq, inArray } from "drizzle-orm";

import type { ContentType } from "@/config/settings";
import { codeLessonSchema, designLessonSchema } from "@/content/lesson";
import { parseQuestion } from "@/content/question";
import { makeTutorialId, parseTutorialId, tutorialSchema } from "@/content/tutorial";
import { getDb, type Database } from "@/db/client";
import { contentImport, lesson, question, topic, tutorial } from "@/db/schema";

import { changeContent } from "./import/change";
import { saveTools } from "./import/edited";
import { idOf, idsOf, onlyOnce, type Tx } from "./import/ids";
import { loadKnownQuestions } from "./import/known-questions";
import { compare, type ItemResult, type Result } from "./import/report";
import type { LessonKind } from "./learning";
import { resolveReports } from "./reports";

/**
 * Content written from outside, one item at a time or in small groups. The
 * input is unchecked: whatever is wrong with an item becomes its `detail`.
 */

type Options = {
  replace?: boolean;
  /** Keep it from readers until an admin releases it. */
  asDraft?: boolean;
};
export type SavedItem = ItemResult & { type: ContentType };

/** An `ImportReport` for items of one type. */
type Report = {
  add: (id: string, result: Result, detail?: string) => void;
  attempt: <T>(id: string, convert: () => T) => T | undefined;
};

/** What the changes of one tool did, with a line in the database for every item. */
async function write(
  db: Database,
  tool: string,
  type: ContentType,
  change: (tx: Tx, report: Report) => Promise<void>,
): Promise<SavedItem[]> {
  const { items } = await changeContent(db, async (tx, report) => {
    await change(tx, {
      add: (id, result, detail) => report.add(type, id, result, detail),
      attempt: (id, convert) => report.attempt(type, id, convert),
    });
    if (report.items.length)
      await tx
        .insert(contentImport)
        .values(report.items.map(({ id, result, detail }) => ({ tool, contentId: id, result, detail })));
  });
  return items.map((item) => ({ ...item, type }));
}

const draftNote = "a draft; readers see it after an admin has released it";

/**
 * Nothing is overwritten by accident, for example when two runs use the same
 * id. With drafts switched on, a corrected item has to be released again:
 * nobody has read the new text yet.
 */
function decide<S extends string>(stored: { status: S } | undefined, next: { id: string }, { replace, asDraft }: Options) {
  const change = compare(stored, next);
  if (change === "updated" && !replace)
    throw new Error(`${next.id} already exists with other content; use a new id, or replace: true to change it`);
  if (stored?.status === "retired") return { change, status: stored.status, detail: "this item is hidden and stays so" };
  const status: S | "live" | "draft" = asDraft && change !== "unchanged" ? "draft" : (stored?.status ?? "live");
  return { change, status, detail: status === "draft" ? draftNote : "" };
}

export const saveQuestions = (items: unknown[], options: Options = {}, db: Database = getDb()) =>
  write(db, saveTools.question, "question", async (tx, report) => {
    const known = await loadKnownQuestions(tx, items.flatMap((raw) => idOf(raw) ?? []));
    const checkId = onlyOnce("this call");
    for (const [index, raw] of items.entries()) {
      const saved = report.attempt(idOf(raw) ?? `question ${index + 1}`, () => {
        const row = parseQuestion(raw);
        known.check(row);
        const decision = decide(known.questions.get(row.id), row, options);
        checkId(row.id);
        return { row, ...decision };
      });
      if (!saved) continue;
      const { row, change, status, detail } = saved;
      if (change === "created") await tx.insert(question).values({ ...row, status });
      else if (change === "updated") await tx.update(question).set({ ...row, status }).where(eq(question.id, row.id));
      known.remember(row);
      report.add(row.id, change, detail);
    }
  });

export const saveTutorial = (raw: unknown, options: Options = {}, db: Database = getDb()) =>
  write(db, saveTools.tutorial, "tutorial", async (tx, report) => {
    const id = idOf(raw) ?? "";
    const topics = await idsOf(tx, topic);
    const tutorials = await idsOf(tx, tutorial);
    const [stored] = await tx.select().from(tutorial).where(eq(tutorial.id, id));
    const saved = report.attempt(id || "tutorial", () => {
      const parsed = tutorialSchema.parse(raw);
      const { topicId, part } = parseTutorialId(parsed.id);
      if (!topics.has(topicId)) throw new Error(`topic ${topicId} does not exist`);
      const before = makeTutorialId(topicId, part - 1);
      if (part > 1 && !tutorials.has(before)) throw new Error(`write ${before} first`);
      const row = { ...parsed, topicId, part };
      return { row, ...decide(stored, row, options) };
    });
    if (!saved) return;
    const { row, change, status, detail } = saved;
    if (change === "created") await tx.insert(tutorial).values({ ...row, status });
    else if (change === "updated") await tx.update(tutorial).set({ ...row, status }).where(eq(tutorial.id, id));
    report.add(id, change, detail);
  });

/** Title, level and place come from the plan; only a planned lesson can be written. */
export const saveLesson = (kind: LessonKind, raw: unknown, options: Options = {}, db: Database = getDb()) =>
  write(db, saveTools[kind], kind, async (tx, report) => {
    const id = idOf(raw) ?? "";
    const [stored] = await tx.select().from(lesson).where(and(eq(lesson.kind, kind), eq(lesson.id, id)));
    const saved = report.attempt(id || "lesson", () => {
      const row = (kind === "code" ? codeLessonSchema : designLessonSchema).parse(raw);
      if (!stored) throw new Error(`${row.id} is not in the plan; get_content_status lists the ids`);
      return { row, ...decide(stored.status === "planned" ? undefined : stored, row, options) };
    });
    if (!saved) return;
    const { row, change, status, detail } = saved;
    if (change !== "unchanged")
      await tx
        .update(lesson)
        .set({ ...row, status, ...(change === "created" && { createdAt: new Date() }) })
        .where(eq(lesson.id, id));
    report.add(id, change, detail);
  });

const tables = { question, tutorial, code: lesson, design: lesson } satisfies Record<ContentType, unknown>;

/** Shows drafts to everyone. */
export const releaseContent = (type: ContentType, ids: string[], db: Database = getDb()) =>
  write(db, "admin", type, async (tx, report) => {
    const table = tables[type];
    const isOfType = "kind" in table ? eq(table.kind, type as LessonKind) : undefined;
    const rows = await tx
      .update(table)
      .set({ status: "live" })
      .where(and(inArray(table.id, ids), eq(table.status, "draft"), isOfType))
      .returning({ id: table.id });
    const released = new Set(rows.map((row) => row.id));
    for (const id of new Set(ids)) {
      if (released.has(id)) report.add(id, "updated", "released");
      else report.add(id, "unchanged", "is not a draft");
    }
  });

type Retire = { reason: string; /** Who did it, for the log. */ tool?: string };

/** Hides an item and closes its reports. It is never deleted: progress refers to it. */
export const retireContent = (type: ContentType, id: string, { reason, tool = "retire_content" }: Retire, db: Database = getDb()) =>
  write(db, tool, type, async (tx, report) => {
    const table = tables[type];
    const [stored] = await tx.select().from(table).where(eq(table.id, id));
    const exists = stored && stored.status !== "planned" && (!("kind" in stored) || stored.kind === type);
    if (!exists) return report.add(id, "rejected", `there is no ${type} with this id`);
    if (type === "question") await resolveReports(id, tx);
    if (stored.status === "retired") return report.add(id, "unchanged", "was hidden before");
    await tx.update(table).set({ status: "retired" }).where(eq(table.id, id));
    report.add(id, "updated", `hidden: ${reason}`);
  });
