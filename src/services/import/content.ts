import { and, eq, inArray, sql } from "drizzle-orm";

import { makeTopicId, syllabusSchema } from "@/content/syllabus";
import type { Database } from "@/db/client";
import { contentImport, lesson, question, topic, track, tutorial } from "@/db/schema";

import {
  packSchema,
  planSchema,
  toLesson,
  toQuestion,
  toTutorial,
  trackOrder,
} from "./artifact";
import { ImportReport, sameValues } from "./report";

/** One exported JSON file; the name has no folder and no extension. */
export type Document = { name: string; data: unknown };

export type ContentExport = {
  syllabus: Document[];
  tutorials: Document[];
  packs: Document[];
  code: Document[];
  arch: Document[];
};

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

const startOfDay = (day: string) => new Date(`${day}T00:00:00Z`);
const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

/**
 * Loads the shared content. Safe to run repeatedly: the same export changes
 * nothing, and status and creation date of existing items are kept.
 */
export async function importContent(db: Database, files: ContentExport) {
  const report = new ImportReport();
  await db.transaction(async (tx) => {
    await importSyllabus(tx, files.syllabus, report);
    await importTutorials(tx, files.tutorials, report);
    await importQuestions(tx, files.packs, report);
    await importLessons(tx, "code", files.code, report);
    await importLessons(tx, "design", files.arch, report);
    await log(tx, report);
  });
  return report;
}

async function importSyllabus(tx: Tx, files: Document[], report: ImportReport) {
  const tracks = byId(await tx.select().from(track));
  const topics = byId(await tx.select().from(topic));

  for (const { name, data } of files) {
    const syllabus = report.attempt("track", name, () => syllabusSchema.parse(data));
    if (!syllabus) continue;

    const id = syllabus.track;
    const known = trackOrder.indexOf(id);
    const row = { id, title: syllabus.title, position: known < 0 ? trackOrder.length : known };
    const stored = tracks.get(id);
    if (!stored) await tx.insert(track).values(row);
    else if (!sameValues(stored, row)) await tx.update(track).set(row).where(eq(track.id, id));
    report.add("track", id, result(stored, row));

    const rows = syllabus.topics.map((t, position) => ({
      id: makeTopicId(id, t.n),
      trackId: id,
      position,
      title: t.title,
      focus: t.focus,
      level: t.level,
      quizTags: t.quiz,
    }));
    // Positions are unique: free the old ones before topics trade places.
    const moved = rows.filter((r) => topics.has(r.id) && topics.get(r.id)!.position !== r.position);
    if (moved.length)
      await tx
        .update(topic)
        .set({ position: sql`-1 - ${topic.position}` })
        .where(inArray(topic.id, moved.map((r) => r.id)));
    for (const row of rows) {
      const stored = topics.get(row.id);
      if (!stored) await tx.insert(topic).values(row);
      else if (!sameValues(stored, row)) await tx.update(topic).set(row).where(eq(topic.id, row.id));
      report.add("topic", row.id, result(stored, row));
    }
  }
}

async function importTutorials(tx: Tx, files: Document[], report: ImportReport) {
  const topics = new Set((await tx.select({ id: topic.id }).from(topic)).map((t) => t.id));
  const tutorials = byId(await tx.select().from(tutorial));

  for (const { name, data } of files) {
    const parsed = report.attempt("tutorial", name, () => {
      const parsed = toTutorial(data);
      if (!topics.has(parsed.topicId)) throw new Error(`topic ${parsed.topicId} does not exist`);
      return parsed;
    });
    if (!parsed) continue;

    const { added, ...row } = parsed;
    const stored = tutorials.get(row.id);
    if (!stored) await tx.insert(tutorial).values({ ...row, createdAt: startOfDay(added) });
    else if (!sameValues(stored, row))
      await tx.update(tutorial).set(row).where(eq(tutorial.id, row.id));
    report.add("tutorial", row.id, result(stored, row));
  }
}

async function importQuestions(tx: Tx, files: Document[], report: ImportReport) {
  const tracks = new Set((await tx.select({ id: track.id }).from(track)).map((t) => t.id));
  const topics = new Set((await tx.select({ id: topic.id }).from(topic)).map((t) => t.id));
  const tutorials = new Set((await tx.select({ id: tutorial.id }).from(tutorial)).map((t) => t.id));
  const existing = await tx.select().from(question);
  const questions = byId(existing);
  const idByHash = new Map(existing.map((q) => [q.promptHash, q.id]));
  const seen = new Set<string>();

  for (const { name, data } of files) {
    const pack = report.attempt("pack", name, () => packSchema.parse(data));
    if (!pack) continue;

    for (const [index, raw] of pack.questions.entries()) {
      const label = idOf(raw) ?? `${name}, question ${index + 1}`;
      const row = report.attempt("question", label, () => {
        const row = toQuestion(raw);
        if (seen.has(row.id)) throw new Error("this id occurs twice in the export");
        if (!tracks.has(row.trackId)) throw new Error(`track ${row.trackId} does not exist`);
        if (!topics.has(row.topicId)) throw new Error(`topic ${row.topicId} does not exist`);
        if (row.tutorialId && !tutorials.has(row.tutorialId))
          throw new Error(`tutorial ${row.tutorialId} does not exist`);
        const twin = idByHash.get(row.promptHash);
        if (twin && twin !== row.id) throw new Error(`same text as question ${twin}`);
        return row;
      });
      if (!row) continue;

      seen.add(row.id);
      const stored = questions.get(row.id);
      if (!stored)
        await tx.insert(question).values({ ...row, createdAt: startOfDay(pack.added) });
      else if (!sameValues(stored, row))
        await tx.update(question).set(row).where(eq(question.id, row.id));
      if (stored) idByHash.delete(stored.promptHash);
      idByHash.set(row.promptHash, row.id);
      report.add("question", row.id, result(stored, row));
    }
  }
}

async function importLessons(
  tx: Tx,
  kind: "code" | "design",
  files: Document[],
  report: ImportReport,
) {
  const plan = files.find((file) => file.name === "plan");
  if (!plan) return;
  const items = report.attempt(kind, "plan", () => planSchema.parse(plan.data).items);
  if (!items) return;

  const written = new Map<string, ReturnType<typeof toLesson>>();
  for (const { name, data } of files) {
    if (name === "plan") continue;
    const parsed = report.attempt(kind, name, () => {
      const parsed = toLesson(kind, data);
      if (!items.some((item) => item.id === parsed.id)) throw new Error("not in the plan");
      return parsed;
    });
    if (parsed) written.set(parsed.id, parsed);
  }

  const lessons = byId(await tx.select().from(lesson).where(eq(lesson.kind, kind)));
  const perTrack = new Map<string, number>();
  const rows = items.map((item) => {
    const position = perTrack.get(item.track) ?? 0;
    perTrack.set(item.track, position + 1);
    return {
      id: item.id,
      kind,
      track: item.track,
      category: item.kind ?? null,
      position,
      title: item.title,
      focus: item.focus,
      level: item.level,
    };
  });

  const moved = rows.filter((r) => lessons.has(r.id) && lessons.get(r.id)!.position !== r.position);
  if (moved.length)
    await tx
      .update(lesson)
      .set({ position: sql`-1 - ${lesson.position}` })
      .where(and(eq(lesson.kind, kind), inArray(lesson.id, moved.map((r) => r.id))));

  for (const planned of rows) {
    const stored = lessons.get(planned.id);
    const text = written.get(planned.id);
    const row = text ? { ...planned, minutes: text.minutes, body: text.body } : planned;
    // A lesson goes live when its text arrives. Later status changes are kept.
    const goesLive = text && (!stored || stored.status === "planned");
    const live = goesLive
      ? { status: "live" as const, createdAt: startOfDay(text.added) }
      : undefined;
    if (!stored) await tx.insert(lesson).values({ ...row, ...live });
    else if (!sameValues(stored, row))
      await tx.update(lesson).set({ ...row, ...live }).where(eq(lesson.id, row.id));
    report.add(kind, row.id, result(stored, row));
  }
}

const result = (stored: object | undefined, row: object) =>
  !stored ? "created" : sameValues(stored, row) ? "unchanged" : "updated";

function idOf(raw: unknown) {
  if (typeof raw === "object" && raw && "id" in raw && typeof raw.id === "string") return raw.id;
}

/** Keeps a trace of changes. Unchanged items are left out: a repeat writes nothing. */
async function log(tx: Tx, report: ImportReport) {
  const known = new Set(
    (await tx.select().from(contentImport).where(eq(contentImport.result, "rejected"))).map(
      (row) => `${row.tool}\n${row.contentId}\n${row.detail}`,
    ),
  );
  const rows = report.items
    .filter((item) => item.result !== "unchanged")
    .map(({ type, id, result, detail }) => ({ tool: `import:${type}`, contentId: id, result, detail }))
    .filter((r) => r.result !== "rejected" || !known.has(`${r.tool}\n${r.contentId}\n${r.detail}`));
  if (rows.length) await tx.insert(contentImport).values(rows);
}
