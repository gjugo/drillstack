import { and, eq, inArray } from "drizzle-orm";

import type { ContentType } from "@/config/settings";
import { explanationSchema, makeExplanationId } from "@/content/explanation";
import { codeLessonSchema, designLessonSchema } from "@/content/lesson";
import { printable } from "@/content/common";
import { parseQuestion } from "@/content/question";
import { makeTutorialId, parseTutorialId, tutorialSchema } from "@/content/tutorial";
import { getDb, type Database } from "@/db/client";
import { contentImport, explanation, lesson, question, topic, tutorial } from "@/db/schema";
import { designVariants } from "@/domain/explanations";

import { getSources } from "./explanations";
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

/** A readable name for an item that was not checked yet. */
function explanationIdOf(raw: unknown) {
  const id = idOf(raw);
  const { type, variant } = (raw ?? {}) as { type?: unknown; variant?: unknown };
  const name = id && makeExplanationId(String(type), id, String(variant));
  return printable.safeParse(name).data;
}

/**
 * Each text belongs to one version of its item. When the item was corrected,
 * the old text counts as missing and is replaced without asking.
 */
export const saveExplanations = (items: unknown[], options: Options = {}, db: Database = getDb()) =>
  write(db, saveTools.explanation, "explanation", async (tx, report) => {
    const checkId = onlyOnce("this call");
    for (const [index, raw] of items.entries()) {
      const label = explanationIdOf(raw) ?? `explanation ${index + 1}`;
      const parsed = report.attempt(label, () => explanationSchema.parse(raw));
      if (!parsed) continue;
      const { type: contentType, id: contentId, variant, sourceHash, body } = parsed;
      const row = { id: makeExplanationId(contentType, contentId, variant), contentType, contentId, variant, sourceHash, body };
      const [source] = await getSources(tx, { type: contentType, id: contentId });
      const [stored] = await tx.select().from(explanation).where(eq(explanation.id, row.id));
      const saved = report.attempt(row.id, () => {
        if (!source) throw new Error(`there is no ${contentType} ${contentId} that readers can see`);
        if (source.sourceHash !== sourceHash)
          throw new Error("this item has another version now; read it again with get_content");
        if (designVariants.includes(variant) && !source.needed.includes(variant))
          throw new Error(`only open system design questions have the variant ${variant}`);
        if ("steps" in body) checkSteps(body.steps, source.steps ?? []);
        const decision = decide(stored?.sourceHash === sourceHash ? stored : undefined, row, options);
        checkId(row.id);
        return decision;
      });
      if (!saved) continue;
      const { change, status, detail } = saved;
      const values = { ...row, status, ...(change === "created" && { createdAt: new Date() }) };
      if (change !== "unchanged")
        await tx.insert(explanation).values(values).onConflictDoUpdate({ target: explanation.id, set: values });
      report.add(row.id, change, detail);
    }
  });

function checkSteps(steps: { title: string }[], titles: string[]) {
  if (steps.length !== titles.length) throw new Error(`the item has ${titles.length} steps, not ${steps.length}`);
  const wrong = titles.findIndex((title, i) => steps[i].title !== title);
  if (wrong >= 0) throw new Error(`step ${wrong + 1} is "${titles[wrong]}", not "${steps[wrong].title}"`);
}

const tables = { question, tutorial, code: lesson, design: lesson, explanation } satisfies Record<ContentType, unknown>;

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
