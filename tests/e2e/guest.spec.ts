import { eq } from "drizzle-orm";

import { contentDone, session, topicChoice, tutorial, user as users } from "@/db/schema";

import { clickUntil, expect, markAsRead, startAsGuest, test } from "./fixtures";

test("a visitor starts without an account and gets one of everything", async ({ page, db }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try it without an account" }).click();
  await expect(page).toHaveURL(/\/try$/);
  await startAsGuest(page);
  const start = page.getByRole("button", { name: "Start with my first tutorial" });
  await clickUntil(page, "Java", () => expect(start).toBeEnabled({ timeout: 1000 }));
  await start.click();
  await expect(page).toHaveURL(/\/tutorials\/java-01$/);
  await markAsRead(page, () => expect(page.getByText("Its questions are part of your daily review.")).toBeVisible({ timeout: 2000 }));

  // Otherwise a guest could finish, undo and open another one.
  await expect(page.getByRole("button", { name: "Mark as not read" })).toHaveCount(0);

  // The second part exists, but not for a guest who has read today's.
  expect(await db.$count(tutorial, eq(tutorial.id, "java-01-p2"))).toBe(1);
  await page.goto("/tutorials/java-01-p2");
  await expect(page.getByRole("heading", { name: "Not for today" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as read" })).toHaveCount(0);
  await page.goto("/tutorials/java-01");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Not for today");

  await page.goto("/review");
  await clickUntil(page, "Start today’s review", () => expect(page.locator("[data-question]")).toBeVisible({ timeout: 2000 }));
  await expect(page.getByRole("button", { name: /report/i })).toHaveCount(0);

  await page.goto("/leaderboard");
  await expect(page.getByText("Guests can look at the board.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Join the leaderboard" })).toHaveCount(0);

  await page.goto("/home");
  await expect(page.getByText("1 of 5 done")).toBeVisible();
  const name = await page.getByText(/^Hello /).locator("strong").innerText();
  expect(name).toMatch(/^\w+ \w+ \d\d$/);

  // Somebody who is signed in already does not become another guest.
  await page.goto("/try");
  await clickUntil(page, "Start as a guest", () => expect(page).toHaveURL(/\/home$/, { timeout: 3000 }));
  await expect(page.getByText(`Hello ${name}!`)).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByLabel("Nickname")).toHaveCount(0);
  const confirm = page.getByRole("button", { name: "Delete everything" });
  await clickUntil(page, "Delete my account", () => expect(confirm).toBeVisible({ timeout: 1000 }));
  const before = await db.select({ id: users.id }).from(users).where(eq(users.name, name));
  await page.getByLabel(/to confirm$/).fill(name);
  await confirm.click();
  await expect(page.getByText("Your account and everything in it was deleted.")).toBeVisible();
  expect(await db.$count(users, eq(users.name, name))).toBe(before.length - 1);
});

test("the start page shows when a question comes back", async ({ page }) => {
  await page.goto("/");
  const waits = page.getByRole("heading", { name: /^After a/ }).locator("..").getByRole("listitem");
  await expect(waits).toHaveText(["7 days later", "21 days later", "60 days later"]);
  await clickUntil(page, "Always the new value", () => expect(waits).toHaveText(["Tomorrow", "3 days later", "7 days later", "21 days later", "60 days later"], { timeout: 1000 }));
  await expect(page.getByText("Not today. It’ll be back tomorrow.")).toBeVisible();
  await page.getByRole("button", { name: "The old value, for a moment" }).click();
  await expect(waits).toHaveText(["7 days later", "21 days later", "60 days later"]);
});

test("the privacy page and the terms say who is responsible, and every public page leads to them", async ({ page }) => {
  for (const path of ["/", "/try", "/sign-in"]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: /Privacy|What we store/ })).toHaveAttribute("href", "/privacy");
    await expect(page.getByRole("link", { name: /^terms$/i })).toHaveAttribute("href", "/terms");
  }
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(path);
    await expect(page.getByText("Someone, privacy@example.com")).toBeVisible();
  }
});

test("a refused start says what to do and can be tried again", async ({ page }) => {
  await page.route("**/api/auth/sign-in/anonymous", (route) => route.fulfill({ status: 429, json: {} }));
  await page.goto("/try");
  await clickUntil(page, "Start as a guest", () => expect(page.getByText("Try again in a minute, or tomorrow")).toBeVisible({ timeout: 2000 }));
  await expect(page.getByRole("button", { name: "Start as a guest" })).toBeEnabled();
});

test("a visit keeps a guest for another 7 days, in the browser too", async ({ page, context, db }) => {
  await page.goto("/try");
  await startAsGuest(page);
  const cookie = async () => (await context.cookies()).find((c) => c.name.endsWith("session_token"))!;
  const inDays = (days: number) => Date.now() / 1000 + days * 24 * 60 * 60;

  // As if the last visit had been five days ago.
  const now = await cookie();
  await context.addCookies([{ ...now, expires: inDays(2) }]);
  const token = decodeURIComponent(now.value).split(".")[0];
  const changed = await db.update(session).set({ expiresAt: new Date(inDays(2) * 1000) }).where(eq(session.token, token)).returning();
  expect(changed).toHaveLength(1);

  await page.goto("/home");
  await expect.poll(async () => (await cookie()).expires).toBeGreaterThan(inDays(6));
});

test("a star cannot take away the tutorial that a guest is still reading", async ({ page, context, db }) => {
  await page.goto("/try");
  await startAsGuest(page);
  const token = decodeURIComponent((await context.cookies()).find((c) => c.name.endsWith("session_token"))!.value).split(".")[0];
  const [{ userId }] = await db.select({ userId: session.userId }).from(session).where(eq(session.token, token));
  // Part 2 is today's only because its topic has a star.
  await db.insert(contentDone).values({ userId, kind: "tutorial", contentId: "java-01", doneOn: "2026-01-01" });
  await db.insert(topicChoice).values({ userId, topicId: "java-01", state: "priority" });

  await page.goto("/tutorials/java-01-p2");
  const star = page.getByRole("button", { name: /^Priority/ });
  await expect(page.getByRole("button", { name: /Mark as read|Continue/ })).toBeVisible();
  await expect(star).toHaveCount(0);
  await markAsRead(page, () => expect(star).toBeVisible({ timeout: 2000 }));
  const saved = page.waitForResponse((r) => r.request().method() === "POST"); // the star shows before it is saved
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await saved;
  await page.reload();
  await expect(star).toHaveAttribute("aria-pressed", "false");
});
