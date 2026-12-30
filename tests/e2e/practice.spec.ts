import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { practice } from "@/db/schema";

import { clickUntil, expect, startMix, test } from "./fixtures";

const path = "/design/practice/design-o01";
const phase = (page: Page, id: string) => page.locator(`[data-phase=${id}]`);
const title = (page: Page) => page.locator("main h1:visible"); // the page before is still there, hidden

async function start(page: Page) {
  await page.goto(path);
  await clickUntil(page, "Start", () => expect(phase(page, "requirements")).toBeVisible({ timeout: 3000 }));
}

/** Compares, ticks the first `ticks` points and goes on. */
async function work(page: Page, id: string, ticks: number, last = false) {
  await clickUntil(page, /^Compare/, () => expect(page.getByText(`Secret answer for ${id}.`)).toBeVisible({ timeout: 3000 }));
  for (const box of (await page.getByRole("checkbox").all()).slice(0, ticks)) await box.click();
  await clickUntil(page, last ? /Continue|Show my report/ : /Continue|Next phase/, () => expect(phase(page, id)).toBeHidden({ timeout: 1500 }));
}

test("a design question is practised from the list to the report, and a reload loses nothing", async ({ signedInPage: page }) => {
  await page.goto("/design");
  await page.getByRole("link", { name: /Little shop/ }).click();
  await clickUntil(page, "Start", () => expect(phase(page, "requirements")).toBeVisible({ timeout: 3000 }));
  await expect(title(page)).toBeFocused();

  const notes = page.getByLabel("Your notes");
  await notes.pressSequentially("Ten orders a second");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(notes).toHaveValue("Ten orders a second");

  // What the page is made of has no answer yet.
  const source = await (await page.request.get(path)).text();
  expect(source).toContain("Ask for requirements.");
  expect(source).not.toMatch(/Secret (answer|mid|senior|staff|parts)|Ask for data/);

  await page.getByText("Hints (2)").click();
  await expect(page.getByText("Second hint for requirements.")).toBeHidden();
  await page.getByRole("button", { name: "Another hint" }).click();
  await expect(page.getByText("Second hint for requirements.")).toBeVisible();

  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("heading", { name: "Reference answer" })).toBeFocused();
  await page.reload(); // the answer is still there
  await work(page, "requirements", 3);
  await expect(title(page)).toHaveText("Data");
  await expect(title(page)).toBeFocused();

  await page.goto("/design");
  await expect(page.getByRole("link", { name: /Little shop/ })).toContainText("Phase 2 of 5");
  await page.getByRole("link", { name: /Little shop/ }).click();
  await work(page, "data", 1);
  await work(page, "interfaces", 1);
  await work(page, "design", 1);
  await work(page, "deep", 0, true);

  await expect(title(page)).toHaveText("6 of 15 points covered");
  await expect(title(page)).toBeFocused();
  await page.getByText("Requirements and numbers").click();
  await expect(page.getByText("Ten orders a second")).toBeVisible();
  await expect(page.getByText("Your weakest phase here: Deep dives.")).toBeVisible();
  await page.getByRole("link", { name: "Back to the designs" }).click();
  await expect(page.getByRole("link", { name: /Little shop/ })).toContainText("6 of 15 points");
});

test("notes that could not be saved stay on the screen and are saved later", async ({ signedInPage: page, user, db }) => {
  await start(page);
  await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
  await page.getByLabel("Your notes").pressSequentially("Offline");
  await expect(page.getByText(/Not saved/)).toBeVisible();
  await expect(page.getByLabel("Your notes")).toHaveValue("Offline");
  await page.unroute("**/*");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 10_000 });
  const [own] = await db.select().from(practice).where(eq(practice.userId, user.id));
  expect(own.phases.requirements?.notes).toBe("Offline");
});

test("a save that failed late does not replace newer notes", async ({ signedInPage: page, user, db }) => {
  await start(page);
  let failFirst = () => {};
  const isHeld = new Promise<void>((resolve) => (failFirst = resolve));
  let posts = 0;
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST" || ++posts > 1) return route.fallback();
    await isHeld;
    await route.abort();
  });
  const notes = page.getByLabel("Your notes");
  await notes.pressSequentially("Old");
  await expect.poll(() => posts).toBe(1);
  await notes.pressSequentially(" and new");
  await page.waitForTimeout(1500); // the second save is waiting behind the first
  failFirst();
  await expect.poll(() => posts).toBe(2);
  await page.waitForTimeout(6000); // longer than the pause before another try
  const [own] = await db.select().from(practice).where(eq(practice.userId, user.id));
  expect(own.phases.requirements?.notes).toBe("Old and new");
});

test("the Back button brings the notes back, however far away the reader was", async ({ signedInPage: page }) => {
  await start(page);
  await page.getByLabel("Your notes").pressSequentially("Ten orders a second");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Design", exact: true }).click();
  await expect(page).toHaveURL(/\/design$/);
  // Next.js keeps only the last few pages as they were.
  for (const [label, url] of [["Today", /home/], ["Progress", /progress/], ["Settings", /settings/]] as const) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(url);
    await expect(title(page)).toBeVisible();
  }
  for (const url of [/progress/, /home/, /\/design$/, /practice/]) {
    await page.goBack();
    await expect(page).toHaveURL(url);
  }
  await expect(page.getByLabel("Your notes")).toHaveValue("Ten orders a second");
});

test("a hint is not read aloud before it is opened", async ({ signedInPage: page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    window.speechSynthesis.speak = ({ text }) => void spoken.push(text);
  });
  await start(page);
  await clickUntil(page, "Read aloud", () => expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible({ timeout: 1000 }));
  const spoken = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(" "));
  expect(spoken).toContain("Ask for requirements.");
  expect(spoken).not.toContain("hint");
});

test("an answered open question leads to its practice", async ({ signedInPage: page, user, db }) => {
  await startMix(db, user.id, ["design-o01"]);
  await page.goto("/mix");
  await clickUntil(page, "Show model answer", () => expect(page.getByText("Model answer", { exact: true })).toBeVisible({ timeout: 2000 }));
  await expect(page.getByRole("link", { name: "Practise this in phases" })).toBeHidden();
  await page.getByRole("checkbox").first().click();
  await page.getByRole("button", { name: /Score my answer/ }).click();
  await page.getByRole("link", { name: "Practise this in phases" }).click();
  await expect(title(page)).toHaveText("Little shop");
});

for (const colorScheme of ["light", "dark"] as const)
  test(`the screens of a practice fit a phone and a tablet, ${colorScheme}`, async ({ signedInPage: page }, { project }) => {
    test.skip(project.name === "phone", "sets its own sizes");
    await page.emulateMedia({ colorScheme });
    const look = async (name: string) => {
      for (const width of [390, 900, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect.soft(sideways, `${name} at ${width}`).toBe(0);
        const small = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("main a, main button, main textarea, main summary, main [role=checkbox]")]
            .filter((e) => {
              const { height } = e.getBoundingClientRect();
              return height > 0 && Math.max(height, e.closest("label")?.getBoundingClientRect().height ?? 0) < 43.5;
            })
            .map((e) => e.textContent),
        );
        expect.soft(small, `${name} at ${width}`).toEqual([]);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${colorScheme}-${width}.png`, fullPage: true });
      }
    };
    await page.goto(path);
    await expect(title(page)).toHaveText("Little shop");
    await look("1-ready");
    await start(page);
    await look("2-write");
    for (const id of ["requirements", "data", "interfaces"]) await work(page, id, 2);
    await page.getByLabel("Your notes").pressSequentially("A web app, an API and a database. Orders go through a queue.");
    await clickUntil(page, /^Compare/, () => expect(page.getByText("Secret answer for design.")).toBeVisible({ timeout: 3000 }));
    await look("3-compare");
    await work(page, "design", 1);
    await work(page, "deep", 0, true);
    await expect(title(page)).toHaveText("7 of 15 points covered");
    await look("4-report");
    await page.goto("/design");
    await expect(page.getByText("Practise it yourself")).toBeVisible();
    await look("5-list");
  });
