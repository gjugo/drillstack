import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { eq } from "drizzle-orm";

import { answer, invitation, question, questionReport, session, tutorial, user as users, userSettings } from "@/db/schema";
import { countUse } from "@/services/limits";

import { clickUntil, expect, figure, markAsRead, linkFor, startAsGuest, test } from "./fixtures";

test("a new user chooses areas and level, then reads the first tutorial", async ({ newcomer: { page } }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/welcome$/);
  const start = page.getByRole("button", { name: "Start with my first tutorial" });
  await expect(start).toBeDisabled();
  await clickUntil(page, "Java", () => expect(start).toBeEnabled({ timeout: 1000 }));
  await page.getByRole("button", { name: "Junior" }).click();
  await start.click();
  await expect(page).toHaveURL(/\/tutorials\/java-01$/);

  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Junior" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Admin" })).toHaveCount(0);
  await page.goto("/welcome"); // only once
  await expect(page).toHaveURL(/\/home$/);
  for (const path of ["/admin", "/admin/users", "/admin/users?group=invited"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  }
});

test("two users side by side see only their own progress", async ({ signedInPage: ann, newcomer: { page: bob } }) => {
  await bob.goto("/welcome");
  await clickUntil(bob, "Java", () => expect(bob.getByRole("button", { name: "Start with my first tutorial" })).toBeEnabled({ timeout: 1000 }));
  await bob.getByRole("button", { name: "Start with my first tutorial" }).click();
  await expect(bob).toHaveURL(/java-01$/);

  await ann.goto("/tutorials/java-01");
  await markAsRead(ann, () => expect(ann.getByText("Its questions are part of your daily review.")).toBeVisible({ timeout: 2000 }));
  await ann.goto("/review");
  await clickUntil(ann, "Start today’s review", () => expect(ann.locator("[data-question]")).toBeVisible({ timeout: 2000 }));
  await ann.getByRole("button", { name: "Right" }).click();
  await expect(ann.getByText(/^Correct \+\d+ points$/)).toBeVisible();
  await ann.goto("/home");
  await expect(ann.getByText("1 of 5 done")).toBeVisible();
  await expect(figure(ann, "points")).toHaveText(/^[1-9]\d*$/);

  await bob.goto("/home");
  await expect(bob.getByText("0 of 4 done")).toBeVisible();
  await expect(figure(bob, "points")).toHaveText("0");
  await bob.goto("/tutorials/java-01");
  await expect(bob.getByRole("button", { name: /Mark as read|Continue/ })).toBeVisible();
});

test("a user downloads the data, then deletes the account", async ({ newcomer: { page, id, email }, db }) => {
  await page.goto("/settings");
  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  const data = JSON.parse(readFileSync(await (await waiting).path(), "utf8"));
  expect(data.profile).toMatchObject({ email, role: "user" });

  const confirm = page.getByRole("button", { name: "Delete everything" });
  await clickUntil(page, "Delete my account", () => expect(confirm).toBeVisible({ timeout: 1000 }));
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/to confirm$/).fill(email);
  await confirm.click();
  await expect(page.getByText("Your account and everything in it was deleted.")).toBeVisible();
  expect(await db.$count(users, eq(users.id, id))).toBe(0);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("a refused download says why instead of saving a wrong file", async ({ newcomer: { page, id }, db }) => {
  const download = page.getByRole("link", { name: "Download my data" });
  for (let i = 0; i < 10; i++) await countUse("export", id, db);
  await page.goto("/settings");
  await download.click();
  await expect(page.getByText("Try again in an hour.")).toBeVisible();

  await page.goto("/settings");
  await db.delete(session).where(eq(session.userId, id)); // expired in the meantime
  await download.click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("the export needs a login", async ({ page }) => {
  const response = await page.request.get("/api/export", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/sign-in");
});

test("a reported question reaches the admin", async ({ signedInPage: admin, newcomer: { page, id }, db }) => {
  await page.goto("/mix");
  await clickUntil(page, "Start mixed practice", () => expect(page.locator("[data-question]")).toBeVisible({ timeout: 2000 }));
  const text = `1 or 2 is wrong, says ${id}`;
  const box = page.getByRole("textbox", { name: "The problem" });
  await clickUntil(page, "Report a problem", () => expect(box).toBeVisible({ timeout: 1000 }));
  await box.pressSequentially(text); // the keys 1 and 2 must not answer the question
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Your report was sent.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Next question|Finish)$/ })).toHaveCount(0);

  await admin.goto("/admin");
  await expect(admin.getByText(text)).toBeVisible();
  const [{ questionId }] = await db.select().from(questionReport).where(eq(questionReport.userId, id));
  await clickUntil(admin, `Done: ${questionId}`, () => expect(admin.getByText(text)).toBeHidden({ timeout: 2000 }));
  expect(await db.$count(question, eq(question.id, questionId))).toBe(1);
});

test("a draft is visible to the admin only, until it is released", async ({ signedInPage: admin, newcomer: { page }, db }, { project }) => {
  const id = project.name === "phone" ? "java-01-p4" : "java-01-p3"; // both run at the same time
  const [first] = await db.select().from(tutorial).where(eq(tutorial.id, "java-01"));
  const title = `Draft for the ${project.name}`;
  await db.insert(tutorial).values({ ...first, id, part: Number(id.at(-1)), title, status: "draft" });

  await page.goto(`/tutorials/${id}`);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await admin.goto("/admin");
  await admin.getByRole("link", { name: title }).click();
  await expect(admin.getByText("This is a draft that only you can see.")).toBeVisible();
  await expect(admin.getByRole("button", { name: "Mark as read" })).toHaveCount(0);

  await admin.goto("/admin");
  await expect(admin.getByRole("link", { name: title })).toBeVisible();
  await clickUntil(admin, `Release ${id}`, () => expect(admin.getByRole("link", { name: title })).toBeHidden({ timeout: 2000 }));
  await page.reload(); // "not found" was in the cache
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("the admin sees registered users and guests, each in their own list", async ({ signedInPage: admin, newcomer: { email }, browser, contextOptions, baseURL, db }) => {
  const context = await browser.newContext({ ...contextOptions, baseURL });
  const guest = await context.newPage();
  await guest.goto("/try");
  await startAsGuest(guest);
  const { user } = await (await guest.request.get("/api/auth/get-session")).json();
  await guest.goto("/admin/users");
  await expect(guest.getByRole("heading", { name: "Not found" })).toBeVisible();
  await context.close();
  // First in the list, whatever the other tests do at the same time.
  await db.update(session).set({ updatedAt: new Date(Date.now() + 60_000) }).where(eq(session.userId, user.id));

  await admin.goto("/settings");
  await admin.getByRole("link", { name: "Users" }).click();
  const row = (text: string) => admin.getByRole("listitem").filter({ hasText: text });
  await expect(row(email)).toContainText(/Registered \d.*Last active \d/);
  await expect(row(user.name)).toHaveCount(0);
  await admin.getByRole("link", { name: /^Guests/ }).click();
  await expect(row(user.name).first()).toContainText(/Started \d.*Last active \d/);
  await expect(admin.getByText(user.email)).toHaveCount(0);
  await expect(row(email)).toHaveCount(0);
});

test("the admin invites somebody, who can then register, and takes another invitation back", async ({ signedInPage: admin, browser, contextOptions, baseURL, db }) => {
  const [guest, other] = [`${randomUUID()}@example.com`, `${randomUUID()}@example.com`];
  await admin.goto("/admin/users");
  await admin.getByRole("link", { name: /^Invited/ }).click();
  const row = (text: string) => admin.getByRole("listitem").filter({ hasText: text });
  for (const email of [guest, other])
    await expect(async () => {
      await admin.getByLabel("E-mail address").fill("");
      await admin.getByLabel("E-mail address").fill(email.toUpperCase());
      await admin.getByRole("button", { name: "Invite", exact: true }).click({ timeout: 1000 });
      await expect(row(email)).toContainText(/Ends \d/, { timeout: 2000 });
    }).toPass({ timeout: 15_000 });
  await clickUntil(admin, `Remove ${other}`, () => expect(row(other)).toHaveCount(0, { timeout: 2000 }));
  expect(await db.$count(invitation, eq(invitation.email, guest))).toBe(1);
  expect(await db.$count(invitation, eq(invitation.email, other))).toBe(0);

  expect((await linkFor(db, other)).link).toBe("");
  const { link } = await linkFor(db, guest);
  const context = await browser.newContext({ ...contextOptions, baseURL });
  const invited = await context.newPage();
  await invited.goto(link);
  await expect(invited).toHaveURL(/\/welcome$/);
  await context.close();
  await admin.reload();
  await expect(admin.getByLabel("E-mail address")).toBeVisible();
  await expect(row(guest)).toHaveCount(0);
});

test("an address typed while the last invitation is being saved stays in the field", async ({ signedInPage: admin }) => {
  await admin.goto("/admin/users?group=invited");
  const field = admin.getByLabel("E-mail address");
  const next = `${randomUUID()}@example.com`;
  let release = () => {};
  const held = new Promise<void>((resolve) => void (release = resolve));
  await admin.route("**/admin/users*", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await expect(async () => {
    await field.fill("");
    await field.fill(`${randomUUID()}@example.com`);
    const saving = admin.waitForRequest((request) => request.method() === "POST", { timeout: 2000 });
    await Promise.all([saving, admin.getByRole("button", { name: "Invite", exact: true }).click({ timeout: 1000 })]);
  }).toPass({ timeout: 15_000 });
  await field.fill(next);
  release();
  await expect(admin.getByText("Invited. Now tell them")).toBeVisible();
  await expect(field).toHaveValue(next);
});

test("the admin can cause an error on purpose", async ({ signedInPage: admin }) => {
  await admin.goto("/admin");
  await clickUntil(admin, "Send a test error", () => expect(admin.getByText("The server had its error.")).toBeVisible({ timeout: 2000 }));
  await expect(admin.getByRole("heading", { name: "Content" })).toBeVisible(); // the page itself goes on working
});

test("a user joins the leaderboard, sees the own place and leaves again", async ({ newcomer: { page, id, email }, signedInPage: other, db }) => {
  await db.insert(userSettings).values({ userId: id });
  await db.insert(answer).values({ userId: id, questionId: "bulk-java-1", isCorrect: true, points: 15, ranked: true });
  await page.goto("/leaderboard");
  await expect(page.getByText("You are not on the board.")).toBeVisible();
  await page.getByRole("link", { name: "Join the leaderboard" }).click();

  const name = `T ${id.replaceAll("-", "").slice(0, 12)}`;
  const box = page.getByLabel("Nickname");
  await expect(async () => {
    await box.fill("");
    await box.fill(name);
    await page.getByRole("button", { name: "Join", exact: true }).click({ timeout: 1000 });
    await expect(page.getByRole("button", { name: "Leave the leaderboard" })).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });

  await page.goto("/leaderboard");
  await expect(page.getByText(/^You are in place \d+ with 15 points\.$/)).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(`${name} You 15$`) })).toBeVisible();
  await other.goto("/leaderboard?period=all");
  await expect(other.getByRole("cell", { name, exact: true })).toBeVisible();
  expect(await other.content()).not.toMatch(new RegExp(`${email}|${id}`));

  await page.goto("/settings");
  await clickUntil(page, "Leave the leaderboard", () => expect(page.getByRole("button", { name: "Join", exact: true })).toBeVisible({ timeout: 2000 }));
  await other.reload();
  await expect(other.locator("main h1")).toBeVisible();
  await expect(other.getByRole("cell", { name, exact: true })).toHaveCount(0);
});
