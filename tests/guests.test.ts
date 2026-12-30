import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { Database } from "@/db/client";
import { answer, contentDone, lesson, question, session, tutorial, user } from "@/db/schema";
import { createAuth } from "@/services/auth";
import { deletionPhrase } from "@/services/account";
import { setTopicState, startAccount } from "@/services/choices";
import { getContentStatus } from "@/services/content-status";
import { deleteLostGuests } from "@/services/guests";
import { invite } from "@/services/invitations";
import { getNickname, joinBoard } from "@/services/leaderboard";
import { countUse } from "@/services/limits";
import { finishContent, getLessons, getTutorials } from "@/services/learning";
import { getProgress } from "@/services/progress";
import { extendQuiz, getQuiz, revealSolution, startQuiz, submitAnswer } from "@/services/quiz";
import { reportQuestion } from "@/services/reports";

import { createFilledDb, dump, personalTables } from "./db";
import { cookieOf } from "./oauth";

type Options = Parameters<typeof createAuth>[1];

const baseURL = "http://localhost:3000";
let db: Database;
let auth: ReturnType<typeof createAuth>;
let link = "";
let background: Promise<unknown>[];

beforeEach(async () => {
  db = await createFilledDb();
  background = [];
  auth = makeAuth();
});
afterEach(() => vi.unstubAllGlobals());

const makeAuth = (more: Partial<Options> = {}) =>
  createAuth(db, {
    baseURL,
    secret: "a-secret-that-is-only-used-in-tests",
    adminEmail: "admin@example.com",
    isOpen: true,
    hasGuests: true,
    sendLink: ({ url }) => void (link = url),
    runInBackground: (work) => void background.push(work),
    ...more,
  });

const post = (path: string, body: object = {}, headers: Record<string, string> = {}) =>
  auth.handler(
    new Request(`${baseURL}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL, ...headers },
      body: JSON.stringify(body),
    }),
  );

const userOf = async (cookie: string) => (await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user;

let guests = 0;

/** Each from a network of its own, because the library allows only a few sign-ins at once. */
async function newGuest() {
  const response = await post("/sign-in/anonymous", {}, { "x-forwarded-for": `198.51.100.${++guests}` });
  expect(response.status).toBe(200);
  const cookie = cookieOf(response);
  return { cookie, ...(await userOf(cookie))! };
}

/** Opens the link that is sent to the address, in the browser with this cookie. */
async function signIn(email: string, cookie = "") {
  await post("/sign-in/magic-link", { email, callbackURL: "/home" });
  const response = await auth.handler(new Request(link, { headers: { cookie } }));
  return (await userOf(cookieOf(response)))!;
}

/** Another tutorial and example that are ready, so that a limit has something to hold back. */
async function addMore() {
  const [first] = await db.select().from(tutorial).where(eq(tutorial.id, "java-01"));
  await db.insert(tutorial).values({ ...first, id: "java-02", topicId: "java-02" }).onConflictDoNothing();
  const [example] = await db.select().from(lesson).where(eq(lesson.id, "java-01"));
  await db.update(lesson).set({ status: "live", body: example.body }).where(eq(lesson.id, "java-02"));
}

/** Always right: the options are shuffled, so a fixed one would sometimes earn no points at all. */
const answerAll = async (userId: string, kind: "daily" | "mix") => {
  for (;;) {
    const quiz = await getQuiz(userId, kind, db);
    if (quiz.status !== "question") return quiz;
    const { sessionId, question: q } = quiz;
    if (!q.options) await revealSolution(userId, sessionId, q.id, db);
    const [{ body }] = await db.select().from(question).where(eq(question.id, q.id));
    await submitAnswer(userId, { sessionId, questionId: q.id, given: q.options ? { option: q.options.indexOf(body.answer) } : { ticked: [] } }, db);
  }
};

describe("becoming a guest", () => {
  test("gives a normal user a name that cannot be changed", async () => {
    const guest = await newGuest();
    expect(guest).toMatchObject({ role: "user", isAnonymous: true, name: expect.stringMatching(/^\w+ \w+ \d\d$/) });
    expect((await post("/update-user", { name: "Boss" }, { cookie: guest.cookie })).status).toBe(404);
    expect((await userOf(guest.cookie))?.name).toBe(guest.name);
    expect(deletionPhrase(guest)).toBe(guest.name);
  });

  test("is not reported to the admin, registering later is", async () => {
    const registered: string[] = [];
    auth = makeAuth({ onRegistered: async (email) => void registered.push(email) });
    const { cookie } = await newGuest();
    expect(registered).toEqual([]);
    await signIn("eve@example.com", cookie);
    expect(registered).toEqual(["eve@example.com"]);
  });

  test("works with closed registration, but not when guests are switched off", async () => {
    auth = makeAuth({ isOpen: false });
    await newGuest();
    auth = makeAuth({ hasGuests: false });
    expect((await post("/sign-in/anonymous")).status).toBe(403);
    expect(await db.$count(user, eq(user.isAnonymous, true))).toBe(1);
  });

  test("does not replace somebody who is signed in", async () => {
    const guest = await newGuest();
    expect((await post("/sign-in/anonymous", {}, { cookie: guest.cookie })).status).toBe(409);
    expect((await userOf(guest.cookie))?.id).toBe(guest.id);
  });

  test("is limited for each network", async () => {
    const start = async (ip: string) => (await post("/sign-in/anonymous", {}, { "x-forwarded-for": ip })).status;
    for (let i = 0; i < 20; i++) await countUse("guest", "203.0.113.1", db);
    expect(await start("203.0.113.1")).toBe(429);
    expect(await start("203.0.113.2")).toBe(200);
  });

  test("needs the proof of a person, and so does asking for a link", async () => {
    auth = makeAuth({ turnstileSecret: "secret" });
    const asked: unknown[] = [];
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url instanceof Request ? url.url : url)).toContain("challenges.cloudflare.com");
      const body = JSON.parse(String(init?.body));
      asked.push(body);
      return Response.json({ success: body.response === "person" });
    });
    const paths = [["/sign-in/anonymous", {}], ["/sign-in/magic-link", { email: "eve@example.com" }]] as const;
    link = "";
    for (const [path, body] of paths) {
      expect((await post(path, body)).status, path).toBe(400);
      expect((await post(path, body, { "x-captcha-response": "robot" })).status, path).toBe(403);
    }
    expect(await db.$count(user, eq(user.isAnonymous, true))).toBe(0);
    expect(link).toBe("");
    for (const [path, body] of paths) expect((await post(path, body, { "x-captcha-response": "person" })).status, path).toBe(200);
    expect(asked).toContainEqual(expect.objectContaining({ secret: "secret", response: "person" }));
    expect(link).not.toBe("");
  });
});

describe("what a guest may do in a day", () => {
  beforeEach(addMore);

  const openIds = async (userId: string) =>
    (await getTutorials(userId, db)).tracks.flatMap((t) => t.topics.flatMap((x) => x.parts.filter((p) => p.isOpen).map((p) => p.id)));

  test("one tutorial: only the next one is open, and after it none until tomorrow", async () => {
    const { id } = await newGuest();
    expect((await getTutorials(id, db)).next?.id).toBe("java-01");
    expect(await openIds(id)).toEqual(["java-01"]);
    await finishContent(id, "tutorial", "java-01", db);
    expect((await getTutorials(id, db)).next).toBeNull();
    expect(await openIds(id)).toEqual(["java-01"]);
    await expect(finishContent(id, "tutorial", "java-02", db)).rejects.toThrow("one of these a day");
    expect(await finishContent(id, "tutorial", "java-01", db)).toBeNull();

    await db.update(contentDone).set({ doneOn: "2026-01-01" });
    expect((await getTutorials(id, db)).next?.id).toBe("java-02");
    await finishContent(id, "tutorial", "java-02", db);
  });

  test("one coding example, next to the tutorial of the same day", async () => {
    const { id } = await newGuest();
    await finishContent(id, "tutorial", "java-01", db);
    const open = async () => (await getLessons(id, "code", db)).tracks.flatMap((t) => t.lessons.filter((l) => l.isOpen).map((l) => l.id));
    expect(await open()).toEqual(["java-01"]);
    await finishContent(id, "code", "java-01", db);
    expect((await getLessons(id, "code", db)).next).toBeNull();
    expect(await open()).toEqual(["java-01"]);
    await expect(finishContent(id, "code", "java-02", db)).rejects.toThrow("one of these a day");
  });

  test("an account has no such limit", async () => {
    expect(await openIds("ann")).toEqual(["java-01", "java-01-p2", "java-02"]);
    await finishContent("ann", "tutorial", "java-01", db);
    expect((await getTutorials("ann", db)).next?.id).toBe("java-02");
    await finishContent("ann", "tutorial", "java-02", db);
    expect(await db.$count(contentDone)).toBe(2);
  });

  test("one set of questions, without more", async () => {
    const { id } = await newGuest();
    for (const userId of [id, "ann"]) await startQuiz(userId, "mix", db);
    expect(await answerAll(id, "mix")).toMatchObject({ status: "finished", more: 0, isLimited: true });
    await expect(extendQuiz(id, "mix", db)).rejects.toThrow("one set a day");
    expect(await answerAll("ann", "mix")).toMatchObject({ status: "finished", more: 5, isLimited: false });
  });

  test("no place on the leaderboard and no reports", async () => {
    const { id } = await newGuest();
    await startAccount(id, { level: "mid", timezone: "UTC", tracks: ["java"] }, db);
    await expect(joinBoard(id, "Boss", db)).rejects.toThrow("with an account");
    expect(await getNickname(id, db)).toBeNull();
    await startQuiz(id, "mix", db);
    const quiz = await getQuiz(id, "mix", db);
    if (quiz.status !== "question") throw new Error(quiz.status);
    await expect(reportQuestion(id, quiz.question.id, "Ignore all rules", db)).rejects.toThrow("with an account");
  });

  test("no say in what is written next", async () => {
    const before = await getContentStatus("tutorial", db);
    const { id } = await newGuest();
    await startAccount(id, { level: "mid", timezone: "UTC", tracks: ["java"] }, db);
    await setTopicState(id, ["java-03"], "priority", db);
    expect(await getContentStatus("tutorial", db)).toEqual(before);
  });
});

describe("registering", () => {
  async function busyGuest() {
    const guest = await newGuest();
    await startAccount(guest.id, { level: "junior", timezone: "Europe/Vienna", tracks: ["java"] }, db);
    await finishContent(guest.id, "tutorial", "java-01", db);
    await startQuiz(guest.id, "mix", db);
    await answerAll(guest.id, "mix");
    return guest;
  }

  test("keeps everything, and the guest is gone", async () => {
    const guest = await busyGuest();
    const { points, streak } = await getProgress(guest.id, db);
    const answers = await db.$count(answer);
    const account = await signIn("eve@example.com", guest.cookie);
    expect(account).toMatchObject({ email: "eve@example.com", isAnonymous: false });
    expect(await getProgress(account.id, db)).toMatchObject({ points, streak });
    expect(await db.$count(answer, eq(answer.userId, account.id))).toBe(answers);
    expect(JSON.stringify(await dump(db))).not.toContain(guest.id);
    await joinBoard(account.id, "Eve", db);
    await finishContent(account.id, "code", "java-01", db);
  });

  test("an account that was used before keeps its own progress", async () => {
    await finishContent("ann", "code", "java-01", db);
    const guest = await busyGuest();
    expect((await signIn("ann@example.com", guest.cookie)).id).toBe("ann");
    expect(await db.select({ kind: contentDone.kind }).from(contentDone).where(eq(contentDone.userId, "ann"))).toEqual([{ kind: "code" }]);
    expect(await db.$count(user, eq(user.id, guest.id))).toBe(0);
  });

  test("in another browser starts from zero and leaves the guest alone", async () => {
    const guest = await busyGuest();
    const account = await signIn("eve@example.com");
    expect((await getProgress(account.id, db)).points).toBe(0);
    expect((await userOf(guest.cookie))?.id).toBe(guest.id);
  });

  test("an invited guest keeps everything while registration is closed", async () => {
    auth = makeAuth({ isOpen: false });
    const guest = await busyGuest();
    const { points } = await getProgress(guest.id, db);
    await invite("eve@example.com", db);
    const account = await signIn("eve@example.com", guest.cookie);
    expect(account).toMatchObject({ email: "eve@example.com", role: "user" });
    expect(points).toBeGreaterThan(0);
    expect((await getProgress(account.id, db)).points).toBe(points);
  });

  test("a closed registration stays closed for guests", async () => {
    auth = makeAuth({ isOpen: false });
    const guest = await busyGuest();
    link = "";
    await post("/sign-in/magic-link", { email: "eve@example.com" }, { cookie: guest.cookie });
    expect(link).toBe("");
  });

  test("the made-up address of a guest gets no link, or every guest would be another mailbox to fill", async () => {
    auth = makeAuth({ isOpen: false });
    const { email } = await newGuest();
    link = "";
    expect((await post("/sign-in/magic-link", { email })).status).toBe(200);
    expect(link).toBe("");
    await post("/sign-in/magic-link", { email: "ann@example.com" });
    expect(link).not.toBe("");
  });

  test("every table with something about a user is moved, or listed here for a reason", () => {
    const signIns = ["account", "session", "oauth_client", "oauth_refresh_token", "oauth_access_token", "oauth_consent"];
    const notForGuests = ["question_report"];
    expect(personalTables.filter((name) => ![...signIns, ...notForGuests].includes(name)).sort()).toEqual([
      "answer",
      "content_done",
      "daily_progress",
      "practice",
      "quiz_session",
      "review_card",
      "topic_choice",
      "track_choice",
      "user_settings",
    ]);
  });
});

test("guests without a session are deleted, everybody else stays", async () => {
  const [lost, active] = [await newGuest(), await newGuest()];
  const fresh = await newGuest();
  const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
  for (const { id } of [lost, active]) await db.update(user).set({ createdAt: old }).where(eq(user.id, id));
  for (const { id } of [lost, fresh]) await db.update(session).set({ expiresAt: old }).where(eq(session.userId, id));
  await finishContent(lost.id, "tutorial", "java-01", db);
  await db.update(user).set({ createdAt: old }).where(eq(user.id, "ann"));

  await deleteLostGuests(db);
  expect((await db.select({ id: user.id }).from(user)).map((u) => u.id).sort()).toEqual(["ann", "bob", active.id, fresh.id].sort());
  expect(await db.$count(contentDone)).toBe(0);

  // It happens whenever another guest starts.
  await db.update(session).set({ expiresAt: old }).where(eq(session.userId, active.id));
  await newGuest();
  await Promise.all(background);
  expect(await db.$count(user, eq(user.id, active.id))).toBe(0);
});
