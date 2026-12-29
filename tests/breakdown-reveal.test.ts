import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";

import { makeExplanationId, type Breakdown } from "@/content/explanation";
import type { Database } from "@/db/client";
import { dailyProgress, explanation, question, quizSession, reviewCard, sessionItem } from "@/db/schema";
import { saveExplanations } from "@/services/authoring";
import { getSource } from "@/services/explanations";
import { getQuiz, revealSolution, submitAnswer, type GivenAnswer } from "@/services/quiz";

import { createFilledDb, today } from "./db";

const id = "design-o01"; // has a walkthrough, but no other text
const simple = "Secret simple words.";
const node = (id: string, col: number) => ({ id, label: `Secret ${id}`, note: "", kind: "compute" as const, row: 0, col });
const breakdown: Breakdown = {
  arch: {
    title: "Secret parts",
    nodes: ["web", "api", "queue", "db"].map(node),
    edges: [{ from: "web", to: "api", label: "Secret line" }],
    groups: [],
  },
  deploy: { title: "Secret places", nodes: ["cdn", "a", "b"].map(node), edges: [], groups: [{ label: "Secret region", nodes: ["a", "b"] }] },
  flow: ["Secret first step.", "Secret second step.", "Secret third step."].map((text) => ({ from: "web", to: "api", text })),
  explanation: ["Secret reason", "Secret failure"].map((title) => ({ title, text: `${title} in full.` })),
};

let db: Database;
beforeEach(async () => {
  db = await createFilledDb();
});

async function save(variant: string, body: object) {
  const { sourceHash } = (await getSource(db, "question", id))!;
  const [{ result }] = await saveExplanations([{ type: "question", id, variant, sourceHash, body }], {}, db);
  expect(result).toBe("created");
}

async function saveBoth() {
  await save("breakdown", breakdown);
  await save("simple", { text: simple });
}

async function ask(userId = "ann", questionId = id, mode: "quiz" | "flash" = "quiz") {
  const [session] = await db.insert(quizSession).values({ userId, kind: "mix", day: today, mode, required: 1 }).returning();
  await db.insert(sessionItem).values({ sessionId: session.id, questionId, position: 0 });
  return session.id;
}

const score = (sessionId: string, given: GivenAnswer = { ticked: [] }, userId = "ann") => submitAnswer(userId, { sessionId, questionId: id, given }, db);

/** What the browser gets when it asks for the answer, now and after a reload. */
async function reveal(questionId = id, mode?: "flash") {
  const sessionId = await ask("ann", questionId, mode);
  const sent = JSON.parse(JSON.stringify(await revealSolution("ann", sessionId, questionId, db)));
  const quiz = await getQuiz("ann", "mix", db);
  expect(quiz.status === "question" && JSON.parse(JSON.stringify(quiz.question.solution))).toEqual(sent);
  return sent;
}

const asBefore = { answer: "Model answer", rubric: ["Point 1", "Point 2"], tutorial: null };

test("nothing of the answer is sent before the reader asks for it", async () => {
  await saveBoth();
  const sessionId = await ask();
  const sent = JSON.stringify(await getQuiz("ann", "mix", db));
  expect(sent).toContain("Design a shop.");
  expect(sent).not.toMatch(/Model answer|Point 1|Secret/);
  await expect(score(sessionId)).rejects.toThrow("Look at the answer first.");
});

test("the answer brings its parts and the simple version, the walkthrough comes with the score", async () => {
  await saveBoth();
  expect(await reveal()).toEqual({ ...asBefore, breakdown, simple });
  const [{ id: sessionId }] = await db.select().from(quizSession);
  const all = { breakdown, simple, walkthrough: { screens: expect.anything() } };
  expect((await score(sessionId)).solution).toMatchObject(all);
  expect(await getQuiz("ann", "mix", db)).toMatchObject({ status: "finished", misses: [{ id, solution: all }] });
});

test("without a simple version the parts come alone", async () => {
  await save("breakdown", breakdown);
  expect(await reveal()).toEqual({ ...asBefore, breakdown });
});

test("a simple version without parts still waits for the score", async () => {
  await save("simple", { text: simple });
  expect(await reveal()).toEqual(asBefore);
});

test.each(["draft", "retired"] as const)("a breakdown that is %s changes nothing", async (status) => {
  await saveBoth();
  await db.update(explanation).set({ status }).where(eq(explanation.id, makeExplanationId("question", id, "breakdown")));
  expect(await reveal()).toEqual(asBefore);
});

test("a breakdown of an older version changes nothing", async () => {
  await saveBoth();
  await db.update(question).set({ prompt: "Design a bigger shop." }).where(eq(question.id, id));
  expect(await reveal()).toEqual(asBefore);
});

test("an open question of another track is revealed as before", async () => {
  await saveBoth(); // the track is no part of the version, so both texts would still fit
  await db.update(question).set({ trackId: "java" }).where(eq(question.id, id));
  expect(await reveal()).toEqual(asBefore);
  // The answer keeps its look after the score, and the simple version comes then.
  const [{ id: sessionId }] = await db.select().from(quizSession);
  const { solution } = await score(sessionId);
  expect(solution).toMatchObject({ answer: "Model answer", simple });
  expect(solution.breakdown).toBeUndefined();
  const quiz = await getQuiz("ann", "mix", db);
  expect(quiz.status === "finished" && quiz.misses.map((m) => [m.id, m.solution.simple, m.solution.breakdown])).toEqual([[id, simple, undefined]]);
});

test("a design flashcard is revealed as before", async () => {
  const card = "bulk-design-0";
  const { sourceHash } = (await getSource(db, "question", card))!;
  const row = { contentType: "question" as const, contentId: card, sourceHash };
  await db.insert(explanation).values([
    { ...row, id: makeExplanationId("question", card, "simple"), variant: "simple", body: { text: simple } },
    { ...row, id: makeExplanationId("question", card, "breakdown"), variant: "breakdown", body: breakdown },
  ]);
  expect(await reveal(card, "flash")).toEqual({ answer: "Right", why: `Secret reason ${card}.`, about: "Secret background.", tutorial: null });
});

test("somebody else's set stays closed", async () => {
  await saveBoth();
  const sessionId = await ask();
  await expect(revealSolution("bob", sessionId, id, db)).rejects.toThrow("not part of your set");
  await expect(score(sessionId, undefined, "bob")).rejects.toThrow("not part of your set");
  const [item] = await db.select().from(sessionItem);
  expect(item.revealedAt).toBeNull();
});

test.each([[[]], [[0]], [[0, 1]]])("points, card and day are those of an answer without parts (ticked: %j)", async (ticked) => {
  const answerAs = async (userId: string) => {
    const sessionId = await ask(userId);
    const revealed = await revealSolution(userId, sessionId, id, db);
    const { solution, ...result } = await score(sessionId, { ticked }, userId);
    const [card] = await db.select().from(reviewCard).where(eq(reviewCard.userId, userId));
    const [day] = await db.select().from(dailyProgress).where(eq(dailyProgress.userId, userId));
    expect([card, day]).not.toContain(undefined);
    const hasParts = [revealed, solution].map((s) => Boolean(s.breakdown));
    return { hasParts, outcome: { result, card: { ...card, userId: "" }, day: { ...day, userId: "" } } };
  };
  const without = await answerAs("ann");
  await saveBoth();
  const withParts = await answerAs("bob");
  expect([without.hasParts, withParts.hasParts]).toEqual([[false, false], [true, true]]);
  expect(withParts.outcome).toEqual(without.outcome);
});
