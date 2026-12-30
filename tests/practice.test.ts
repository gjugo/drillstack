import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";

import { makeExplanationId, type Guided } from "@/content/explanation";
import type { Database } from "@/db/client";
import { explanation, practice, question, user } from "@/db/schema";
import { phaseIds, type PhaseId } from "@/domain/practice";
import { deleteAccount, exportAccount } from "@/services/account";
import { saveExplanations } from "@/services/authoring";
import { getSource } from "@/services/explanations";
import { keepProgress } from "@/services/guests";
import { getPractice, getPractices, revealPhase, saveNotes, scorePhase, startPractice } from "@/services/practice";
import { getQuiz, revealSolution, startQuiz, submitAnswer } from "@/services/quiz";

import { createFilledDb, dump } from "./db";
import { guided } from "./fixtures/guided";

const id = "design-o01";
/** Other made-up texts have the word "Secret" too. */
const guidedText = /Secret (answer|mid|senior|staff|parts)|Ask for/;
let db: Database;
beforeEach(async () => {
  db = await createFilledDb();
});

async function save(body: Guided = guided, options = {}) {
  const { sourceHash } = (await getSource(db, "question", id))!;
  const [{ result, detail }] = await saveExplanations([{ type: "question", id, variant: "guided", sourceHash, body }], options, db);
  return detail || result;
}

const see = (userId = "ann") => getPractice(userId, id, db);

/** Starts a practice and returns its id. */
async function start(userId = "ann") {
  await startPractice(userId, id, db);
  const page = await see(userId);
  if (page?.status !== "phase") throw new Error(page?.status);
  return page.practiceId;
}

const work = (practiceId: string, phase: PhaseId, notes = "", seconds = 0) => ({ practiceId, phase, notes, seconds });

async function finish(userId = "ann", ticked: number[] = [0, 1, 2], phases: readonly PhaseId[] = phaseIds) {
  const practiceId = await start(userId);
  for (const phase of phases) {
    await revealPhase(userId, work(practiceId, phase, `${userId} on ${phase}`, 60), db);
    await scorePhase(userId, { practiceId, phase, ticked }, db);
  }
  return practiceId;
}

describe("without a text", () => {
  test("there is no practice", async () => {
    expect(await see()).toBeNull();
    expect(await getPractices("ann", db)).toEqual([]);
    await expect(startPractice("ann", id, db)).rejects.toThrow("cannot be practised");
  });

  test.each(["draft", "retired"] as const)("one that is %s is no text", async (status) => {
    await save();
    await db.update(explanation).set({ status }).where(eq(explanation.id, makeExplanationId("question", id, "guided")));
    expect(await see()).toBeNull();
    expect(await getPractices("ann", db)).toEqual([]);
    await expect(startPractice("ann", id, db)).rejects.toThrow("cannot be practised");
  });

  test("a question that moved to another track is not practised any more", async () => {
    await save();
    await db.update(question).set({ trackId: "java" }).where(eq(question.id, id));
    expect(await see()).toBeNull();
    expect(await getPractices("ann", db)).toEqual([]);
  });
});

describe("the answer of a phase", () => {
  test("stays on the server until it is asked for, and only its own comes", async () => {
    await save();
    const sent = async () => JSON.stringify([await see(), await getPractices("ann", db)]);
    expect(await sent()).not.toContain("Secret");
    const practiceId = await start();
    expect(await sent()).toContain("Second hint for requirements.");
    expect(await sent()).not.toMatch(/Secret|for data/);

    await revealPhase("ann", work(practiceId, "requirements"), db);
    expect(await sent()).toContain("Secret answer for requirements.");
    expect(await sent()).not.toMatch(/for (data|interfaces|design|deep)/);

    await scorePhase("ann", { practiceId, phase: "requirements", ticked: [] }, db);
    const page = await see();
    expect(page).toMatchObject({ number: 2, total: 5, phase: { id: "data", revealed: null }, earlier: [{ id: "requirements", answer: "Secret answer for requirements." }] });
    expect(JSON.stringify(page)).not.toMatch(/Secret \w+ (point )?for (data|interfaces|design|deep)/);
  });

  test("does not come with the quiz either", async () => {
    await save();
    await startQuiz("ann", "mix", db);
    for (;;) {
      const quiz = await getQuiz("ann", "mix", db);
      expect(JSON.stringify(quiz)).not.toMatch(guidedText);
      if (quiz.status !== "question") break;
      const ref = { sessionId: quiz.sessionId, questionId: quiz.question.id };
      if (!quiz.question.options) await revealSolution("ann", ref.sessionId, ref.questionId, db);
      const { solution } = await submitAnswer("ann", { ...ref, given: quiz.question.options ? { option: 0 } : { ticked: [] } }, db);
      expect(JSON.stringify(solution)).not.toMatch(guidedText);
      expect(solution.practice).toEqual(ref.questionId === id ? { questionId: id } : undefined);
    }
  });

  test("cannot be had out of turn", async () => {
    await save();
    const practiceId = await start();
    await expect(revealPhase("ann", work(practiceId, "deep"), db)).rejects.toThrow("moved on");
    await expect(scorePhase("ann", { practiceId, phase: "requirements", ticked: [0] }, db)).rejects.toThrow("Look at the answer first");
    expect(JSON.stringify(await see())).not.toContain("Secret");
  });
});

describe("notes", () => {
  test("survive a reload, and time never runs backwards", async () => {
    await save();
    const practiceId = await start();
    await saveNotes("ann", work(practiceId, "requirements", "10 orders a second", 90), db);
    expect(await see()).toMatchObject({ phase: { notes: "10 orders a second", seconds: 90 } });
    await saveNotes("ann", work(practiceId, "requirements", "20 orders", 30), db);
    expect(await see()).toMatchObject({ phase: { notes: "20 orders", seconds: 90 } });
    await saveNotes("ann", work(practiceId, "requirements", "20 orders", 1e9), db);
    expect(await see()).toMatchObject({ phase: { seconds: 14_400 } });
  });

  test("do not change once the answer was seen", async () => {
    await save();
    const practiceId = await start();
    await revealPhase("ann", work(practiceId, "requirements", "mine", 60), db);
    await expect(saveNotes("ann", work(practiceId, "requirements", "copied"), db)).rejects.toThrow("moved on");
    await revealPhase("ann", work(practiceId, "requirements", "copied"), db);
    expect(await see()).toMatchObject({ phase: { notes: "mine", seconds: 60 } });
  });
});

describe("a whole practice", () => {
  test("ends with a report, costs no points and touches nothing else", async () => {
    await save();
    const { practice: none, ...before } = await dump(db);
    expect(none).toEqual([]);
    await finish("ann", [0, 1]);
    expect(await see()).toMatchObject({
      status: "finished",
      report: { covered: 10, total: 15, reached: "senior", seconds: 300 },
      weakest: "requirements",
      practices: 1,
      start: "yes",
    });
    const { practice: rows, ...after } = await dump(db);
    expect(rows).toHaveLength(1);
    expect(after).toEqual(before);
  });

  test("a double click starts and scores once", async () => {
    await save();
    await Promise.all([startPractice("ann", id, db), startPractice("ann", id, db)]);
    expect(await db.$count(practice)).toBe(1);
    const practiceId = await start();
    await revealPhase("ann", work(practiceId, "requirements"), db);
    const score = (ticked: number[]) => scorePhase("ann", { practiceId, phase: "requirements", ticked }, db);
    await Promise.all([score([0]), score([0, 1, 2])]);
    const [{ phases }] = await db.select().from(practice);
    expect(phases.requirements?.points?.map((p) => p.isCovered)).toEqual([true, false, false]);
    expect(await see()).toMatchObject({ number: 2 });
    await expect(score([])).resolves.toBeUndefined();
  });

  test("leaves the interfaces out where there are none", async () => {
    const { interfaces, ...phases } = guided.phases;
    void interfaces;
    expect(await save({ ...guided, phases })).toBe("created");
    await finish("ann", [], ["requirements", "data", "design", "deep"]);
    expect(await see()).toMatchObject({ status: "finished", report: { covered: 0, total: 12, reached: null } });
  });

  test("a point that does not exist is refused", async () => {
    await save();
    const practiceId = await start();
    await revealPhase("ann", work(practiceId, "requirements"), db);
    await expect(scorePhase("ann", { practiceId, phase: "requirements", ticked: [3] }, db)).rejects.toThrow("moved on");
  });

  test("can be done again, and the weakest phase counts all of them", async () => {
    await save();
    await finish();
    expect(await see()).toMatchObject({ weakest: null });
    await start();
    expect(await getPractices("ann", db)).toMatchObject([{ id, title: "Little shop", minutes: 40, open: { number: 1, total: 5 }, last: { covered: 15, total: 15 } }]);
    const practiceId = await start(); // goes on with the open one
    for (const phase of phaseIds) {
      await revealPhase("ann", work(practiceId, phase), db);
      await scorePhase("ann", { practiceId, phase, ticked: phase === "deep" ? [] : [0, 1, 2] }, db);
    }
    expect(await see()).toMatchObject({ status: "finished", weakest: "deep", practices: 2 });
    expect(await getPractices("ann", db)).toMatchObject([{ open: null, last: { covered: 12, total: 15 } }]);
  });
});

describe("a correction", () => {
  const correct = () => db.update(question).set({ prompt: "Design a bigger shop." }).where(eq(question.id, id));

  test("of the question ends an open practice, with the notes still there", async () => {
    await save();
    const practiceId = await start();
    await saveNotes("ann", work(practiceId, "requirements", "mine"), db);
    await correct();
    expect(await see()).toMatchObject({ status: "outdated", start: "noText", notes: [{ id: "requirements", notes: "mine" }] });
    await expect(revealPhase("ann", work(practiceId, "requirements"), db)).rejects.toThrow("corrected");
    await save();
    expect(await see()).toMatchObject({ status: "outdated", start: "yes" });
    expect(await getPractices("ann", db)).toMatchObject([{ id, open: null }]); // the list does not promise to go on
    expect(await start()).not.toBe(practiceId);
    expect(await db.$count(practice)).toBe(1);
  });

  test("keeps the notes that are written before the user learns of it", async () => {
    await save();
    const practiceId = await start();
    await correct();
    await saveNotes("ann", work(practiceId, "requirements", "written later", 70), db);
    expect(await see()).toMatchObject({ status: "outdated", notes: [{ id: "requirements", notes: "written later" }] });
    await expect(revealPhase("ann", work(practiceId, "requirements", "the last words"), db)).rejects.toThrow("corrected");
    expect(await see()).toMatchObject({ status: "outdated", notes: [{ id: "requirements", notes: "the last words" }] });
    expect(JSON.stringify(await see())).not.toContain("Secret");
  });

  test("does not change notes whose answer the user has seen", async () => {
    await save();
    const practiceId = await start();
    await revealPhase("ann", work(practiceId, "requirements", "mine"), db);
    await correct();
    await expect(saveNotes("ann", work(practiceId, "requirements", "copied"), db)).rejects.toThrow("moved on");
    await expect(scorePhase("ann", { practiceId, phase: "requirements", ticked: [] }, db)).rejects.toThrow("corrected");
    expect(await see()).toMatchObject({ notes: [{ notes: "mine" }] });
  });

  test.each([{ status: "draft" as const }, { status: "retired" as const }, { trackId: "java" }])("that hides the question leaves notes and reports: %o", async (change) => {
    await save();
    const practiceId = await start();
    await saveNotes("ann", work(practiceId, "requirements", "mine"), db);
    await finish("bob", [0]);
    await db.update(question).set(change).where(eq(question.id, id));
    expect(await see()).toMatchObject({ status: "outdated", start: "noText", notes: [{ notes: "mine" }] });
    expect(await see("bob")).toMatchObject({ status: "finished", start: "noText", report: { covered: 5, total: 15 } });
    expect(JSON.stringify([await see(), await see("bob")])).not.toContain("Secret answer");
    expect(await see("eve")).toBeNull();
  });

  test("leaves a finished report as it was", async () => {
    await save();
    await finish("ann", [0]);
    const before = await see();
    await correct();
    if (before?.status !== "finished") throw new Error(before?.status);
    expect(before).toMatchObject({ title: "Little shop", phases: expect.arrayContaining([expect.objectContaining({ id: "data", answer: "Secret answer for data." })]) });
    // The answers belong to the old question.
    const phases = before.phases.map((phase) => ({ ...phase, answer: undefined }));
    expect(await see()).toEqual({ ...before, title: "Shops", phases, start: "noText", question: { ...before.question, prompt: "Design a bigger shop." } });
  });

  test("of the text between answer and score leaves the points that the user saw", async () => {
    await save();
    const practiceId = await start();
    await revealPhase("ann", work(practiceId, "requirements"), db);
    const seen = await see();
    const points = [{ text: "Other", level: "mid" as const }, { text: "Points", level: "staff" as const }];
    expect(await save({ ...guided, phases: { ...guided.phases, requirements: { ...guided.phases.requirements, points } } }, { replace: true })).toBe("updated");
    expect(await see()).toEqual(seen);
    await scorePhase("ann", { practiceId, phase: "requirements", ticked: [2] }, db);
    const [{ phases }] = await db.select().from(practice);
    expect(phases.requirements?.points?.[2]).toEqual({ text: "Secret staff point for requirements", level: "staff", isCovered: true });
  });
});

describe("whose practice", () => {
  test("nobody sees or changes somebody else's", async () => {
    await save();
    const practiceId = await start();
    await saveNotes("ann", work(practiceId, "requirements", "private"), db);
    const before = await db.select().from(practice);
    for (const change of [
      () => saveNotes("bob", work(practiceId, "requirements", "x"), db),
      () => revealPhase("bob", work(practiceId, "requirements"), db),
      () => scorePhase("bob", { practiceId, phase: "requirements", ticked: [] }, db),
    ])
      await expect(change()).rejects.toThrow("does not exist");
    expect(await see("bob")).toMatchObject({ status: "ready" });
    expect(await getPractices("bob", db)).toMatchObject([{ open: null, last: null }]);
    await start("bob");
    await deleteAccount("bob", db);
    expect(await db.select().from(practice)).toEqual(before);
  });

  test("the export has the notes", async () => {
    await save();
    await finish();
    expect((await exportAccount("ann", db))?.practices).toMatchObject([{ questionId: id, phases: { data: { notes: "ann on data" } } }]);
    expect((await exportAccount("bob", db))?.practices).toEqual([]);
  });

  test("a guest starts one a day, and takes it along when registering", async () => {
    await save();
    await db.update(user).set({ isAnonymous: true }).where(eq(user.id, "ann"));
    expect(await see()).toMatchObject({ status: "ready", start: "yes" });
    await finish();
    expect(await see()).toMatchObject({ status: "finished", start: "guestLimit" });
    await expect(startPractice("ann", id, db)).rejects.toThrow("one practice a day");
    await db.update(practice).set({ day: "2026-01-01" });
    expect(await see()).toMatchObject({ start: "yes" });
    await start();
    await keepProgress("ann", "bob", db);
    expect(await db.$count(practice, eq(practice.userId, "bob"))).toBe(2);
  });
});
