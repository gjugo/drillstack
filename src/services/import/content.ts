import { and, eq, inArray, sql } from "drizzle-orm";

import { makeTopicId, syllabusSchema } from "@/content/syllabus";
import { makeExplanationId, makeSourceKey } from "@/content/explanation";
import type { Database } from "@/db/client";
import { contentImport, explanation, lesson, question, topic, track, tutorial } from "@/db/schema";

import {
  packSchema,
  planSchema,
  toLesson,
  toQuestion,
  toTutorial,
  toWalkthrough,
  trackOrder,
} from "./artifact";
import { getSources } from "../explanations";
import { changeContent } from "./change";
import { loadEdited } from "./edited";
import { byId, idOf, idsOf, onlyOnce, type Tx } from "./ids";
import { loadKnownQuestions } from "./known-questions";
import { compare, type ImportReport } from "./report";

/** One exported JSON file; the name has no folder and no extension. */
export type Document = { name: string; data: unknown };

export type ContentExport = {
  syllabus: Document[];
  tutorials: Document[];
  packs: Document[];
  code: Document[];
  arch: Document[];
  walks: Document[];
};

type IsEdited = Awaited<ReturnType<typeof loadEdited>>;

const startOfDay = (day: string) => new Date(`${day}T00:00:00Z`);

/** Stored items that are not on the list any more, in their old order. */
const droppedFrom = <T extends { id: string; position: number }>(stored: T[], listed: { id: string }[]) => {
  const ids = new Set(listed.map((row) => row.id));
  return stored.filter((row) => !ids.has(row.id)).sort((a, b) => a.position - b.position);
};

/**
 * Loads the shared content. Safe to run repeatedly: the same export changes
 * nothing, and status and creation date of existing items are kept. So is what
 * was written or corrected through the tools: `report.kept` lists it.
 */
export const importContent = (db: Database, files: ContentExport) =>
  changeContent(db, async (tx, report) => {
    await importSyllabus(tx, files.syllabus, report);
    const isEdited = await loadEdited(tx);
    await importTutorials(tx, files.tutorials, report, isEdited);
    await importQuestions(tx, files.packs, report, isEdited);
    await importLessons(tx, "code", files.code, report, isEdited);
    await importLessons(tx, "design", files.arch, report, isEdited);
    await importWalkthroughs(tx, files.walks, report, isEdited);
    await log(tx, report);
  });

async function importSyllabus(tx: Tx, files: Document[], report: ImportReport) {
  const tracks = byId(await tx.select().from(track));
  const topics = byId(await tx.select().from(topic));
  const checkId = onlyOnce("the export");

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

async function importTutorials(tx: Tx, files: Document[], report: ImportReport, isEdited: IsEdited) {
  const topics = await idsOf(tx, topic);
  const tutorials = byId(await tx.select().from(tutorial));
  const checkId = onlyOnce("the export");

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
    if (change === "updated" && isEdited("tutorial", row.id)) {
      report.keep("tutorial", row.id);
      continue;
    }
    if (change === "created") await tx.insert(tutorial).values({ ...row, createdAt: startOfDay(added) });
    else if (change === "updated")
      await tx.update(tutorial).set(row).where(eq(tutorial.id, row.id));
    report.add("tutorial", row.id, change);
  }
}

async function importQuestions(tx: Tx, files: Document[], report: ImportReport, isEdited: IsEdited) {
  const known = await loadKnownQuestions(tx);
  const checkId = onlyOnce("the export");

  for (const { name, data } of files) {
    const pack = report.attempt("pack", name, () => packSchema.parse(data));
    if (!pack) continue;

    for (const [index, raw] of pack.questions.entries()) {
      const label = idOf(raw) ?? `${name}, question ${index + 1}`;
      const row = report.attempt("question", label, () => {
        const row = toQuestion(raw);
        known.check(row);
        checkId(row.id);
        return row;
      });
      if (!row) continue;

      const stored = known.questions.get(row.id);
      const change = compare(stored, row);
      if (change === "updated" && isEdited("question", row.id)) {
        report.keep("question", row.id);
        continue;
      }
      if (change === "created")
        await tx.insert(question).values({ ...row, createdAt: startOfDay(pack.added) });
      else if (change === "updated")
        await tx.update(question).set(row).where(eq(question.id, row.id));
      known.remember(row);
      report.add("question", row.id, change);
    }
  }
}

async function importLessons(
  tx: Tx,
  kind: "code" | "design",
  files: Document[],
  report: ImportReport,
  isEdited: IsEdited,
) {
  const plan = files.find((file) => file.name === "plan");
  if (!plan) {
    if (files.length) report.add(kind, "plan", "rejected", `missing, so ${files.length} written lesson(s) were left out`);
    return;
  }
  const planned = report.attempt(kind, "plan", () => planSchema.parse(plan.data).items);
  if (!planned) return;
  const checkPlannedId = onlyOnce("the export");
  const items = planned.filter((item) =>
    report.attempt(kind, item.id, () => {
      checkPlannedId(item.id);
      return true;
    }),
  );

  const written = new Map<string, ReturnType<typeof toLesson>>();
  const checkId = onlyOnce("the export");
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
    const exported = written.get(planned.id);
    // The plan still decides title and place of a lesson whose text is kept.
    const isKept =
      exported &&
      isEdited(kind, planned.id) &&
      compare(stored, { minutes: exported.minutes, body: exported.body }) === "updated";
    if (isKept) report.keep(kind, planned.id);
    const text = isKept ? undefined : exported;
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
    if (!isKept) report.add(kind, row.id, change);
  }
}

/** They were written for the exported items, so they do not fit one that was corrected since. */
async function importWalkthroughs(tx: Tx, files: Document[], report: ImportReport, isEdited: IsEdited) {
  if (!files.length) return;
  const hashes = new Map((await getSources(tx)).map((s) => [makeSourceKey(s.type, s.id), s.sourceHash]));
  const stored = byId(await tx.select().from(explanation));
  const checkId = onlyOnce("the export");

  for (const { name, data } of files) {
    const walk = report.attempt("explanation", name, () => {
      const { type, id: contentId, ...rest } = toWalkthrough(data);
      const id = makeExplanationId(type, contentId, "walkthrough");
      checkId(id);
      return { id, type, contentId, ...rest };
    });
    if (!walk) continue;
    const { id, type: contentType, contentId, added, body } = walk;
    const sourceHash = hashes.get(makeSourceKey(contentType, contentId));
    if (!sourceHash || isEdited(contentType, contentId)) {
      report.keep("explanation", id);
      continue;
    }
    const row = { id, contentType, contentId, variant: "walkthrough" as const, sourceHash, body };
    const change = compare(stored.get(id), row);
    if (change === "updated" && isEdited("explanation", id)) {
      report.keep("explanation", id);
      continue;
    }
    if (change === "created") await tx.insert(explanation).values({ ...row, createdAt: startOfDay(added) });
    else if (change === "updated") await tx.update(explanation).set(row).where(eq(explanation.id, id));
    report.add("explanation", id, change);
  }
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
