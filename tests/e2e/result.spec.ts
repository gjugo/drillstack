import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { answer, question } from "@/db/schema";

import { clickUntil, expect, startMix, test } from "./fixtures";

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const cells = (page: Page) => page.locator("main h1 + span > span");
const filled = (page: Page) => cells(page).evaluateAll((all) => all.filter((cell) => getComputedStyle(cell).backgroundColor === "rgb(255, 255, 255)").length);

/** When each cell of a result starts to fill, in milliseconds. */
async function recordFills(page: Page) {
  await page.addInitScript(() => {
    const fills: number[] = [];
    Object.assign(window, { fills });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (Array.isArray(frames) && frames[0]?.backgroundColor) fills.push(Number((options as KeyframeAnimationOptions).delay));
      return animate.call(this, frames, options);
    };
  });
  return () => page.evaluate(() => (window as unknown as { fills: number[] }).fills);
}

/** Answers three questions, the first one wrong. */
async function finishThree(page: Page) {
  await page.goto("/mix");
  await clickUntil(page, "Wrong 1", () => expect(page.getByRole("button", { name: "Next question" })).toBeVisible({ timeout: 2000 }));
  for (const id of ["bulk-java-2", "java-020"]) {
    await page.getByRole("button", { name: "Next question" }).click();
    await expect(page.locator(`[data-question="${id}"]`)).toBeVisible();
    await page.getByRole("button", { name: "Right" }).click();
  }
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(title(page)).toHaveText("2 of 3 right");
}

test("the cells of a result fill one after the other, and only right after the last question", async ({ signedInPage: page, user, db }) => {
  const fills = await recordFills(page);
  await startMix(db, user.id, ["bulk-java-1", "bulk-java-2", "java-020"]);
  await finishThree(page);
  expect(await fills()).toEqual([0, 40]);
  await expect(cells(page)).toHaveCount(3);
  await expect.poll(() => filled(page)).toBe(2);

  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(title(page).filter({ hasText: "Today" })).toBeVisible();
  await page.goBack();
  await expect(title(page).filter({ hasText: "2 of 3 right" })).toBeVisible();
  expect(await fills()).toEqual([0, 40]);

  await page.reload();
  await expect(title(page)).toHaveText("2 of 3 right");
  expect(await filled(page)).toBe(2);
  expect(await fills()).toEqual([]);
});

test("with reduced motion the cells of a result are filled at once", async ({ signedInPage: page, user, db }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const fills = await recordFills(page);
  await startMix(db, user.id, ["bulk-java-1", "bulk-java-2", "java-020"]);
  await finishThree(page);
  expect(await filled(page)).toBe(2);
  expect(await fills()).toEqual([]);
});

for (const [name, count, right] of [["nothing right", 3, 0], ["a very long set", 30, 17]] as const)
  test(`a result with ${name} fits the smallest phone`, async ({ signedInPage: page, user, db }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const ids = (await db.select({ id: question.id }).from(question).where(eq(question.status, "live")).limit(count)).map((q) => q.id);
    expect(ids).toHaveLength(count);
    const sessionId = await startMix(db, user.id, ids);
    await db.insert(answer).values(ids.map((questionId, i) => ({ userId: user.id, sessionId, questionId, isCorrect: i < right, points: 0, ranked: false })));
    await page.goto("/mix");
    await expect(title(page)).toHaveText(`${right} of ${count} right`);
    await expect(cells(page)).toHaveCount(count);
    expect(await filled(page)).toBe(right);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
