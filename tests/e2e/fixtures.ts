import { randomUUID } from "node:crypto";

import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

import { defaultTimezone } from "@/config/settings";
import * as schema from "@/db/schema";
import { localDay, weekOf } from "@/domain/day";
import { createAuth } from "@/services/auth";

import { authSecret, baseURL, databaseUrl } from "./env";

export type Db = ReturnType<typeof connect>;
const connect = () => drizzle(databaseUrl, { schema });

/** Every test comes from an address of its own, so that they do not use up each other's limit. */
const someAddress = () => `10.${Array.from({ length: 3 }, () => Math.floor(Math.random() * 256)).join(".")}`;

/** Asks for a sign-in link as the page does. The server prints it, so an app with the same database and secret takes its place. */
export async function linkFor(db: Db, email: string, { adminEmail = "nobody@example.com", isOpen = false } = {}) {
  let link = "";
  const auth = createAuth(db, { baseURL, secret: authSecret, adminEmail, isOpen, sendLink: ({ url }) => void (link = url) });
  const headers = { "content-type": "application/json", origin: baseURL, "x-forwarded-for": someAddress() };
  await auth.handler(
    new Request(`${baseURL}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, callbackURL: "/home" }),
    }),
  );
  return { link, open: () => auth.handler(new Request(link, { headers })) };
}

/** Creates an account through a real sign-in link and signs the browser in. */
async function signIn(db: Db, context: BrowserContext, role: "admin" | "user") {
  const email = `${randomUUID()}@example.com`;
  const { open } = await linkFor(db, email, { isOpen: true, ...(role === "admin" && { adminEmail: email }) });
  const response = await open();
  await context.addCookies(
    response.headers.getSetCookie().map((cookie) => {
      const [pair] = cookie.split(";");
      const at = pair.indexOf("=");
      return { name: pair.slice(0, at), value: pair.slice(at + 1), url: baseURL };
    }),
  );
  const [{ id }] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
  return { id, email };
}

type User = { id: string; email: string };

/**
 * `signedInPage` belongs to a new `user`, so every test has its own day. This
 * one is an admin past the first steps. `newcomer` is a normal user in a second
 * browser who has just registered.
 */
export const test = base.extend<{ user: User; signedInPage: Page; newcomer: User & { page: Page } }, { db: Db }>({
  extraHTTPHeaders: async ({}, provide) => provide({ "x-forwarded-for": someAddress() }),
  db: [
    async ({}, use) => {
      const db = connect();
      await use(db);
      await db.$client.end();
    },
    { scope: "worker" },
  ],
  user: async ({ db, context }, provide) => {
    const user = await signIn(db, context, "admin");
    await db.insert(schema.userSettings).values({ userId: user.id });
    await provide(user);
  },
  // `user` comes first: it signs the browser in
  signedInPage: async ({ user, page }, provide) => provide(user && page),
  newcomer: async ({ db, browser, contextOptions }, provide) => {
    const context = await browser.newContext({ ...contextOptions, baseURL });
    const user = await signIn(db, context, "user");
    await provide({ ...user, page: await context.newPage() });
    await context.close();
  },
});

export { expect };

/** Today's mixed practice with these questions, in this order. */
export async function startMix(db: Db, userId: string, questionIds: string[]) {
  const day = localDay(defaultTimezone);
  const [{ id: sessionId }] = await db.insert(schema.quizSession).values({ userId, kind: "mix", day, mode: "quiz", required: questionIds.length }).returning();
  await db.insert(schema.sessionItem).values(questionIds.map((questionId, position) => ({ sessionId, questionId, position })));
  return sessionId;
}

/** Everything of today but its tutorial, and with `without` one part less. */
export async function finishAllButTutorial(db: Db, userId: string, without?: "design") {
  const day = localDay(defaultTimezone);
  await db.insert(schema.dailyProgress).values({ userId, day, reviewDone: true, mixDone: true });
  const kinds = (["code", "design"] as const).filter((kind) => kind !== without);
  await db.insert(schema.contentDone).values(kinds.map((kind) => ({ userId, kind, contentId: "made-up", doneOn: day })));
}

/** Reads the last tutorial of a third full day in this week: that wins a badge and a medal. */
export async function winBadgeAndMedal(page: Page, db: Db, userId: string) {
  const today = localDay(defaultTimezone);
  const others = weekOf(today).filter((day) => day !== today).slice(0, 2);
  await db.insert(schema.dailyProgress).values(others.map((day) => ({ userId, day, isFull: true })));
  await finishAllButTutorial(db, userId);
  await page.goto("/tutorials/java-01");
  await markAsRead(page, () => expect(page.getByRole("dialog").getByRole("heading", { name: /badge!$/ })).toBeVisible({ timeout: 2000 }));
}

type Played = { tag: string; frames: Keyframe[]; delay: number; /** Where it was placed, as the stars are. */ x: number; y: number };

/** Notes every animation that code starts from the next page load on. A reload begins a new list. */
export async function recordAnimations(page: Page) {
  await page.addInitScript(() => {
    const played: Played[] = [];
    Object.assign(window, { played });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const { left = "", top = "" } = (this as HTMLElement).style;
      const delay = Number((options as KeyframeAnimationOptions).delay ?? 0);
      played.push({ tag: this.tagName.toLowerCase(), frames: frames as Keyframe[], delay, x: parseFloat(left), y: parseFloat(top) });
      return animate.call(this, frames, options);
    };
  });
  return () => page.evaluate(() => (window as unknown as { played: Played[] }).played);
}
/** The stars among them. */
export const isStar = ({ tag }: Played) => tag === "i";

/** Clicks until the page has reacted: before hydration a click does nothing. */
export async function clickUntil(page: Page, name: string | RegExp, result: () => Promise<void>) {
  await expect(async () => {
    const button = page.getByRole("button", { name }).first();
    if (await button.isVisible()) await button.click({ timeout: 1000 });
    await result();
  }).toPass({ timeout: 15_000 });
}

/** Reads to the end of a tutorial, where its button marks it as read, and clicks that. */
export async function markAsRead(page: Page, result: () => Promise<void>) {
  await page.getByRole("link", { name: "All tutorials" }).scrollIntoViewIfNeeded(); // below the end of the text
  await clickUntil(page, "Mark as read", result);
}

/** From the page where visitors become guests to the first steps. */
export const startAsGuest = (page: Page) =>
  clickUntil(page, "Start as a guest", () => expect(page).toHaveURL(/\/welcome$/, { timeout: 3000 }));

/** One of the large numbers on Today. */
export const figure = (page: Page, label: string) => page.locator("main dl > div").filter({ hasText: label }).locator("dd");
