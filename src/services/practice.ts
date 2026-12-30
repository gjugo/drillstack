import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";

import type { Guided } from "@/content/explanation";
import { getDb, type Database } from "@/db/client";
import { explanation, practice, question } from "@/db/schema";
import { isOpenDesign } from "@/domain/explanations";
import { makeReport, minutesOf, phasesOf, phaseToDo, scoredPhases, weakestPhase, type PhaseId, type PhaseState, type Point } from "@/domain/practice";
import type { QuestionLevel } from "@/domain/scoring";

import { UserError } from "./errors";
import { getTexts, hashOf } from "./explanations";
import type { Tx } from "./import/ids";
import { asUser, getToday, isGuest } from "./users";

type Practice = typeof practice.$inferSelect;

/** Nobody works longer on one phase; a tab that was left open would. */
const maxSeconds = 4 * 60 * 60;
export const guestLimit = "Guests can start one practice a day. With an account you can start as many as you like.";
const reload = "This practice has moved on, perhaps in another tab. Load the page again.";

/** A question, and its guided text if readers can see both in the present version. */
async function getGuided(db: Database, questionId: string) {
  const [found] = await db.select().from(question).where(eq(question.id, questionId));
  if (!found) return null;
  const hash = hashOf.question(found);
  // A correction can wait as a draft. Who has practised the question still gets to their notes and their report.
  if (found.status !== "live" || !isOpenDesign(found)) return { question: found, hash, guided: undefined };
  const { guided } = (await getTexts(db, "question", [{ id: found.id, hash }], ["guided"])).get(found.id)!;
  return { question: found, hash, guided };
}

/** The phase that an open practice is at, or null if it cannot go on because its question was corrected. */
const currentPhase = (own: Practice, hash: string, guided: Guided | undefined) =>
  guided && own.sourceHash === hash ? phaseToDo(guided.phases, own.phases) : null;

/** The present state of a practice. Of each phase only as much as the user has asked for. */
function progressOf(own: Practice, { phases }: Guided, id: PhaseId) {
  const ids = phasesOf(phases);
  const at = ids.indexOf(id);
  const { prompt, hints, answer, diagram } = phases[id]!;
  const { notes = "", seconds = 0, points } = own.phases[id] ?? {};
  return {
    status: "phase" as const,
    next: ids[at + 1] ?? null,
    practiceId: own.id,
    number: at + 1,
    total: ids.length,
    phase: { id, prompt, hints, notes, seconds, revealed: points ? { answer, diagram, points: points.map(({ text, level }) => ({ text, level })) } : null },
    /** What the user has decided so far, to look back at. */
    earlier: ids.slice(0, at).map((id) => ({ id, notes: own.phases[id]!.notes, answer: phases[id]!.answer })),
  };
}

const notesOf = (own: Practice) => phasesOf(own.phases).flatMap((id) => (own.phases[id]!.notes.trim() ? [{ id, notes: own.phases[id]!.notes }] : []));

/**
 * What the practice page of a question shows, or null if there is nothing to
 * practise. The open practice comes first, then the report of the last one.
 */
export async function getPractice(userId: string, questionId: string, db: Database = getDb()) {
  const isMine = and(eq(practice.userId, userId), eq(practice.questionId, questionId));
  const [found, [own]] = await Promise.all([
    getGuided(db, questionId),
    // An open one has no end yet, and nulls come first.
    db.select().from(practice).where(isMine).orderBy(desc(practice.finishedAt)).limit(1),
  ]);
  if (!found || (!found.guided && !own)) return null;
  const { question: q, hash, guided } = found;
  const about = {
    question: { id: q.id, tag: q.tag, level: q.level as QuestionLevel },
    // The writers give a task a short name; its tag has to do when there is no text.
    title: guided?.title ?? q.tag,
  };
  // Only for a question that readers can see: a correction that waits as a draft is not theirs to read.
  const withPrompt = { ...about, question: { ...about.question, prompt: q.prompt } };
  const current = own && !own.finishedAt && currentPhase(own, hash, guided);
  if (guided && current) return { ...withPrompt, ...progressOf(own, guided, current) };

  const start: Start = !guided ? "noText" : (await mayStart(db, userId, own)) ? "yes" : "guestLimit";
  if (own?.finishedAt) {
    const finished = await db.select({ phases: practice.phases }).from(practice).where(and(eq(practice.userId, userId), isNotNull(practice.finishedAt)));
    const { phases, ...report } = makeReport(scoredPhases(own.phases));
    // The answers belong to the question as it was practised.
    const answers = own.sourceHash === hash ? guided?.phases : undefined;
    return {
      ...about,
      status: "finished" as const,
      report,
      phases: phases.map((phase) => ({ ...phase, notes: own.phases[phase.id]!.notes, answer: answers?.[phase.id]?.answer })),
      weakest: weakestPhase(finished.map((p) => scoredPhases(p.phases))),
      practices: finished.length,
      start,
    };
  }
  if (own) return { ...about, status: "outdated" as const, notes: notesOf(own), start };
  return { ...withPrompt, status: "ready" as const, phases: phasesOf(guided!.phases), start };
}

/** Whether the user can start another practice of the question, and why not. */
type Start = "yes" | "guestLimit" | "noText";

export type PracticePage = NonNullable<Awaited<ReturnType<typeof getPractice>>>;

/** A guest starts one a day. An open one that no longer fits can always be replaced. */
async function mayStart(db: Database, userId: string, own: Practice | undefined) {
  if ((own && !own.finishedAt) || !(await isGuest(userId, db))) return true;
  const today = await getToday(userId, db);
  return (await db.$count(practice, and(eq(practice.userId, userId), eq(practice.day, today)))) === 0;
}

/** Starts a practice, or goes on with the open one if it still fits its question. */
export const startPractice = (userId: string, questionId: string, db: Database = getDb()) =>
  asUser(db, userId, async (tx) => {
    const found = await getGuided(tx, questionId);
    if (!found?.guided) throw new UserError("This question cannot be practised at the moment.");
    const [open] = await tx
      .select()
      .from(practice)
      .where(and(eq(practice.userId, userId), eq(practice.questionId, questionId), isNull(practice.finishedAt)));
    if (open && currentPhase(open, found.hash, found.guided)) return;
    if (!(await mayStart(tx, userId, open))) throw new UserError(guestLimit);
    if (open) await tx.delete(practice).where(eq(practice.id, open.id));
    await tx.insert(practice).values({ userId, questionId, sourceHash: found.hash, day: await getToday(userId, tx) });
  });

export type PhaseRef = { practiceId: string; phase: PhaseId };
export type Work = PhaseRef & { notes: string; seconds: number };

/**
 * Changes the phase that the user is at. `change` gets what is stored about it
 * and its text, and returns what to store, or null to leave it as it is. If the
 * practice has ended because its question was corrected, only `work` is kept,
 * and the result is false.
 */
function changePhase(
  userId: string,
  { practiceId, phase }: PhaseRef,
  db: Database,
  change: (own: PhaseState, text: NonNullable<Guided["phases"][PhaseId]>) => PhaseState | null,
  work?: Work,
) {
  return asUser(db, userId, async (tx: Tx) => {
    const [own] = await tx.select().from(practice).where(and(eq(practice.id, practiceId), eq(practice.userId, userId)));
    if (!own) throw new UserError("This practice does not exist any more. Load the page again.");
    const store = (values: Partial<Practice>) => tx.update(practice).set(values).where(eq(practice.id, practiceId));
    const before = own.phases[phase] ?? { notes: "", seconds: 0 };
    const found = await getGuided(tx, own.questionId);
    if (!found?.guided || found.hash !== own.sourceHash) {
      if (!work) return false;
      if (own.finishedAt || before.points) throw new UserError(reload);
      await store({ phases: { ...own.phases, [phase]: withWork(before, work) } });
      return false;
    }
    const text = found.guided.phases[phase];
    const isScored = before.isScored;
    if (!text || (!isScored && phaseToDo(found.guided.phases, own.phases) !== phase)) throw new UserError(reload);
    const changed = change(before, text);
    if (!changed) return true;
    const phases = { ...own.phases, [phase]: changed };
    const isLast = !phaseToDo(found.guided.phases, phases);
    await store({ phases, ...(isLast && { finishedAt: new Date() }) });
    return true;
  });
}

/** Outside of the transaction, so that the notes stay. */
function checkOpen(isOpen: boolean) {
  if (!isOpen) throw new UserError("This question was corrected in the meantime. Load the page again.");
}

const withWork = (own: PhaseState, { notes, seconds }: Work): PhaseState => ({
  ...own,
  notes,
  seconds: Math.min(maxSeconds, Math.max(own.seconds, seconds)),
});

/** Notes stay as they were when the user saw the answer. Those of a practice that has ended are kept too: its page still shows them. */
export async function saveNotes(userId: string, work: Work, db: Database = getDb()) {
  const save = (own: PhaseState) => {
    if (own.points) throw new UserError(reload);
    return withWork(own, work);
  };
  await changePhase(userId, work, db, save, work);
}

/** Shows the answer of a phase. From now on its points are fixed, even if the text is replaced. */
export async function revealPhase(userId: string, work: Work, db: Database = getDb()) {
  const reveal = (own: PhaseState, { points }: { points: Point[] }) =>
    own.points ? null : { ...withWork(own, work), points: points.map((point) => ({ ...point, isCovered: false })) };
  checkOpen(await changePhase(userId, work, db, reveal, work));
}

/** Stores what the user ticked and goes on to the next phase. The first time counts. */
export async function scorePhase(userId: string, { ticked, ...ref }: PhaseRef & { ticked: number[] }, db: Database = getDb()) {
  const score = (own: PhaseState) => {
    if (!own.points) throw new UserError("Look at the answer first.");
    if (own.isScored) return null;
    if (ticked.some((i) => i >= own.points!.length)) throw new UserError(reload);
    return { ...own, isScored: true, points: own.points.map((point, i) => ({ ...point, isCovered: ticked.includes(i) })) };
  };
  checkOpen(await changePhase(userId, ref, db, score));
}

/** Every question that can be practised, and how far the user has come with it. */
export async function getPractices(userId: string, db: Database = getDb()) {
  const [rows, own] = await Promise.all([
    db
      .select({ question, sourceHash: explanation.sourceHash, body: explanation.body })
      .from(question)
      .innerJoin(explanation, and(eq(explanation.contentType, "question"), eq(explanation.contentId, question.id), eq(explanation.variant, "guided")))
      .where(and(eq(question.status, "live"), eq(explanation.status, "live")))
      .orderBy(question.level, question.createdAt, question.id),
    db.select().from(practice).where(eq(practice.userId, userId)).orderBy(desc(practice.finishedAt)),
  ]);
  return rows
    .filter(({ question: q, sourceHash }) => isOpenDesign(q) && sourceHash === hashOf.question(q))
    .map(({ question: { id, level, prompt }, sourceHash, body }) => {
      const guided = body as Guided; // by its variant
      const ids = phasesOf(guided.phases);
      const mine = own.filter((p) => p.questionId === id);
      const open = mine.find((p) => !p.finishedAt);
      const current = open && currentPhase(open, sourceHash, guided);
      const last = mine.find((p) => p.finishedAt);
      const { covered, total } = makeReport(scoredPhases(last?.phases ?? {}));
      return {
        id,
        title: guided.title,
        prompt,
        level: level as QuestionLevel,
        minutes: minutesOf(ids),
        open: current ? { number: ids.indexOf(current) + 1, total: ids.length } : null,
        last: last ? { covered, total } : null,
      };
    })
    // What was begun comes first.
    .sort((a, b) => Number(Boolean(b.open)) - Number(Boolean(a.open)));
}

export type PracticeItem = Awaited<ReturnType<typeof getPractices>>[number];
