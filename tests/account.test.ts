import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";

import type { Database } from "@/db/client";
import * as schema from "@/db/schema";
import { deleteAccount, exportAccount } from "@/services/account";
import { retireContent, saveExplanations } from "@/services/authoring";
import { chooseTrack, getChosenTracks, getTopicStates, setTopicState, startAccount } from "@/services/choices";
import { countUse } from "@/services/limits";
import { finishContent, getDoneOn, getLessons, getTutorials } from "@/services/learning";
import { getPractice, startPractice } from "@/services/practice";
import { getAccuracy, getProgress } from "@/services/progress";
import { extendQuiz, getQuiz, getQuizShares, revealSolution, startQuiz, submitAnswer } from "@/services/quiz";
import { getOpenReports, reportQuestion, resolveReports } from "@/services/reports";
import { getSource } from "@/services/explanations";
import { getSettings, hasSettings, saveSettings } from "@/services/users";

import { createFilledDb, dump, personalTables as personal } from "./db";
import { guided } from "./fixtures/guided";

let db: Database;
beforeEach(async () => {
  db = await createFilledDb();
  const { sourceHash } = (await getSource(db, "question", "design-o01"))!;
  await saveExplanations([{ type: "question", id: "design-o01", variant: "guided", sourceHash, body: guided }], {}, db);
});

/** At least one row in every table that can hold something about a user. */
async function live(userId: string) {
  const email = `${userId}@example.com`;
  await startAccount(userId, { level: "mid", timezone: "Europe/Vienna", tracks: ["java"] }, db);
  await setTopicState(userId, ["java-02"], "priority", db);
  await finishContent(userId, "tutorial", "java-01", db);
  await startQuiz(userId, "daily", db);
  const quiz = await getQuiz(userId, "daily", db);
  if (quiz.status !== "question") throw new Error(quiz.status);
  const { sessionId, question: q } = quiz;
  await submitAnswer(userId, { sessionId, questionId: q.id, given: { option: 0 } }, db);
  await startPractice(userId, "design-o01", db);
  await reportQuestion(userId, q.id, `Typo, says ${userId}`, db);
  await countUse("action", userId, db);
  await countUse("link", email, db);

  const soon = new Date(Date.now() + 60_000);
  const now = new Date();
  await db.insert(schema.session).values({ id: `s-${userId}`, userId, token: `token-${userId}`, expiresAt: soon, updatedAt: now });
  await db.insert(schema.account).values({ id: `a-${userId}`, userId, accountId: "x", providerId: "google", accessToken: `token-g-${userId}`, updatedAt: now });
  await db.insert(schema.verification).values([
    { id: `v1-${userId}`, identifier: "magic-link:x", value: JSON.stringify({ type: "magic-link", email: email.toUpperCase() }), expiresAt: soon },
    { id: `v2-${userId}`, identifier: "code", value: JSON.stringify({ userId }), expiresAt: soon },
  ]);
  await db.insert(schema.invitation).values({ email, expiresAt: soon }); // left over from the registration
  await db.insert(schema.oauthClient).values({ id: "c", clientId: "claude", redirectUris: [] }).onConflictDoNothing();
  await db.insert(schema.oauthConsent).values({ id: `o-${userId}`, userId, clientId: "claude", scopes: ["content"], createdAt: now, updatedAt: now });
  await db.insert(schema.oauthRefreshToken).values({ id: `r-${userId}`, userId, clientId: "claude", token: `token-r-${userId}`, scopes: [], createdAt: now, expiresAt: soon });
  await db.insert(schema.oauthAccessToken).values({ id: `t-${userId}`, userId, clientId: "claude", token: `token-t-${userId}`, scopes: [], createdAt: now, expiresAt: soon });
  return { sessionId, questionId: q.id };
}

/** Everything the pages show to one user. */
const see = async (userId: string) => ({
  settings: [await getSettings(userId, db), await hasSettings(userId, db)],
  tracks: await Promise.all((["quiz", "tutorial", "code", "design"] as const).map((area) => getChosenTracks(userId, area, db))),
  topics: [...(await getTopicStates(userId, db))],
  tutorials: await getTutorials(userId, db),
  lessons: [await getLessons(userId, "code", db), await getLessons(userId, "design", db)],
  doneOn: await getDoneOn(userId, "tutorial", "java-01", db),
  quiz: [await getQuiz(userId, "daily", db), await getQuiz(userId, "mix", db)],
  practice: await getPractice(userId, "design-o01", db),
  shares: await getQuizShares(userId, db),
  progress: await getProgress(userId, db),
  accuracy: await getAccuracy(userId, db),
  data: { ...(await exportAccount(userId, db)), exportedAt: null },
});

const rowsOf = async (userId: string) =>
  Object.fromEntries(Object.entries(await dump(db)).map(([name, rows]) => [name, rows.filter((row) => row.includes(userId))]));

describe("two users", () => {
  test("nothing one user does shows up for the other", async () => {
    const before = await see("bob");
    await live("ann");
    expect(await see("bob")).toEqual(before);
    expect(JSON.stringify(await see("bob"))).not.toMatch(/\bann\b/);
  });

  test("nothing one user does changes the other's rows", async () => {
    const { sessionId, questionId } = await live("ann");
    const before = await rowsOf("ann");
    const items = await db.select().from(schema.sessionItem);

    await expect(submitAnswer("bob", { sessionId, questionId, given: { option: 1 } }, db)).rejects.toThrow("not part of your set");
    await expect(revealSolution("bob", sessionId, questionId, db)).rejects.toThrow("not part of your set");
    await expect(reportQuestion("bob", questionId, "x", db)).rejects.toThrow("not part of your set");
    await expect(extendQuiz("bob", "daily", db)).rejects.toThrow();
    await saveSettings("bob", { level: "junior", quiet: true }, db);
    await chooseTrack("bob", "quiz", "java", false, db);
    await setTopicState("bob", ["java-02"], "off", db);
    await finishContent("bob", "tutorial", "java-01", db);
    await startAccount("bob", { level: "junior", timezone: "UTC", tracks: ["design"] }, db);
    await startQuiz("bob", "daily", db);
    await deleteAccount("bob", db);

    expect(await rowsOf("ann")).toEqual(before);
    expect(await db.select().from(schema.sessionItem)).toEqual(items);
  });
});

describe("the export", () => {
  test("has something from every table about the user, but no secrets and nobody else", async () => {
    const { questionId } = await live("ann");
    await live("bob");
    await db.update(schema.user).set({ image: "https://example.com/ann.jpg" }).where(eq(schema.user.id, "ann")); // from Google
    const data = (await exportAccount("ann", db))!;
    expect(data).toMatchObject({
      profile: { email: "ann@example.com", role: "user", image: "https://example.com/ann.jpg" },
      settings: { level: "mid", timezone: "Europe/Vienna" },
      reports: [{ questionId, text: "Typo, says ann" }],
      sets: [{ questions: expect.arrayContaining([expect.objectContaining({ questionId })]) }],
      programsWithAccess: [{ program: "claude" }],
      signInMethods: [{ provider: "google", accountId: "x" }],
    });
    for (const [name, value] of Object.entries(data)) if (Array.isArray(value)) expect(value.length, name).toBeGreaterThan(0);
    const text = JSON.stringify(data);
    expect(text).not.toContain("token-");
    expect(text).not.toContain("bob");
  });

  test("knows every table that belongs to a user", () => {
    // A new table fails here until it is in the export, or in this list for a reason.
    const secrets = ["oauth_refresh_token", "oauth_access_token"];
    const shared = ["oauth_client"];
    expect(personal.filter((name) => ![...secrets, ...shared].includes(name)).sort()).toEqual([
      "account",
      "answer",
      "content_done",
      "daily_progress",
      "oauth_consent",
      "practice",
      "question_report",
      "quiz_session",
      "review_card",
      "session",
      "topic_choice",
      "track_choice",
      "user_settings",
    ]);
  });
});

test("a deleted account leaves nothing behind", async () => {
  const empty = await dump(db);
  await live("ann");
  const filled = await dump(db);
  for (const name of personal.filter((name) => name !== "oauth_client")) expect(filled[name].length, name).toBeGreaterThan(empty[name].length);

  await deleteAccount("ann", db);
  const after = await dump(db);
  expect(JSON.stringify(after)).not.toMatch(/\bann\b/i);
  // The program is not hers, and her row is the only one that was there before.
  expect({ ...after, oauth_client: [] }).toEqual({ ...empty, user: empty.user.filter((row) => !row.includes("ann")) });
});

test("deleting keeps the sign-in links of similar addresses", async () => {
  const expiresAt = new Date(Date.now() + 60_000);
  const value = JSON.stringify({ type: "magic-link", email: "joann@example.com" });
  await db.insert(schema.verification).values({ id: "v", identifier: "magic-link:y", value, expiresAt });
  await deleteAccount("ann", db);
  expect(await db.$count(schema.verification)).toBe(1);
});

describe("the first steps", () => {
  test("one choice counts for all sections that have the area", async () => {
    expect(await hasSettings("ann", db)).toBe(false);
    await startAccount("ann", { level: "junior", timezone: "America/New_York", tracks: ["java", "nope"] }, db);
    expect(await hasSettings("ann", db)).toBe(true);
    expect(await getSettings("ann", db)).toMatchObject({ level: "junior", timezone: "America/New_York", mode: "quiz" });
    const chosen = async (area: "quiz" | "tutorial" | "code" | "design") =>
      (await getChosenTracks("ann", area, db)).filter((t) => t.isChosen).map((t) => t.id);
    expect(await chosen("quiz")).toEqual(["java"]);
    expect(await chosen("tutorial")).toEqual(["java"]);
    expect(await chosen("code")).toEqual(["java"]);
    expect(await chosen("design")).toEqual(["aws", "gcp"]);
  });

  test("an unknown area alone is refused and changes nothing", async () => {
    await expect(startAccount("ann", { level: "mid", timezone: "UTC", tracks: ["nope"] }, db)).rejects.toThrow("at least one");
    expect(await hasSettings("ann", db)).toBe(false);
  });
});

test("a report can be corrected, is closed once, and comes back when reported again", async () => {
  const { questionId } = await live("ann");
  await reportQuestion("ann", questionId, "The answer is wrong", db);
  const [report] = await getOpenReports(db);
  expect(report).toMatchObject({ question: { id: questionId }, texts: ["The answer is wrong"] });
  expect(JSON.stringify(report)).not.toContain("ann@");
  await resolveReports(questionId, db);
  expect(await getOpenReports(db)).toEqual([]);
  await reportQuestion("ann", questionId, "Still wrong", db);
  expect(await getOpenReports(db)).toMatchObject([{ texts: ["Still wrong"] }]);
  // However a question is hidden, nobody has to look at its reports any more.
  await retireContent("question", questionId, { reason: "wrong" }, db);
  expect(await getOpenReports(db)).toEqual([]);
});
