import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { userSettings } from "@/db/schema";

import { clickUntil, expect, finishAllButTutorial, isStar, markAsRead, recordAnimations, startMix, test, winBadgeAndMedal } from "./fixtures";

/** Collects the places from which stars fly. */
async function recordStars(page: Page) {
  const played = await recordAnimations(page);
  return async () => (await played()).filter(isStar);
}

test("stars fly from the answer, and not for every right one", async ({ signedInPage: page, user, db }) => {
  const stars = await recordStars(page);
  await startMix(db, user.id, ["bulk-java-1", "java-020", "bulk-java-2"]); // the second one is hard
  await page.goto("/mix");
  const right = page.getByRole("button", { name: "Right" });
  const next = page.getByRole("button", { name: "Next question" });
  await clickUntil(page, "Right", () => expect(next).toBeVisible({ timeout: 2000 }));
  expect(await stars()).toEqual([]);

  await next.click();
  await expect(page.locator('[data-question="java-020"]')).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Correct" })).toBeHidden();
  await right.scrollIntoViewIfNeeded();
  const box = (await right.boundingBox())!;
  await right.click();
  await expect(next).toBeVisible();
  const flown = await stars();
  expect(flown).toHaveLength(14);
  expect(flown[0].x).toBeCloseTo(box.x + box.width / 2, 0);
  expect(flown[0].y).toBeGreaterThanOrEqual(box.y);
  expect(flown[0].y).toBeLessThanOrEqual(box.y + box.height);
});

test("each reward of a day comes with its own stars", async ({ signedInPage: page, user, db }) => {
  const stars = await recordStars(page);
  await winBadgeAndMedal(page, db, user.id);
  const dialog = page.getByRole("dialog");
  await expect.poll(async () => (await stars()).length).toBe(60);
  await dialog.getByRole("button", { name: "And there is more…" }).click();
  await expect(dialog.getByRole("heading", { name: /medal!$/ })).toBeVisible();
  await expect.poll(async () => (await stars()).length).toBe(120);
});

test("an area of the library shows at once that it is being opened", async ({ signedInPage: page }) => {
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route(/\/tutorials\?.*track=java/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/tutorials");
  const area = page.getByRole("link", { name: /^Java/ });
  const sign = area.locator("svg");
  await expect(sign).toHaveClass(/lucide-plus/);
  await area.click();
  await expect(sign).toHaveAttribute("data-pending", "true");
  await expect(sign).toHaveClass(/lucide-minus/);
  await expect(area).toHaveAttribute("aria-expanded", "false");
  letGo();
  await expect(area).toHaveAttribute("aria-expanded", "true");
  await expect(sign).not.toHaveAttribute("data-pending");
  await expect(sign).toHaveClass(/lucide-minus/);
});

test("the calendar on the start page answers a right answer too", async ({ page }) => {
  await page.addInitScript(() => {
    const lit: string[] = [];
    Object.assign(window, { lit });
    addEventListener("animationstart", (e) => e.animationName === "appear" && lit.push((e.target as Element).textContent!), true);
  });
  const lit = () => page.evaluate(() => (window as unknown as { lit: string[] }).lit);
  await page.goto("/");
  const answer = page.getByRole("button", { name: "The old value, for a moment" });
  await expect(answer).toBeVisible();
  expect(await lit()).toEqual([]);
  await clickUntil(page, "The old value, for a moment", () => expect(page.getByText(/^Right\. You’ll see it again/)).toBeVisible({ timeout: 1000 }));
  const waits = await page.getByRole("listitem").filter({ hasText: /days later$/ }).allTextContents();
  expect(waits.length).toBeGreaterThan(1);
  await expect.poll(lit).toEqual(waits.map((text) => text.replace(" days later", "")));
});

test("an opened fold can be seen", async ({ signedInPage: page }) => {
  await page.goto("/tutorials?track=java");
  await page.getByText("Choose topics").click();
  const opacity = () => page.locator("details[open]").first().evaluate((e) => getComputedStyle(e, "::details-content").opacity);
  await expect.poll(opacity).toBe("1");
});

test("the check and the cross are drawn while the next question can already be opened", async ({ signedInPage: page, user, db }) => {
  await page.addInitScript(() => {
    const drawn: { end: number; canGoOn: boolean }[] = [];
    Object.assign(window, { drawn });
    addEventListener("animationstart", (e) => {
      if (e.animationName !== "draw") return;
      const [animation] = (e.target as Element).getAnimations();
      const next = [...document.querySelectorAll("button")].find((b) => b.textContent === "Next question");
      drawn.push({ end: Number(animation.effect!.getComputedTiming().endTime), canGoOn: next?.disabled === false });
    }, true);
  });
  await startMix(db, user.id, ["bulk-java-1", "bulk-java-2"]);
  await page.goto("/mix");
  await clickUntil(page, "Wrong 1", () => expect(page.getByRole("button", { name: "Next question" })).toBeVisible({ timeout: 2000 }));
  const drawn = () => page.evaluate(() => (window as unknown as { drawn: { end: number; canGoOn: boolean }[] }).drawn);
  await expect.poll(async () => (await drawn()).length).toBe(3); // one line for the check, two for the cross
  for (const { end, canGoOn } of await drawn()) {
    expect(end).toBeLessThanOrEqual(300);
    expect(canGoOn).toBe(true);
  }
});

/** Counts the diagonals of gold that have run across DRILL, and how often the badge has taken its colour. */
async function recordGold(page: Page) {
  const played = await recordAnimations(page);
  return async () => {
    const all = await played();
    return { gold: all.filter(({ tag, frames }) => tag === "path" && "opacity" in frames[0]).length, badge: all.filter(({ frames }) => frames[0].filter).length };
  };
}
const once = { gold: 22 + 7 - 1, badge: 1 };
const never = { gold: 0, badge: 0 };

const heading = (page: Page) => page.getByRole("heading", { name: "Today", exact: true });

/** From Today to its tutorial, and back with a link of the app. */
async function readTodaysTutorial(page: Page, { isLast = true } = {}) {
  await page.goto("/home");
  await expect(heading(page)).toBeVisible();
  await page.locator("main").getByRole("link", { name: /^Tutorials/ }).click();
  const great = page.getByRole("dialog").getByRole("button");
  await markAsRead(page, () => expect(isLast ? great : page.getByRole("status").filter({ hasText: "Read" })).toBeVisible({ timeout: 2000 }));
  if (isLast) await great.click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.locator("main").getByRole("link", { name: "Today", exact: true }).click();
  await expect(heading(page)).toBeVisible();
}
const perfect = (page: Page) => expect(page.getByText("Everything done. A perfect day!")).toBeVisible();

test("gold runs across DRILL once, when the last part of the day is done", async ({ signedInPage: page, user, db }) => {
  const played = await recordGold(page);
  await finishAllButTutorial(db, user.id);
  await readTodaysTutorial(page);
  await perfect(page);
  await expect.poll(played).toEqual(once);
  await expect(page.locator("main g.fill-gold > path")).toHaveCount(0); // gone once it has run

  await page.getByRole("link", { name: "Library" }).click();
  await expect(heading(page)).toBeHidden();
  await page.getByRole("link", { name: "Today", exact: true }).last().click();
  await perfect(page);
  await page.getByRole("link", { name: "Library" }).click();
  await expect(heading(page)).toBeHidden();
  await page.goBack();
  await perfect(page);
  expect(await played()).toEqual(once);

  await page.reload();
  await perfect(page);
  expect(await played()).toEqual(never);
});

test("no gold when another part than the last is done", async ({ signedInPage: page, user, db }) => {
  const played = await recordGold(page);
  await finishAllButTutorial(db, user.id, "design");
  await readTodaysTutorial(page, { isLast: false });
  await expect(page.getByText("4 of 5 done")).toBeVisible();
  expect(await played()).toEqual(never);
});

test("no gold for who wants it quiet", async ({ signedInPage: page, user, db }) => {
  const played = await recordGold(page);
  await db.update(userSettings).set({ quiet: true }).where(eq(userSettings.userId, user.id));
  await finishAllButTutorial(db, user.id);
  await readTodaysTutorial(page);
  await perfect(page);
  expect(await played()).toEqual(never);
});

test("no gold with reduced motion", async ({ signedInPage: page, user, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const played = await recordGold(page);
  await finishAllButTutorial(db, user.id);
  await readTodaysTutorial(page);
  await perfect(page);
  expect(await played()).toEqual(never);
});
