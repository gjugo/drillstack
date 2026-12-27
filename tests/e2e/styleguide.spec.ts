import { expect, test, type Locator } from "@playwright/test";

/** WCAG contrast between the text colour and the nearest painted background. */
function contrast(locator: Locator) {
  return locator.evaluate((element) => {
    const context = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.slice(0, 3).map((value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let painted: Element | null = element;
    while (painted && rgba(getComputedStyle(painted).backgroundColor)[3] < 255)
      painted = painted.parentElement;
    if (!painted) throw new Error("no opaque background found");
    const [low, high] = [
      luminance(rgba(getComputedStyle(element).color)),
      luminance(rgba(getComputedStyle(painted).backgroundColor)),
    ].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test("follows the system theme and stays readable", async ({ page }) => {
      await page.goto("/styleguide");
      await expect(page.locator("html")).toHaveClass(
        new RegExp(`\\b${colorScheme}\\b`),
      );
      const texts = [
        ...(await page.locator("[data-slot=card][data-section] button").all()),
        ...(await page.locator("[data-section] [data-slot=card-title]").all()),
        ...(await page.locator("button[aria-disabled=true]").all()),
        ...(await page.locator("button[aria-disabled=true] > span").all()),
      ];
      expect(texts).toHaveLength(5 + 5 + 2 + 2);
      for (const text of texts)
        expect
          .soft(await contrast(text), (await text.textContent()) ?? "")
          .toBeGreaterThanOrEqual(4.5);
    });
  });
}

test("every section has its own colour", async ({ page }) => {
  await page.goto("/styleguide");
  const colours = await page
    .locator("[data-slot=card][data-section] button")
    .evaluateAll((buttons) =>
      buttons.map((button) => getComputedStyle(button).backgroundColor),
    );
  expect(new Set(colours).size).toBe(5);
});

test("the theme can be switched by hand", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/styleguide");
  await expect(async () => {
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/, { timeout: 500 });
  }).toPass();
});

test("a Soon button can be focused and explains itself", async ({ page }) => {
  await page.goto("/styleguide");
  const button = page.getByRole("button", { name: /Ask a question/ });
  await expect(button).toHaveAttribute("aria-disabled", "true");
  const hint = page.getByText("Ask a question is coming later.");
  await expect(hint).toBeHidden();
  await button.focus();
  await expect(button).toBeFocused();
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(hint).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(hint).toBeHidden();
  // Playwright treats aria-disabled as disabled, a real pointer does not
  await button.click({ force: true });
  await expect(hint).toBeVisible();
});

test("fits the screen and has large touch targets", async ({ page }) => {
  await page.goto("/styleguide");
  const overflow = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(overflow).toBe(0);
  for (const button of await page.getByRole("button").all())
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
