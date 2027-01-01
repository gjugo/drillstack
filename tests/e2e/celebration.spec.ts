import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { defaultTimezone } from "@/config/settings";
import { contentDone, dailyProgress, userSettings } from "@/db/schema";
import { localDay, weekOf } from "@/domain/day";

import { expect, markAsRead, startMix, test } from "./fixtures";

type Db = Parameters<typeof startMix>[0];
type Seen = { gather: string[]; land: number; stars: number };

/** Counts the cells and the badge that have appeared, and the stars. */
async function recordBadge(page: Page) {
  await page.addInitScript(() => {
    const seen = { gather: [] as string[], land: 0, stars: 0 };
    Object.assign(window, { seen });
    addEventListener("animationstart", (e) => {
      if (e.animationName === "gather") seen.gather.push((e.target as HTMLElement).dataset.section!);
      if (e.animationName === "land") seen.land++;
    }, true);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this.tagName === "I") seen.stars++;
      return animate.call(this, frames, options);
    };
  });
  return () => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
}

/** Two full days of this week, and today without its tutorial: that one wins a badge and a medal. */
async function winToday(page: Page, db: Db, userId: string) {
  const today = localDay(defaultTimezone);
  const days = [today, ...weekOf(today).filter((day) => day !== today).slice(0, 2)];
  await db.insert(dailyProgress).values(days.map((day) => ({ userId, day, reviewDone: true, mixDone: true, isFull: day !== today })));
  await db.insert(contentDone).values((["code", "design"] as const).map((kind) => ({ userId, kind, contentId: "made-up", doneOn: today })));
  await page.goto("/tutorials/java-01");
  await markAsRead(page, () => expect(page.getByRole("dialog").getByRole("heading", { name: /badge!$/ })).toBeVisible({ timeout: 2000 }));
}

const parts = ["code", "design", "mix", "review", "tutorial"];

test("five cells make a badge, and a medal appears as before", async ({ signedInPage: page, user, db }) => {
  const seen = await recordBadge(page);
  await winToday(page, db, user.id);
  const dialog = page.getByRole("dialog");
  await expect.poll(async () => (await seen()).land).toBe(1);
  const { gather, stars } = await seen();
  expect(gather.toSorted()).toEqual(parts);
  expect(stars).toBe(60);
  await expect(dialog.locator("span[data-section]").first()).toHaveCSS("opacity", "0");
  await expect(dialog.locator("svg")).toHaveCSS("opacity", "1");

  await dialog.getByRole("button").click();
  await expect(dialog.getByRole("heading", { name: /medal!$/ })).toBeVisible();
  await expect(dialog.locator("span[data-section]")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Great!" }).click();
  await expect(dialog).toBeHidden();
});

test("the button of a new badge works while the cells still move", async ({ signedInPage: page, user, db }) => {
  // So slow that the animation cannot be over.
  await page.addInitScript(() => {
    addEventListener("animationstart", (e) => {
      if (["gather", "land"].includes(e.animationName)) for (const a of (e.target as Element).getAnimations()) a.playbackRate = 0.01;
    }, true);
  });
  await winToday(page, db, user.id);
  const dialog = page.getByRole("dialog");
  const isMoving = () => dialog.locator("span[data-section]").first().evaluate((cell) => cell.getAnimations().some((a) => a.playState === "running"));
  expect(await isMoving()).toBe(true);
  await dialog.getByRole("button").click();
  await expect(dialog.getByRole("heading", { name: /medal!$/ })).toBeVisible();
});

test("quiet keeps the cells of a badge but not the stars", async ({ signedInPage: page, user, db }) => {
  const seen = await recordBadge(page);
  await db.update(userSettings).set({ quiet: true }).where(eq(userSettings.userId, user.id));
  await winToday(page, db, user.id);
  await expect.poll(async () => (await seen()).land).toBe(1);
  const { gather, stars } = await seen();
  expect(gather.toSorted()).toEqual(parts);
  expect(stars).toBe(0);
});

test("with reduced motion the badge is simply there", async ({ signedInPage: page, user, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await winToday(page, db, user.id);
  const dialog = page.getByRole("dialog");
  for (const cell of await dialog.locator("span[data-section]").all()) await expect(cell).toBeHidden();
  await expect(dialog.locator("svg")).toHaveCSS("opacity", "1");
  expect(parseFloat(await dialog.locator("svg").evaluate((svg) => getComputedStyle(svg).animationDuration))).toBeLessThan(0.001);
});
