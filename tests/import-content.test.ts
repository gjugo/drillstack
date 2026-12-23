import { readFileSync } from "node:fs";

import { count, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { contentImport, lesson, question, topic, tutorial } from "@/db/schema";
import { importContent, type ContentExport } from "@/services/import/content";

import { readContent } from "../scripts/read-export";
import { createTestDb, dump } from "./db";

describe("the real export", () => {
  const files = readContent("seed");
  const manifest = JSON.parse(readFileSync("seed/manifest.json", "utf8"));
  let db: Database;
  let report: Awaited<ReturnType<typeof importContent>>;

  beforeAll(async () => {
    db = await createTestDb();
    report = await importContent(db, files);
  });

  test("every document passes its schema", () => {
    expect(report.rejected).toEqual([]);
  });

  test("the database has what the manifest promises", async () => {
    const [questions] = await db.select({ n: count() }).from(question);
    const [open] = await db.select({ n: count() }).from(question).where(eq(question.type, "open"));
    const [topics] = await db.select({ n: count() }).from(topic);
    const [tutorials] = await db.select({ n: count() }).from(tutorial);
    const live = await db.select().from(lesson).where(eq(lesson.status, "live"));
    expect({
      questions: questions.n,
      open: open.n,
      topics: topics.n,
      tutorials: tutorials.n,
      code: live.filter((l) => l.kind === "code").length,
      design: live.filter((l) => l.kind === "design").length,
    }).toEqual({
      questions: manifest.questions,
      open: manifest.open_questions,
      topics: manifest.topics,
      tutorials: manifest.documents.tutorials,
      code: manifest.documents.code - 1, // one of them is the plan
      design: manifest.documents.arch - 1,
    });
  });

  test("no text is lost on the way", async () => {
    type Raw = Record<string, unknown> & { id: string };
    const exported = files.packs.flatMap((p) => (p.data as { questions: Raw[] }).questions);
    const stored = new Map((await db.select().from(question)).map((q) => [q.id, q]));
    for (const raw of exported) {
      const row = stored.get(raw.id)!;
      const { answer, example, ...body } = row.body as Record<string, unknown>;
      const { wrong, ...rest } = body;
      const back: Record<string, unknown> = {
        ...rest,
        id: row.id,
        track: row.trackId,
        topic: row.tag,
        level: row.level,
        syl: row.topicId,
        q: row.prompt,
        a: answer,
      };
      if (wrong) back.x = wrong;
      if (example) back.ex = example;
      if (row.tutorialId) back.tut = row.tutorialId;
      if (row.type === "open") back.type = "open";
      expect(back).toEqual(raw);
    }
  });

  test("a second import changes nothing", async () => {
    const before = await dump(db);
    const second = await importContent(db, readContent("seed"));
    expect(new Set(second.items.map((item) => item.result))).toEqual(new Set(["unchanged"]));
    expect(await dump(db)).toEqual(before);
  });
});

describe("a small export", () => {
  let db: Database;
  beforeEach(async () => {
    db = await createTestDb();
  });

  const makeQuestion = (n: number, change: object = {}) => ({
    id: `java-00${n}`,
    track: "java",
    topic: "Records",
    level: 2,
    syl: "java-01",
    q: `Question number ${n}?`,
    a: "right",
    x: ["one", "two", "three"],
    why: "Because.",
    ...change,
  });
  const makeTopics = (...ns: number[]) =>
    ns.map((n) => ({ n, title: `Topic ${n}`, focus: "", level: "intro" }));
  const make = (questions: unknown[], topics = makeTopics(1, 2, 3)): ContentExport => ({
    syllabus: [{ name: "java", data: { track: "java", title: "Java", topics } }],
    tutorials: [],
    packs: [{ name: "p", data: { id: "p", title: "P", added: "2026-12-01", questions } }],
    code: [],
    arch: [],
  });
  const reasons = (report: Awaited<ReturnType<typeof importContent>>) =>
    Object.fromEntries(report.rejected.map((item) => [item.id, item.detail]));

  test("a bad question is rejected with a reason, the others are saved", async () => {
    const report = await importContent(
      db,
      make([
        makeQuestion(1),
        makeQuestion(2, { x: ["one", "one ", "three"] }),
        makeQuestion(3, { x: ["one", "right", "three"] }),
        makeQuestion(4, { syl: "java-99" }),
        makeQuestion(5, { doc: { title: "Docs", url: "http://example.com" } }),
        makeQuestion(6, { q: "QUESTION  number 1" }),
        makeQuestion(7, { extra: true }),
        makeQuestion(8, { tut: "java-02" }),
        makeQuestion(1),
        "nonsense",
      ]),
    );
    expect(reasons(report)).toEqual({
      "java-002": "wrong: wrong options must be different",
      "java-003": "wrong: a wrong option equals the answer",
      "java-004": "topic java-99 does not exist",
      "java-005": "doc.url: must be an https link",
      "java-006": "same text as question java-001",
      "java-007": expect.stringContaining("extra"),
      "java-008": "tutorial java-02 does not exist",
      "java-001": "this id occurs twice in the export",
      "p, question 10": expect.stringContaining("expected object"),
    });
    expect((await db.select().from(question)).map((q) => q.id)).toEqual(["java-001"]);
  });

  test("a repeated rejection is logged once", async () => {
    const files = make([makeQuestion(1, { why: " " })]);
    await importContent(db, files);
    const before = await dump(db);
    const second = await importContent(db, files);
    expect(second.rejected).toHaveLength(1);
    expect(await dump(db)).toEqual(before);
  });

  test("a changed question is updated, its status and date are kept", async () => {
    await importContent(db, make([makeQuestion(1)]));
    await db.update(question).set({ status: "retired" });
    const [before] = await db.select().from(question);
    const report = await importContent(db, make([makeQuestion(1, { why: "Better reason." })]));
    expect(report.counts().question).toMatchObject({ updated: 1, unchanged: 0 });
    const [after] = await db.select().from(question);
    expect(after).toEqual({ ...before, body: { ...before.body, why: "Better reason." } });
    const log = await db.select().from(contentImport).where(eq(contentImport.contentId, "java-001"));
    expect(log.map((row) => row.result)).toEqual(["created", "updated"]);
  });

  test("topics can change places", async () => {
    await importContent(db, make([makeQuestion(1)], makeTopics(1, 2, 3)));
    const report = await importContent(db, make([makeQuestion(1)], makeTopics(3, 4, 1, 2)));
    expect(report.counts().topic).toEqual({ created: 1, updated: 3, unchanged: 0, rejected: 0 });
    const topics = await db.select().from(topic).orderBy(topic.position);
    expect(topics.map((t) => t.id)).toEqual(["java-03", "java-04", "java-01", "java-02"]);
  });

  test("a planned lesson goes live when its text arrives", async () => {
    const real = readContent("seed");
    const plan = real.code.filter((file) => file.name === "plan");
    await importContent(db, { ...make([makeQuestion(1)]), code: plan });
    const spring = () => db.select().from(lesson).where(eq(lesson.id, "spring-01"));
    expect((await spring())[0]).toMatchObject({ status: "planned", body: null });

    await importContent(db, { ...make([makeQuestion(1)]), code: real.code });
    expect((await spring())[0]).toMatchObject({ status: "live", minutes: expect.any(Number) });

    // an older export without the text must not take it away
    await importContent(db, { ...make([makeQuestion(1)]), code: plan });
    expect((await spring())[0].body).not.toBeNull();
  });
});
