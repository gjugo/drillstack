import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { defaultTimezone } from "@/config/settings";
import { contentDone, dailyProgress, userSettings } from "@/db/schema";
import { localDay, weekOf } from "@/domain/day";

import { clickUntil, expect, markAsRead, startMix, test } from "./fixtures";

type Star = { x: number; y: number };

/** Collects the places from which stars fly. */
async function recordStars(page: Page) {
  await page.addInitScript(() => {
    const stars: Star[] = [];
    Object.assign(window, { stars });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this instanceof HTMLElement && this.tagName === "I") stars.push({ x: parseFloat(this.style.left), y: parseFloat(this.style.top) });
      return animate.call(this, frames, options);
    };
  });
  return () => page.evaluate(() => (window as unknown as { stars: Star[] }).stars);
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
  const today = localDay(defaultTimezone);
  const others = weekOf(today).filter((day) => day !== today).slice(0, 2);
  // Two full days of this week, and today without its tutorial: that one wins a badge and a medal.
  await db.insert(dailyProgress).values([today, ...others].map((day) => ({ userId: user.id, day, reviewDone: true, mixDone: true })));
  await db.insert(contentDone).values(
    [today, ...others].flatMap((day) =>
      (day === today ? (["code", "design"] as const) : (["tutorial", "code", "design"] as const)).map((kind) => ({
        userId: user.id,
        kind,
        contentId: `made-up-${day}`,
        doneOn: day,
      })),
    ),
  );
  await page.goto("/tutorials/java-01");
  const dialog = page.getByRole("dialog");
  await markAsRead(page, () => expect(dialog.getByRole("heading", { name: /badge!$/ })).toBeVisible({ timeout: 2000 }));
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

/** Counts the cells of gold that have run across DRILL, and how often the badge has taken its colour. */
async function recordGold(page: Page) {
  await page.addInitScript(() => {
    const played = { gold: 0, badge: 0 };
    Object.assign(window, { played });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this instanceof SVGRectElement) played.gold++;
      if (Array.isArray(frames) && frames[0]?.filter) played.badge++;
      return animate.call(this, frames, options);
    };
  });
  return () => page.evaluate(() => (window as unknown as { played: { gold: number; badge: number } }).played);
}
const once = { gold: 22 * 7, badge: 1 };
const never = { gold: 0, badge: 0 };

type Db = Parameters<typeof startMix>[0];
/** Everything of today but its tutorial, and with `without` one part less. */
async function finishAllButTutorial(db: Db, userId: string, without?: "design") {
  const day = localDay(defaultTimezone);
  await db.insert(dailyProgress).values({ userId, day, reviewDone: true, mixDone: true });
  const kinds = (["code", "design"] as const).filter((kind) => kind !== without);
  await db.insert(contentDone).values(kinds.map((kind) => ({ userId, kind, contentId: "made-up", doneOn: day })));
}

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
  await expect(page.locator("main g.fill-gold > rect")).toHaveCount(0); // gone once it has run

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
