import { eq } from "drizzle-orm";

import { tutorial, user as users } from "@/db/schema";

import { clickUntil, expect, test } from "./fixtures";

test("a visitor starts without an account and gets one of everything", async ({ page, db }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try it without an account" }).click();
  await expect(page).toHaveURL(/\/try$/);
  await clickUntil(page, "Start as a guest", () => expect(page).toHaveURL(/\/welcome$/, { timeout: 3000 }));
  const start = page.getByRole("button", { name: "Start with my first tutorial" });
  await clickUntil(page, "Java", () => expect(start).toBeEnabled({ timeout: 1000 }));
  await start.click();
  await expect(page).toHaveURL(/\/tutorials\/java-01$/);
  await clickUntil(page, "Mark as read", () => expect(page.getByText("Its questions are part of your daily review.")).toBeVisible({ timeout: 2000 }));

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

for (const path of ["/", "/try", "/privacy", "/sign-in"])
  test(`${path} fits the screen and leads to the privacy page`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (path === "/privacy") await expect(page.getByText("Someone, privacy@example.com")).toBeVisible();
    else await expect(page.getByRole("link", { name: /Privacy|What we store/ })).toHaveAttribute("href", "/privacy");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

test("a refused start says what to do and can be tried again", async ({ page }) => {
  await page.route("**/api/auth/sign-in/anonymous", (route) => route.fulfill({ status: 429, json: {} }));
  await page.goto("/try");
  await clickUntil(page, "Start as a guest", () => expect(page.getByText("Try again tomorrow")).toBeVisible({ timeout: 2000 }));
  await expect(page.getByRole("button", { name: "Start as a guest" })).toBeEnabled();
});
