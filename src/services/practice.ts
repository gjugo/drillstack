import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";

import type { Guided } from "@/content/explanation";
import { getDb, type Database } from "@/db/client";
import { explanation, practice, question } from "@/db/schema";
import { questionVariants } from "@/domain/explanations";
import { makeReport, minutesOf, phasesOf, scoredPhases, weakestPhase, type PhaseId, type PhaseState } from "@/domain/practice";
import type { QuestionLevel } from "@/domain/scoring";

import { UserError } from "./errors";
import { getTexts, hashOf } from "./explanations";
import type { Tx } from "./import/ids";
import { asUser, getToday, isGuest } from "./users";

type Question = typeof question.$inferSelect;
type Practice = typeof practice.$inferSelect;

/** Nobody works longer on one phase; a tab that was left open would. */
const maxSeconds = 4 * 60 * 60;
const reload = "This practice has moved on, perhaps in another tab. Load the page again.";

/** The track is no part of the version, so a text can outlive the kind of question it was written for. */
const canBePractised = (q: Question) => questionVariants(q).includes("guided");

/** A question that readers can see, and its guided text if there is one for the present version. */
async function getGuided(db: Database, questionId: string) {
  const [found] = await db.select().from(question).where(and(eq(question.id, questionId), eq(question.status, "live")));
  if (!found || !canBePractised(found)) return null;
  const hash = hashOf.question(found);
  const { guided } = (await getTexts(db, "question", [{ id: found.id, hash }])).get(found.id)!;
  return { question: found, hash, guided };
}

/** The first phase that is not finished, or undefined if the text does not fit the practice any more. */
const phaseToDo = ({ phases }: Guided, own: Practice) => phasesOf(phases).find((id) => !own.phases[id]?.isScored);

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
  const found = await getGuided(db, questionId);
  if (!found) return null;
  const { question: q, hash, guided } = found;
  const isMine = and(eq(practice.userId, userId), eq(practice.questionId, questionId));
  // An open one has no end yet, and nulls come first.
  const [own] = await db.select().from(practice).where(isMine).orderBy(desc(practice.finishedAt)).limit(1);
  if (!guided && !own) return null;
  const about = { id: q.id, tag: q.tag, level: q.level as QuestionLevel, prompt: q.prompt };
  // The writers give a task a short name; its tag has to do when there is no text.
  const title = guided?.title ?? q.tag;
  const canStart = Boolean(guided) && (await mayStart(db, userId, own));

  if (own?.finishedAt) {
    const finished = await db.select({ phases: practice.phases }).from(practice).where(and(eq(practice.userId, userId), isNotNull(practice.finishedAt)));
    return {
      question: about,
      title,
      status: "finished" as const,
      report: makeReport(scoredPhases(own.phases)),
      notes: notesOf(own),
      /** Only as long as they belong to the question that was practised. */
      answers: guided && own.sourceHash === hash ? Object.fromEntries(phasesOf(guided.phases).filter((id) => own.phases[id]?.isScored).map((id) => [id, guided.phases[id]!.answer])) : {},
      weakest: weakestPhase(finished.map((p) => scoredPhases(p.phases))),
      practices: finished.length,
      canStart,
    };
  }
  if (own) {
    const id = guided && own.sourceHash === hash ? phaseToDo(guided, own) : undefined;
    if (guided && id) return { question: about, title, ...progressOf(own, guided, id) };
    return { question: about, title, status: "outdated" as const, notes: notesOf(own), canStart };
  }
  return { question: about, title, status: "ready" as const, phases: phasesOf(guided!.phases), canStart };
}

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
    if (open && open.sourceHash === found.hash && phaseToDo(found.guided, open)) return;
    if (!(await mayStart(tx, userId, open))) throw new UserError("Guests can start one practice a day. With an account you can start as many as you like.");
    if (open) await tx.delete(practice).where(eq(practice.id, open.id));
    await tx.insert(practice).values({ userId, questionId, sourceHash: found.hash, day: await getToday(userId, tx) });
  });

export type PhaseRef = { practiceId: string; phase: PhaseId };
export type Work = PhaseRef & { notes: string; seconds: number };

/**
 * Changes the phase that the user is at. `change` gets what is stored about it
 * and its text, and returns what to store, or null to leave it as it is.
 */
function changePhase(
  userId: string,
  { practiceId, phase }: PhaseRef,
  db: Database,
  change: (own: PhaseState, text: NonNullable<Guided["phases"][PhaseId]>) => PhaseState | null,
) {
  return asUser(db, userId, async (tx: Tx) => {
    const [own] = await tx.select().from(practice).where(and(eq(practice.id, practiceId), eq(practice.userId, userId)));
    if (!own) throw new UserError("This practice does not exist any more. Load the page again.");
    const found = await getGuided(tx, own.questionId);
    if (!found?.guided || found.hash !== own.sourceHash) throw new UserError("This question was corrected in the meantime. Load the page again.");
    const text = found.guided.phases[phase];
    const isScored = own.phases[phase]?.isScored;
    if (!text || (!isScored && phaseToDo(found.guided, own) !== phase)) throw new UserError(reload);
    const changed = change(own.phases[phase] ?? { notes: "", seconds: 0 }, text);
    if (!changed) return;
    const phases = { ...own.phases, [phase]: changed };
    const isLast = !phaseToDo(found.guided, { ...own, phases });
    await tx
      .update(practice)
      .set({ phases, ...(isLast && { finishedAt: new Date() }) })
      .where(eq(practice.id, practiceId));
  });
}

const withWork = (own: PhaseState, { notes, seconds }: Work): PhaseState => ({
  ...own,
  notes,
  seconds: Math.min(maxSeconds, Math.max(own.seconds, seconds)),
});

/** Notes stay as they were when the user saw the answer. */
export const saveNotes = (userId: string, work: Work, db: Database = getDb()) =>
  changePhase(userId, work, db, (own) => {
    if (own.points) throw new UserError(reload);
    return withWork(own, work);
  });

/** Shows the answer of a phase. From now on its points are fixed, even if the text is replaced. */
export const revealPhase = (userId: string, work: Work, db: Database = getDb()) =>
  changePhase(userId, work, db, (own, { points }) =>
    own.points ? null : { ...withWork(own, work), points: points.map((point) => ({ ...point, isCovered: false })) },
  );

/** Stores what the user ticked and goes on to the next phase. The first time counts. */
export const scorePhase = (userId: string, { ticked, ...ref }: PhaseRef & { ticked: number[] }, db: Database = getDb()) =>
  changePhase(userId, ref, db, (own) => {
    if (!own.points) throw new UserError("Look at the answer first.");
    if (own.isScored) return null;
    if (ticked.some((i) => i >= own.points!.length)) throw new UserError(reload);
    return { ...own, isScored: true, points: own.points.map((point, i) => ({ ...point, isCovered: ticked.includes(i) })) };
  });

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
    .filter(({ question: q, sourceHash }) => canBePractised(q) && sourceHash === hashOf.question(q))
    .map(({ question: { id, level, prompt }, body }) => {
      const { title, phases } = body as Guided; // by its variant
      const ids = phasesOf(phases);
      const mine = own.filter((p) => p.questionId === id);
      const open = mine.find((p) => !p.finishedAt);
      const last = mine.find((p) => p.finishedAt);
      const { covered, total } = makeReport(scoredPhases(last?.phases ?? {}));
      return {
        id,
        title,
        prompt,
        level: level as QuestionLevel,
        minutes: minutesOf(ids),
        open: open ? { number: Math.min(ids.length, scoredPhases(open.phases).length + 1), total: ids.length } : null,
        last: last ? { covered, total } : null,
      };
    })
    // What was begun comes first.
    .sort((a, b) => Number(Boolean(b.open)) - Number(Boolean(a.open)));
}

export type PracticeItem = Awaited<ReturnType<typeof getPractices>>[number];
