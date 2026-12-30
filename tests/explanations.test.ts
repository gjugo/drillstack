import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { beforeEach, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { contentImport, explanation, question, quizSession, sessionItem } from "@/db/schema";
import { tools } from "@/mcp/tools";
import { releaseContent } from "@/services/authoring";
import { getDrafts } from "@/services/content-status";
import { getTexts, hashOf as versionOf } from "@/services/explanations";
import { getLesson, getTutorial } from "@/services/learning";
import { getQuiz, revealSolution, submitAnswer } from "@/services/quiz";

import { createFilledDb, today } from "./db";

const state = vi.hoisted(() => ({ db: undefined as unknown, newContent: "live" }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => state.db }));
vi.mock("@/config/env", () => ({ env: () => ({ NEW_CONTENT: state.newContent }) }));

let db: Database;
beforeEach(async () => {
  state.db = db = await createFilledDb();
  state.newContent = "live";
  await db.delete(contentImport);
  vi.mocked(revalidateTag).mockClear();
});

type Saved = { id: string; result: string; detail?: string };
const call = async <T>(name: string, input: object) => (await tools.find((tool) => tool.name === name)!.run(input)) as T;
const save = async (explanations: unknown[], options: object = {}) =>
  (await call<{ results: Saved[] }>("save_explanations", { explanations, ...options })).results;

type Written = { variant: string; status: string; body: { steps: { title: string; simple: string }[] } };
type Content = { sourceHash: string; variants: string[]; steps?: string[]; item: { body: Record<string, unknown> }; written: Written[] };
const read = (type: string, id: string) => call<Content>("get_content", { type, id });
const hashOf = async (type: string, id: string) => (await read(type, id)).sourceHash;

const simple = async (id = "design-o01", text = "In simple words.") => ({
  type: "question", id, variant: "simple", sourceHash: await hashOf("question", id), body: { text },
});
const screens = ["One", "Two", "Three"].map((title) => ({ title, text: `Text ${title}` }));
const walkthrough = async (type: string, id: string) => ({ type, id, variant: "walkthrough", sourceHash: await hashOf(type, id), body: { screens } });
const steps = async (type: "code" | "design", id: string) => {
  const { sourceHash, steps } = await read(type, id);
  return { type, id, variant: "steps", sourceHash, body: { steps: steps!.map((title) => ({ title, simple: `Simple ${title}`, details: `Details ${title}` })) } };
};

const breakdownBody = {
  arch: {
    title: "Parts of the shop",
    nodes: ["web", "api", "queue", "db"].map((id, col) => ({ id, label: `The ${id}`, note: "", kind: "compute", row: 0, col })),
    edges: [{ from: "web", to: "api", label: "orders" }],
    groups: [],
  },
  deploy: {
    title: "Two zones",
    nodes: ["cdn", "zone-a", "zone-b"].map((id, col) => ({ id, label: `The ${id}`, note: "", kind: "edge", row: 0, col })),
    edges: [],
    groups: [{ label: "Region", nodes: ["zone-a", "zone-b"] }],
  },
  flow: [
    { from: "web", to: "api", text: "Sends the order." },
    { from: "api", to: "api", text: "Checks the stock." },
    { from: "api", to: "db", text: "Stores the order." },
  ],
  explanation: [
    { title: "What decides it", text: "Nothing is sold twice." },
    { title: "What fails", text: "The queue fills up." },
  ],
};
const breakdown = async (id = "design-o01", change: object = {}) => ({
  type: "question", id, variant: "breakdown", sourceHash: await hashOf("question", id), body: { ...breakdownBody, ...change },
});

type Status = { tracks: Record<string, { needed: number; written: number }>; next: { type: string; id: string; variants: string[] }[] };
const missing = async () => (await call<Status>("get_content_status", { type: "explanation" })).next.map((n) => `${n.type}:${n.id}:${n.variants}`);

/** Corrects the answer of the open question, as a task with `replace` does. */
async function correct(id = "design-o01", answer = "A corrected answer") {
  const [{ topicId, trackId, tutorialId, tag, type, level, prompt, body }] = await db.select().from(question).where(eq(question.id, id));
  const { results } = await call<{ results: Saved[] }>("save_questions", {
    questions: [{ id, topicId, trackId, tutorialId, tag, type, level, prompt, body: { ...body, answer } }],
    replace: true,
  });
  expect(results[0].result).toBe("updated");
}

async function askOpen() {
  const [{ id }] = await db.insert(quizSession).values({ userId: "ann", kind: "mix", day: today, mode: "quiz", required: 1 }).returning();
  await db.insert(sessionItem).values({ sessionId: id, questionId: "design-o01", position: 0 });
  return id;
}

test("the texts of a question come with its score, never before", async () => {
  await save([await simple()]);
  const sessionId = await askOpen();
  expect(JSON.stringify(await getQuiz("ann", "mix", db))).not.toMatch(/In simple words|How to design a shop/);
  const texts = { simple: "In simple words.", walkthrough: { screens: expect.arrayContaining([expect.objectContaining({ title: "The parts" })]) } };
  const revealed = await revealSolution("ann", sessionId, "design-o01", db);
  expect(revealed.answer).toBe("Model answer");
  expect([revealed.simple, revealed.walkthrough]).toEqual([undefined, undefined]);
  const { solution } = await submitAnswer("ann", { sessionId, questionId: "design-o01", given: { ticked: [] } }, db);
  expect(solution).toMatchObject(texts);
  expect(await getQuiz("ann", "mix", db)).toMatchObject({ misses: [{ id: "design-o01", solution: texts }] });
});

test("a tutorial and a lesson bring theirs, and their page is renewed", async () => {
  expect((await getTutorial("java-01-p2", "live", db))!.walkthrough).toBeUndefined();
  expect((await getLesson("code", "java-01", "live", db))!.stepTexts).toBeUndefined();
  const results = await save([await walkthrough("tutorial", "java-01-p2"), await steps("code", "java-01"), await steps("design", "aws-01")]);
  expect(results).toEqual([
    { id: "tutorial:java-01-p2:walkthrough", result: "created" },
    { id: "code:java-01:steps", result: "created" },
    { id: "design:aws-01:steps", result: "created" },
  ]);
  expect((await getTutorial("java-01-p2", "live", db))!.walkthrough).toEqual({ screens });
  expect((await getLesson("code", "java-01", "live", db))!.stepTexts!.map((s) => s.title)).toEqual(["Import", "Main"]);
  expect(vi.mocked(revalidateTag).mock.calls.map(([tag]) => tag)).toEqual(["tutorial:java-01-p2", "code:java-01", "design:aws-01"]);
});

test("after a correction the old texts are gone and asked for again", async () => {
  await save([await simple()]);
  const old = await simple();
  const sessionId = await askOpen();
  await revealSolution("ann", sessionId, "design-o01", db);
  await submitAnswer("ann", { sessionId, questionId: "design-o01", given: { ticked: [] } }, db);
  const shown = async () => {
    const quiz = await getQuiz("ann", "mix", db);
    const [{ solution }] = "misses" in quiz ? quiz.misses! : [];
    return [solution.simple, solution.walkthrough];
  };
  expect(await shown()).toEqual(["In simple words.", expect.anything()]);

  await correct();
  expect(await shown()).toEqual([undefined, undefined]);
  expect((await missing())[0]).toBe("question:design-o01:simple,walkthrough,breakdown,guided"); // before everything else

  // Written for the old version, then for the new one. That needs no `replace`.
  expect((await save([old]))[0]).toMatchObject({ result: "rejected", detail: expect.stringContaining("another version") });
  expect((await save([await simple("design-o01", "New words.")]))[0].result).toBe("created");
  expect((await missing())[0]).toBe("question:design-o01:walkthrough,breakdown,guided");
  expect(await shown()).toEqual(["New words.", undefined]);
});

test("each one is accepted or rejected on its own, with a reason", async () => {
  const lesson = await steps("code", "java-01");
  const [first, second] = lesson.body.steps;
  const results = await save([
    await simple(),
    await simple(),
    { ...(await simple()), id: "nope" },
    { ...lesson, body: { steps: [first] } },
    { ...lesson, body: { steps: [second, first] } },
    { ...lesson, variant: "walkthrough", body: { screens } },
    "nonsense",
  ]);
  expect(results).toEqual([
    { id: "question:design-o01:simple", result: "created" },
    { id: "question:design-o01:simple", result: "rejected", detail: "this id occurs twice in this call" },
    { id: "question:nope:simple", result: "rejected", detail: "there is no question nope that readers can see" },
    { id: "code:java-01:steps", result: "rejected", detail: "the item has 2 steps, not 1" },
    { id: "code:java-01:steps", result: "rejected", detail: 'step 1 is "Import", not "Main"' },
    { id: "code:java-01:walkthrough", result: "rejected", detail: expect.any(String) },
    { id: "explanation 7", result: "rejected", detail: expect.any(String) },
  ]);
  expect(await db.$count(contentImport, eq(contentImport.tool, "save_explanations"))).toBe(7);
});

test("only an open design question gets a breakdown, and its parts have to fit", async () => {
  const misfit = await breakdown("design-o01", { flow: [...breakdownBody.flow, { from: "api", to: "cache", text: "Reads the price." }] });
  const reason = "only open system design questions have the variant breakdown";
  expect(await save([misfit, await breakdown("bulk-design-0"), await breakdown("java-020")])).toEqual([
    { id: "question:design-o01:breakdown", result: "rejected", detail: 'body.flow.3: box "cache" does not exist' },
    { id: "question:bulk-design-0:breakdown", result: "rejected", detail: reason },
    { id: "question:java-020:breakdown", result: "rejected", detail: reason },
  ]);
  expect(await save([await breakdown()])).toEqual([{ id: "question:design-o01:breakdown", result: "created" }]);

  // Open, but of another track
  await db.update(question).set({ trackId: "java" }).where(eq(question.id, "design-o01"));
  expect(await save([await breakdown()], { replace: true })).toEqual([{ id: "question:design-o01:breakdown", result: "rejected", detail: reason }]);
});

test("a breakdown is asked for, can be read again, and goes with a correction", async () => {
  const queued = async () => (await missing()).find((item) => item.startsWith("question:design-o01"));
  const shown = async () => {
    const [q] = await db.select().from(question).where(eq(question.id, "design-o01"));
    return (await getTexts(db, "question", [{ id: q.id, hash: versionOf.question(q) }])).get(q.id)!.breakdown;
  };
  await correct(); // the list is short, and corrected items lead it
  expect(await queued()).toBe("question:design-o01:simple,walkthrough,breakdown,guided");
  await save([await breakdown()]);
  expect(await queued()).toBe("question:design-o01:simple,walkthrough,guided");
  expect(await shown()).toEqual(breakdownBody);
  expect((await read("question", "design-o01")).written).toContainEqual({ variant: "breakdown", status: "live", body: breakdownBody });

  await correct("design-o01", "Corrected once more");
  expect(await shown()).toBeUndefined();
  expect(await queued()).toBe("question:design-o01:simple,walkthrough,breakdown,guided");
});

test("the same again changes nothing, another text only on request", async () => {
  await save([await simple()]);
  expect((await save([await simple()]))[0].result).toBe("unchanged");
  const other = await simple("design-o01", "Better words.");
  expect((await save([other]))[0]).toMatchObject({ result: "rejected", detail: expect.stringContaining("already exists") });
  expect((await save([other], { replace: true }))[0].result).toBe("updated");
});

test("the status lists what is missing, and what readers reach next leads", async () => {
  const { tracks, next } = await call<Status>("get_content_status", { type: "explanation" });
  expect(next.map((n) => n.type).slice(0, 2).sort()).toEqual(["code", "design"]);
  expect(await missing()).not.toContainEqual(expect.stringContaining("bulk-java")); // of level 2
  const before = tracks.java;
  await save([await steps("code", "java-01")]);
  expect(await missing()).not.toContain("code:java-01:steps");
  expect((await call<Status>("get_content_status", { type: "explanation" })).tracks.java).toEqual({ ...before, written: before.written + 1 });
});

test("get_content knows only what readers can see", async () => {
  expect(await read("question", "java-020")).toMatchObject({ variants: ["walkthrough"], item: { prompt: "What does java-020 ask?" } });
  expect(await read("design", "aws-01")).toMatchObject({ steps: ["Goals", "Request", "Flow", "Data"] });
  expect(await read("code", "java-02")).toMatchObject({ isError: true }); // planned
  await call("retire_content", { type: "question", id: "java-020", reason: "wrong" });
  expect(await read("question", "java-020")).toMatchObject({ isError: true });
});

test("get_content returns the written texts, so that one sentence can be corrected", async () => {
  expect((await read("code", "java-01")).written).toEqual([]);
  await save([await steps("code", "java-01")]);
  const { sourceHash, written } = await read("code", "java-01");
  expect(written).toMatchObject([{ variant: "steps", status: "live" }]);
  const [{ variant, body }] = written;
  const again = { type: "code", id: "java-01", variant, sourceHash, body };
  expect((await save([again]))[0].result).toBe("unchanged");

  body.steps[1].simple = "A better sentence.";
  expect((await save([again], { replace: true }))[0].result).toBe("updated");
  expect((await read("code", "java-01")).written[0].body.steps.map((s) => s.simple)).toEqual(["Simple Import", "A better sentence."]);
});

test("get_content names hidden texts and leaves out those of an older version", async () => {
  await save([await simple()]);
  await call("retire_content", { type: "explanation", id: "question:design-o01:simple", reason: "wrong" });
  const written = async () => (await read("question", "design-o01")).written.map((w) => [w.variant, w.status]);
  expect(await written()).toEqual([["simple", "retired"], ["walkthrough", "live"]]);
  await correct();
  expect(await written()).toEqual([]);
});

test("examples can be saved again as they are", async () => {
  await save([await simple(), await breakdown(), await steps("code", "java-01"), await steps("design", "aws-01")]);
  const { examples } = await call<{ examples: { variant: string }[] }>("get_examples", { type: "explanation" });
  expect(examples.map((e) => e.variant).sort()).toEqual(["breakdown", "simple", "steps", "walkthrough", "walkthrough"]);
  expect(new Set((await save(examples)).map((r) => r.result))).toEqual(new Set(["unchanged"]));
});

test("a hidden text is not shown and not written again", async () => {
  await save([await steps("code", "java-01")]);
  await call("retire_content", { type: "explanation", id: "code:java-01:steps", reason: "wrong" });
  expect((await getLesson("code", "java-01", "live", db))!.stepTexts).toBeUndefined();
  expect(revalidateTag).toHaveBeenLastCalledWith("code:java-01", { expire: 0 });
  expect(await missing()).not.toContain("code:java-01:steps");
});

test("with drafts switched on, a text waits for its release", async () => {
  state.newContent = "draft";
  expect((await save([await steps("code", "java-01")]))[0].detail).toContain("a draft");
  expect((await getLesson("code", "java-01", "live", db))!.stepTexts).toBeUndefined();
  expect((await getDrafts(db)).explanations).toMatchObject([{ id: "code:java-01:steps" }]);
  expect(await missing()).not.toContain("code:java-01:steps");
  await releaseContent("explanation", ["code:java-01:steps"], db);
  expect((await getLesson("code", "java-01", "live", db))!.stepTexts).toHaveLength(2);
  expect(await db.$count(explanation, eq(explanation.status, "draft"))).toBe(0);
});
