import { existsSync, readFileSync } from "node:fs";

import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import { contentImport, explanation, lesson, question, topic, tutorial } from "@/db/schema";
import { saveLesson, saveQuestions, saveTutorial } from "@/services/authoring";
import { getExamples } from "@/services/content-status";
import { importContent, type ContentExport } from "@/services/import/content";

import { readContent } from "../scripts/read-export";
import { createTestDb, dump } from "./db";
import { exampleExport } from "./fixtures/export";

// The real export is not in the repository, so it is only tested where it exists.
const hasSeed = existsSync("seed/manifest.json");
const exports = [
  { name: "the example export", read: exampleExport },
  ...(hasSeed ? [{ name: "the real export", read: () => readContent("seed") }] : []),
];

describe.each(exports)("$name", ({ name, read }) => {
  const files = read();
  let db: Database;
  let report: Awaited<ReturnType<typeof importContent>>;

  beforeAll(async () => {
    db = await createTestDb();
    report = await importContent(db, files);
  });

  test("every document passes its schema", () => {
    expect(report.rejected).toEqual([]);
  });

  test.skipIf(name !== "the real export")("the database has what the manifest promises", async () => {
    const manifest = JSON.parse(readFileSync("seed/manifest.json", "utf8"));
    const live = await db.select().from(lesson).where(eq(lesson.status, "live"));
    expect({
      questions: await db.$count(question),
      open: await db.$count(question, eq(question.type, "open")),
      topics: await db.$count(topic),
      tutorials: await db.$count(tutorial),
      code: live.filter((l) => l.kind === "code").length,
      design: live.filter((l) => l.kind === "design").length,
      walks: await db.$count(explanation),
    }).toEqual({
      questions: manifest.questions,
      open: manifest.open_questions,
      topics: manifest.topics,
      tutorials: manifest.documents.tutorials,
      code: manifest.documents.code - 1, // one of them is the plan
      design: manifest.documents.arch - 1,
      walks: manifest.documents.walks,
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
    const second = await importContent(db, read());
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
    walks: [],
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
      "java-002": "body.wrong: wrong options must be different",
      "java-003": "body.wrong: a wrong option equals the answer",
      "java-004": "topic java-99 does not exist",
      "java-005": "body.doc.url: must be an https link",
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

  test("a topic that left the syllabus stays, behind the others", async () => {
    const order = async () => (await db.select().from(topic).orderBy(topic.position)).map((t) => t.id);
    await importContent(db, make([makeQuestion(1)], makeTopics(1, 2, 3)));
    await importContent(db, make([makeQuestion(1)], makeTopics(1, 3)));
    expect(await order()).toEqual(["java-01", "java-03", "java-02"]);

    const before = await dump(db);
    await importContent(db, make([makeQuestion(1)], makeTopics(1, 3)));
    expect(await dump(db)).toEqual(before);

    await importContent(db, make([makeQuestion(1)], makeTopics(4, 1)));
    expect(await order()).toEqual(["java-04", "java-01", "java-03", "java-02"]);
  });

  test("lessons can leave the plan and change tracks", async () => {
    const planOf = (...items: string[][]) => ({
      ...make([makeQuestion(1)]),
      arch: [
        {
          name: "plan",
          data: {
            kind: "plan",
            items: items.map(([id, track]) => ({ id, track, title: id, focus: "", level: "basic" })),
          },
        },
      ],
    });
    const places = async () =>
      (await db.select().from(lesson).orderBy(lesson.track, lesson.position)).map((l) => `${l.track} ${l.id}`);

    await importContent(db, planOf(["a", "aws"], ["b", "aws"], ["c", "gcp"]));
    await importContent(db, planOf(["b", "aws"], ["c", "gcp"]));
    expect(await places()).toEqual(["aws b", "aws a", "gcp c"]);
    await importContent(db, planOf(["b", "gcp"], ["c", "aws"]));
    expect(await places()).toEqual(["aws c", "aws a", "gcp b"]);
  });

  test("an id that occurs twice is rejected, the rest is saved", async () => {
    const twice = exampleExport();
    twice.syllabus.push({ ...twice.syllabus[0], name: "java copy" });
    twice.tutorials.push({ ...twice.tutorials[0], name: "tutorial copy" });
    twice.code.push({ ...twice.code[1], name: "lesson copy" });
    const { items } = twice.arch[0].data as { items: { id: string }[] };
    items.push(items[0]);

    const report = await importContent(db, twice);
    const reason = "this id occurs twice in the export";
    expect(reasons(report)).toEqual({
      "java copy": reason,
      "tutorial copy": reason,
      "lesson copy": reason,
      [items[0].id]: reason,
    });
    expect(await db.$count(tutorial)).toBe(exampleExport().tutorials.length);
    expect(await db.$count(lesson)).toBe(5);
  });

  test("lessons without a plan are reported", async () => {
    const { code } = exampleExport();
    const report = await importContent(db, {
      ...make([makeQuestion(1)]),
      code: code.filter((file) => file.name !== "plan"),
    });
    expect(reasons(report)).toEqual({ plan: "missing, so 1 written lesson(s) were left out" });
  });

  test("a planned lesson goes live when its text arrives", async () => {
    const real = exampleExport();
    const plan = real.code.filter((file) => file.name === "plan");
    await importContent(db, { ...make([makeQuestion(1)]), code: plan });
    const hello = () => db.select().from(lesson).where(eq(lesson.id, "java-01"));
    expect((await hello())[0]).toMatchObject({ status: "planned", body: null });

    await importContent(db, { ...make([makeQuestion(1)]), code: real.code });
    expect((await hello())[0]).toMatchObject({ status: "live", minutes: expect.any(Number) });

    // an older export without the text must not take it away
    await importContent(db, { ...make([makeQuestion(1)]), code: plan });
    expect((await hello())[0].body).not.toBeNull();
  });

  test("a walkthrough is not imported for a question that was corrected", async () => {
    const { walks, ...rest } = exampleExport();
    await importContent(db, { ...rest, walks: [] });
    const [open] = ((await getExamples("question", "design", db)) as { id: string; body: object }[]).filter((q) => q.id === "design-o01");
    await saveQuestions([{ ...open, body: { ...open.body, answer: "Another answer" } }], { replace: true }, db);
    const report = await importContent(db, { ...rest, walks });
    expect(report.kept).toContainEqual({ type: "explanation", id: "question:design-o01:walkthrough" });
    expect((await db.select().from(explanation)).map((e) => e.id)).toEqual(["tutorial:java-01:walkthrough"]);
  });

  test("what was corrected through the tools is kept and listed, the rest is updated", async () => {
    await importContent(db, exampleExport());
    const replace = { replace: true };
    const [q] = (await getExamples("question", "java", db)) as { id: string; body: object }[];
    const [t] = (await getExamples("tutorial", undefined, db)) as { id: string; body: object }[];
    const [l] = (await getExamples("design", undefined, db)) as { id: string; body: object }[];
    await saveQuestions([{ ...q, body: { ...q.body, about: "Corrected." } }], replace, db);
    await saveTutorial({ ...t, title: "Corrected" }, replace, db);
    await saveLesson("design", { ...l, minutes: 77 }, replace, db);

    const next = exampleExport();
    const plan = next.arch[0].data as { items: { id: string; title: string }[] };
    plan.items.find((item) => item.id === l.id)!.title = "New title in the plan";
    const other = next.packs[1].data as { questions: { why: string }[] };
    other.questions[0].why = "Newer reason.";
    const report = await importContent(db, next);

    expect(report.kept).toEqual([
      { type: "tutorial", id: t.id },
      { type: "question", id: q.id },
      { type: "design", id: l.id },
      { type: "explanation", id: `tutorial:${t.id}:walkthrough` }, // it belongs to the text before the correction
    ]);
    expect((await db.select().from(tutorial).where(eq(tutorial.id, t.id)))[0].title).toBe("Corrected");
    expect((await db.select().from(question).where(eq(question.id, q.id)))[0].body.about).toBe("Corrected.");
    expect((await db.select().from(lesson).where(eq(lesson.id, l.id)))[0]).toMatchObject({ minutes: 77, title: "New title in the plan" });
    expect((await db.select().from(question).where(eq(question.id, "tq-java-01-1")))[0].body.why).toBe("Newer reason.");
  });
});
