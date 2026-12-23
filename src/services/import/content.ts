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
import { idsOf, type Tx } from "./ids";
import { compare, ImportReport } from "./report";

/** One exported JSON file; the name has no folder and no extension. */
export type Document = { name: string; data: unknown };

export type ContentExport = {
  syllabus: Document[];
  tutorials: Document[];
  packs: Document[];
  code: Document[];
  arch: Document[];
};

const startOfDay = (day: string) => new Date(`${day}T00:00:00Z`);
const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

/** Stored items that are not on the list any more, in their old order. */
const droppedFrom = <T extends { id: string; position: number }>(stored: T[], listed: { id: string }[]) => {
  const ids = new Set(listed.map((row) => row.id));
  return stored.filter((row) => !ids.has(row.id)).sort((a, b) => a.position - b.position);
};

/** Refuses an id that was already used. Call it last, so that a rejected item does not use up its id. */
function onlyOnce() {
  const seen = new Set<string>();
  return (id: string) => {
    if (seen.has(id)) throw new Error("this id occurs twice in the export");
    seen.add(id);
  };
}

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
  const checkId = onlyOnce();

  for (const { name, data } of files) {
    const syllabus = report.attempt("track", name, () => {
      const parsed = syllabusSchema.parse(data);
      checkId(parsed.track);
      return parsed;
    });
    if (!syllabus) continue;

    const id = syllabus.track;
    const known = trackOrder.indexOf(id);
    const row = { id, title: syllabus.title, position: known < 0 ? trackOrder.length : known };
    const stored = tracks.get(id);
    const change = compare(stored, row);
    if (change === "created") await tx.insert(track).values(row);
    else if (change === "updated") await tx.update(track).set(row).where(eq(track.id, id));
    report.add("track", id, change);

    const listed = syllabus.topics.map((t, position) => ({
      id: makeTopicId(id, t.n),
      trackId: id,
      position,
      title: t.title,
      focus: t.focus,
      level: t.level,
      quizTags: t.quiz,
    }));
    // A topic that left the syllabus stays, behind the others: content may belong to it.
    const dropped = droppedFrom([...topics.values()].filter((t) => t.trackId === id), listed);
    const rows = [...listed, ...dropped.map((t, i) => ({ ...t, position: listed.length + i }))];
    // Positions are unique: free the old ones before topics trade places.
    const moved = rows.filter((r) => topics.has(r.id) && topics.get(r.id)!.position !== r.position);
    if (moved.length)
      await tx
        .update(topic)
        .set({ position: sql`-1 - ${topic.position}` })
        .where(inArray(topic.id, moved.map((r) => r.id)));
    for (const row of rows) {
      const stored = topics.get(row.id);
      const change = compare(stored, row);
      if (change === "created") await tx.insert(topic).values(row);
      else if (change === "updated") await tx.update(topic).set(row).where(eq(topic.id, row.id));
      report.add("topic", row.id, change);
    }
  }
}

async function importTutorials(tx: Tx, files: Document[], report: ImportReport) {
  const topics = await idsOf(tx, topic);
  const tutorials = byId(await tx.select().from(tutorial));
  const checkId = onlyOnce();

  for (const { name, data } of files) {
    const parsed = report.attempt("tutorial", name, () => {
      const parsed = toTutorial(data);
      if (!topics.has(parsed.topicId)) throw new Error(`topic ${parsed.topicId} does not exist`);
      checkId(parsed.id);
      return parsed;
    });
    if (!parsed) continue;

    const { added, ...row } = parsed;
    const stored = tutorials.get(row.id);
    const change = compare(stored, row);
    if (change === "created") await tx.insert(tutorial).values({ ...row, createdAt: startOfDay(added) });
    else if (change === "updated")
      await tx.update(tutorial).set(row).where(eq(tutorial.id, row.id));
    report.add("tutorial", row.id, change);
  }
}

async function importQuestions(tx: Tx, files: Document[], report: ImportReport) {
  const tracks = await idsOf(tx, track);
  const topics = await idsOf(tx, topic);
  const tutorials = await idsOf(tx, tutorial);
  const existing = await tx.select().from(question);
  const questions = byId(existing);
  const idByHash = new Map(existing.map((q) => [q.promptHash, q.id]));
  const checkId = onlyOnce();

  for (const { name, data } of files) {
    const pack = report.attempt("pack", name, () => packSchema.parse(data));
    if (!pack) continue;

    for (const [index, raw] of pack.questions.entries()) {
      const label = idOf(raw) ?? `${name}, question ${index + 1}`;
      const row = report.attempt("question", label, () => {
        const row = toQuestion(raw);
        if (!tracks.has(row.trackId)) throw new Error(`track ${row.trackId} does not exist`);
        if (!topics.has(row.topicId)) throw new Error(`topic ${row.topicId} does not exist`);
        if (row.tutorialId && !tutorials.has(row.tutorialId))
          throw new Error(`tutorial ${row.tutorialId} does not exist`);
        const twin = idByHash.get(row.promptHash);
        if (twin && twin !== row.id) throw new Error(`same text as question ${twin}`);
        checkId(row.id);
        return row;
      });
      if (!row) continue;

      const stored = questions.get(row.id);
      const change = compare(stored, row);
      if (change === "created")
        await tx.insert(question).values({ ...row, createdAt: startOfDay(pack.added) });
      else if (change === "updated")
        await tx.update(question).set(row).where(eq(question.id, row.id));
      if (stored) idByHash.delete(stored.promptHash);
      idByHash.set(row.promptHash, row.id);
      report.add("question", row.id, change);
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
  if (!plan) {
    if (files.length) report.add(kind, "plan", "rejected", `missing, so ${files.length} written lesson(s) were left out`);
    return;
  }
  const planned = report.attempt(kind, "plan", () => planSchema.parse(plan.data).items);
  if (!planned) return;
  const checkPlannedId = onlyOnce();
  const items = planned.filter((item) =>
    report.attempt(kind, item.id, () => {
      checkPlannedId(item.id);
      return true;
    }),
  );

  const written = new Map<string, ReturnType<typeof toLesson>>();
  const checkId = onlyOnce();
  for (const { name, data } of files) {
    if (name === "plan") continue;
    const parsed = report.attempt(kind, name, () => {
      const parsed = toLesson(kind, data);
      if (!items.some((item) => item.id === parsed.id)) throw new Error("not in the plan");
      checkId(parsed.id);
      return parsed;
    });
    if (parsed) written.set(parsed.id, parsed);
  }

  const lessons = byId(await tx.select().from(lesson).where(eq(lesson.kind, kind)));
  const perTrack = new Map<string, number>();
  const nextPosition = (track: string) => {
    const position = perTrack.get(track) ?? 0;
    perTrack.set(track, position + 1);
    return position;
  };
  const listed = items.map((item) => ({
    id: item.id,
    kind,
    track: item.track,
    category: item.kind ?? null,
    position: nextPosition(item.track),
    title: item.title,
    focus: item.focus,
    level: item.level,
  }));
  // A lesson that left the plan stays, behind the others: it may be finished already.
  const dropped = droppedFrom([...lessons.values()], listed);
  const rows = [...listed, ...dropped.map((l) => ({ ...l, position: nextPosition(l.track) }))];

  const moved = rows.filter((r) => {
    const stored = lessons.get(r.id);
    return stored && (stored.position !== r.position || stored.track !== r.track);
  });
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
    const change = compare(stored, row);
    if (change === "created") await tx.insert(lesson).values({ ...row, ...live });
    else if (change === "updated")
      await tx.update(lesson).set({ ...row, ...live }).where(eq(lesson.id, row.id));
    report.add(kind, row.id, change);
  }
}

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
