import { expect, test, type Locator, type Page } from "@playwright/test";

const parts = ["Architecture", "Deployment", "Flow", "Explanation"];
const section = "What decides the design";
const simple = /^A bathroom scale under every beehive/;

async function open(page: Page, name = "Model answer in parts") {
  await page.goto("/styleguide");
  const example = page.getByRole("region", { name, exact: true });
  const tab = (name: string) => example.getByRole("tab", { name });
  /** Clicks until the tab reacts: before hydration a click does nothing. */
  const show = (name: string) =>
    expect(async () => {
      await tab(name).click();
      await expect(tab(name)).toHaveAttribute("aria-selected", "true", { timeout: 500 });
    }).toPass();
  return { example, tab, show, panel: example.getByRole("tabpanel") };
}

const heading = (area: Locator, name: string) => area.getByRole("heading", { name, exact: true });

test("each tab shows its part, and only that one", async ({ page }) => {
  const { example, show, panel } = await open(page);
  // The name of the picture says what its lines say.
  await expect(panel.getByRole("img")).toHaveAccessibleName(
    "Hive watch: Hive scale to Radio mast, sends the weight; Radio mast to Intake, passes on a batch; Intake to Weights, stores each hour once; " +
      "Intake to Swarm alarm, reports a sudden loss; Swarm alarm to Beekeeper, rings the phone",
  );

  await show("Deployment");
  await expect(panel.getByRole("img")).toHaveAccessibleName(/^Where it runs: Radio mast to Service A, mobile network/);

  await show("Flow");
  const steps = panel.getByRole("listitem");
  await expect(steps).toHaveCount(5);
  await expect(steps.nth(0).getByRole("paragraph")).toHaveText(["Hive scale → Radio mast", "The scale wakes up once an hour and sends one number."]);
  await expect(steps.nth(2).getByRole("paragraph")).toHaveText(["Intake", "It drops numbers that no hive can weigh."]);

  await show("Explanation");
  await expect(heading(panel, section)).toBeVisible();
  const answer = panel.getByText(/^Scales send their weight to a mast/);
  await expect(answer).toBeHidden();
  await panel.getByText("The answer in one paragraph").click();
  await expect(answer).toBeVisible();
  // "Read aloud" reads what is on the page, visible or not.
  await expect(example.locator("[role=tabpanel]")).toHaveCount(1);
  await expect(example.locator("svg[role=img]")).toHaveCount(0);
});

test("the keyboard alone is enough", async ({ page }) => {
  const { tab, show, panel } = await open(page);
  await show("Architecture"); // selected from the start, so this only gives it the focus
  await expect(async () => {
    await tab("Architecture").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab("Deployment")).toBeFocused({ timeout: 500 });
  }).toPass();
  await expect(panel.getByRole("img", { name: /^Where it runs/ })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(panel.getByRole("img", { name: /^Hive watch/ })).toBeVisible();
  await page.keyboard.press("ArrowLeft"); // round to the last one
  await expect(tab("Explanation")).toBeFocused();
  await expect(heading(panel, section)).toBeVisible();

  await page.keyboard.press("Tab"); // the panel
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "Simplify" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(panel.getByText(simple)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(panel.getByText(simple)).toHaveCount(0);
  await expect(heading(panel, section)).toBeVisible();
});

test("Simplify takes the place of the explanation until it is pressed again", async ({ page }) => {
  const { show, panel } = await open(page);
  await show("Explanation");
  const simplify = panel.getByRole("button", { name: "Simplify" });
  await simplify.click();
  await expect(heading(panel, "In simple words")).toBeVisible();
  await expect(panel.getByText(simple)).toBeVisible();
  await expect(heading(panel, section)).toHaveCount(0);
  await expect(panel.getByText("The answer in one paragraph")).toBeVisible();

  // It stays on while another part is open.
  await show("Flow");
  await show("Explanation");
  await expect(panel.getByText(simple)).toBeVisible();

  await simplify.click();
  await expect(heading(panel, section)).toBeVisible();
  await expect(panel.getByText(simple)).toHaveCount(0);
});

test("without a simple text there is no Simplify", async ({ page }) => {
  const { show, panel } = await open(page, "Model answer without simple words");
  await show("Explanation");
  await expect(heading(panel, section)).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(0);
});

test("on a phone the tabs are two by two, and only a diagram scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { example, tab, show } = await open(page);
  const boxes = await Promise.all(parts.map(async (name) => (await tab(name).boundingBox())!));
  for (const { height } of boxes) expect(height).toBeGreaterThanOrEqual(48);
  expect(new Set(boxes.map(({ x }) => x)).size).toBe(2);
  expect(new Set(boxes.map(({ y }) => y)).size).toBe(2);

  for (const name of parts) {
    await show(name);
    const wide = await example.evaluate((area) =>
      [document.documentElement, area, ...area.querySelectorAll<HTMLElement>("*:not(svg, svg *)")]
        .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth)
        .map((e) => (e.querySelector(":scope > svg[role=img]") ? "diagram" : e.outerHTML.slice(0, 80))),
    );
    expect(wide, name).toEqual(name === "Architecture" || name === "Deployment" ? ["diagram"] : []);
  }
});

test("on a laptop the tabs are one row", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 800 });
  const { tab } = await open(page);
  const boxes = await Promise.all(parts.map(async (name) => (await tab(name).boundingBox())!));
  expect(new Set(boxes.map(({ y }) => y)).size).toBe(1);
});

test.describe("dark", () => {
  test.use({ colorScheme: "dark" });

  test("the text of a diagram has the foreground colour", async ({ page }) => {
    const { panel } = await open(page);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    const foreground = await page.evaluate(() => getComputedStyle(document.body).color);
    await expect(panel.locator("svg text", { hasText: "Hive scale" })).toHaveCSS("fill", foreground);
  });
});
