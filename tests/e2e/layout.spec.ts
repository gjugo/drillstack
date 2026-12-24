import type { Page } from "@playwright/test";

import { clickUntil, expect, test } from "./fixtures";

const paths = [
  "/home", "/review", "/mix", "/tutorials", "/tutorials/java-01", "/coding", "/coding/java-01", "/design", "/design/aws-01",
  "/progress", "/progress?view=month", "/progress?view=rewards", "/settings", "/admin", "/leaderboard",
];

/** Nothing scrolls sideways, and a finger hits every control. */
async function check(page: Page, name: string) {
  const problems = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const small = [...document.querySelectorAll<HTMLElement>("a, button, select, textarea, summary, [role=switch], [role=checkbox]")].filter((e) => {
      const own = e.getBoundingClientRect();
      if (!own.height || e.closest("[aria-hidden=true]")) return false;
      // Small controls have a larger invisible area, or a label around them.
      const after = parseFloat(getComputedStyle(e, "::after").height) || 0;
      const label = e.closest("label")?.getBoundingClientRect().height ?? 0;
      return Math.max(own.height, after, label) < 43.5;
    });
    return {
      sideways: scrollWidth - clientWidth,
      small: small.map((e) => `${e.tagName} ${e.getAttribute("aria-label") ?? e.textContent}`),
    };
  });
  expect.soft(problems, name).toEqual({ sideways: 0, small: [] });
}

for (const width of [390, 900])
  test(`every screen fits ${width} px and has large touch targets`, async ({ signedInPage: page, newcomer }) => {
    test.setTimeout(60_000);
      await page.setViewportSize({ width, height: 844 });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      await check(page, path);
    }
    await page.goto("/design/aws-01");
    await clickUntil(page, "Diagrams and services", () => expect(page.getByRole("img").first()).toBeVisible({ timeout: 1000 }));
    await check(page, "diagrams");
    await page.goto("/coding/java-01");
    await clickUntil(page, "Run it on your laptop", () => expect(page.getByText("What you need")).toBeVisible({ timeout: 1000 }));
    await check(page, "setup");
    await page.goto("/mix");
    await clickUntil(page, "Start mixed practice", () => expect(page.locator("[data-question]")).toBeVisible({ timeout: 2000 }));
    await check(page, "question");
    await newcomer.page.setViewportSize({ width, height: 844 });
    await newcomer.page.goto("/welcome");
    await expect(newcomer.page.locator("main h1")).toBeVisible();
    await check(newcomer.page, "/welcome");
  });
