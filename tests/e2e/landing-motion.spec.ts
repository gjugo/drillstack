import type { Page } from "@playwright/test";

import { sections } from "@/config/sections";

import { expect, test } from "./fixtures";

const fields = (page: Page) => page.locator("main section").first().getByRole("listitem");
/** The coloured part of the five letters further down. */
const letters = (page: Page) => page.locator("main li svg path.rises");
const clips = (page: Page) => letters(page).evaluateAll((all) => all.map((path) => getComputedStyle(path).clipPath));
/** How much of a letter is still hidden, in percent. */
const hidden = (clip: string) => (clip === "none" ? 0 : parseFloat(clip.replace("inset(", "")));

test("the five fields are uncovered one after the other, without moving the page", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = { fields: [] as string[], shift: 0 };
    Object.assign(window, { seen });
    addEventListener("animationstart", (e) => e.animationName === "uncover" && seen.fields.push((e.target as Element).textContent!), true);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.shift += (entry as PerformanceEntry & { value: number }).value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  const seen = () => page.evaluate(() => (window as unknown as { seen: { fields: string[]; shift: number } }).seen);
  await expect.poll(async () => (await seen()).fields).toEqual(sections.map((s) => s.title));
  await expect.poll(() => fields(page).last().evaluate((e) => getComputedStyle(e).clipPath)).toBe("none");
  expect((await seen()).shift).toBeLessThan(0.01);
});

test("a field is uncovered bit by bit, not all at once", async ({ page }) => {
  await page.addInitScript(() => {
    addEventListener("animationstart", (e) => {
      if (e.animationName !== "uncover") return;
      const [animation] = (e.target as Element).getAnimations();
      animation.pause();
      animation.currentTime = Number(animation.effect!.getTiming().delay) + 50;
    }, true);
  });
  await page.goto("/");
  const right = () => fields(page).first().evaluate((e) => parseFloat(getComputedStyle(e).clipPath.split(" ")[1]));
  await expect.poll(right).toBeLessThan(100);
  expect(await right()).toBeGreaterThan(0);
});

test("the five letters fill as they scroll into view", async ({ page }) => {
  await page.goto("/");
  await expect(letters(page)).toHaveCount(5);
  expect((await clips(page)).map(hidden)).toEqual([100, 100, 100, 100, 100]);
  const first = letters(page).first();
  const scrollTo = (share: number) =>
    first.evaluate((path, share) => {
      const { top } = path.closest("svg")!.getBoundingClientRect();
      scrollBy({ top: top - innerHeight * share, behavior: "instant" });
    }, share);
  await scrollTo(0.85);
  await expect.poll(async () => hidden((await clips(page))[0])).toBeLessThan(100);
  const partly = hidden((await clips(page))[0]);
  expect(partly).toBeGreaterThan(0);
  await scrollTo(0.1);
  await expect.poll(async () => hidden((await clips(page))[0])).toBe(0);
});

test("with reduced motion everything on the start page is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(letters(page)).toHaveCount(5);
  expect(await clips(page)).toEqual(Array(5).fill("none"));
  await expect.poll(() => fields(page).evaluateAll((all) => all.map((e) => getComputedStyle(e).clipPath))).toEqual(Array(5).fill("none"));
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the fields and letters are there", async ({ page }) => {
    await page.goto("/");
    await expect(letters(page)).toHaveCount(5);
    await expect(fields(page).last()).toHaveCSS("clip-path", "none");
    await letters(page).last().scrollIntoViewIfNeeded();
    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect.poll(async () => (await clips(page)).map(hidden)).toEqual([0, 0, 0, 0, 0]);
  });
});
