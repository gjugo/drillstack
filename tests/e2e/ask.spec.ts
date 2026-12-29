import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { sessionItem, tutorial } from "@/db/schema";

import { clickUntil, expect, startAsGuest, startMix, test } from "./fixtures";

const dialogOf = (page: Page) => page.getByRole("dialog", { name: "Ask a question" });
const askButton = (page: Page) => page.getByRole("button", { name: "Ask a question" });
const openDialog = (page: Page) => clickUntil(page, "Ask a question", () => expect(dialogOf(page)).toBeVisible({ timeout: 1000 }));
const fromClipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

async function copyPrompt(page: Page) {
  await dialogOf(page).getByRole("button", { name: "Copy prompt" }).click();
  await expect(dialogOf(page).getByRole("status")).toHaveText(/^Copied/);
  return fromClipboard(page);
}

test.beforeEach(({ context }) => context.grantPermissions(["clipboard-read", "clipboard-write"]));

test("a prompt about an answered question, with the keyboard only, and again in the result", async ({ signedInPage: page, user, db }) => {
  const sessionId = await startMix(db, user.id, ["bulk-java-1"]);
  await db.update(sessionItem).set({ options: ["Wrong 1", "Right", "Wrong 2", "Wrong 3"] }).where(eq(sessionItem.sessionId, sessionId));
  const posts: string[] = [];
  page.on("request", (r) => r.method() === "POST" && posts.push(r.postData() ?? ""));
  await page.goto("/mix");
  await expect(page.getByRole("button", { name: "Wrong 1" })).toBeVisible();
  await expect(askButton(page)).toHaveCount(0);
  await clickUntil(page, "Wrong 1", () => expect(askButton(page)).toBeVisible({ timeout: 2000 }));
  const before = posts.length;

  await askButton(page).press("Enter");
  const field = dialogOf(page).getByRole("textbox", { name: "Your question" });
  await expect(field).toBeFocused();
  await page.keyboard.type("Why not 1 or 2?");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Tab");
  await expect(dialogOf(page).getByRole("button", { name: "Copy prompt" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialogOf(page).getByRole("status")).toHaveText(/^Copied/);
  const prompt = await fromClipboard(page);
  for (const part of ["> Why not 1 or 2?", "What does bulk-java-1 ask?", "1. Wrong 1\n2. Right\n3. Wrong 2\n4. Wrong 3", "### Correct answer\n\nRight", 'I chose "Wrong 1". That was wrong.', "Secret reason bulk-java-1.", "Secret background."])
    expect(prompt).toContain(part);
  expect(prompt).not.toContain(user.email);
  expect(prompt).not.toContain("Secret walkthrough");
  expect(posts).toHaveLength(before); // nothing went to the server

  await page.keyboard.press("Escape");
  await expect(dialogOf(page)).toBeHidden();
  await expect(askButton(page)).toBeFocused();

  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "0 of 1 right" })).toBeVisible();
  await page.getByText("What does bulk-java-1 ask?").click();
  await openDialog(page);
  const again = await copyPrompt(page);
  expect(again).toContain("3. Wrong 2");
  expect(again).toContain("wait for my question");
  expect(again).not.toContain("What I answered");
});

test("a prompt about an open question has the notes and the ticks", async ({ signedInPage: page, user, db }) => {
  await startMix(db, user.id, ["design-o01"]);
  await page.goto("/mix");
  const notes = page.getByRole("textbox", { name: "Your notes" });
  await expect(async () => {
    await notes.fill("");
    await notes.fill("Two shelves");
    await page.getByRole("button", { name: "Show model answer" }).click({ timeout: 1000 });
    await expect(page.getByRole("checkbox").first()).toBeVisible({ timeout: 2000 });
  }).toPass();
  await expect(askButton(page)).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Point 2" }).click();
  await page.getByRole("button", { name: "Score my answer: 1 of 2" }).click();
  await expect(askButton(page)).toBeVisible();
  await expect(page.getByText("Daily review done!")).toBeHidden({ timeout: 10_000 }); // it would cover the dialog for a moment
  await openDialog(page);
  const prompt = await copyPrompt(page);
  expect(prompt).toContain("### Model answer\n\nModel answer");
  expect(prompt).toContain("> Two shelves");
  expect(prompt).toContain("- [ ] Point 1\n- [x] Point 2");
});

test("a prompt about a lesson names the step on the screen, and its text comes with the dialog", async ({ signedInPage: page }) => {
  const posts: string[] = [];
  page.on("request", (r) => r.method() === "POST" && posts.push(r.postData() ?? ""));
  await page.goto("/coding/java-01");
  await openDialog(page);
  const field = dialogOf(page).getByRole("textbox", { name: "Your question" });
  await field.fill("What is IO?");
  await field.press("ArrowRight");
  const first = await copyPrompt(page);
  for (const part of ["> What is IO?", "Step 1 of 3: Import", '```java\nimport java.util.List;\nvoid main() { IO.println("hi"); }\n```', "### File: a.txt"]) expect(first).toContain(part);
  expect(first).not.toContain("in simple words");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Step 1 of 3", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await openDialog(page);
  expect(await copyPrompt(page)).toContain("Step 2 of 3: Main");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Whole code" }).click();
  await expect(askButton(page)).toBeVisible();
  expect(posts.filter((body) => body.includes("java-01"))).toHaveLength(1);
  expect(posts.join()).not.toContain("What is IO?");
});

test("tutorials and system designs have a prompt too", async ({ signedInPage: page }) => {
  await page.goto("/tutorials/java-01");
  await openDialog(page);
  expect(await copyPrompt(page)).toContain("### Skip it when\n\n- Rarely");
  await page.goto("/design/aws-01");
  await openDialog(page);
  const design = await copyPrompt(page);
  for (const part of ["Step 1 of 4: Goals", "- API -> Database (async)", "3. API -> Browser: 409 sold out (refused)", "`id` uuid, primary key: unique"]) expect(design).toContain(part);
});

test("without a clipboard the older way works inside the dialog", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.addEventListener("copy", () => Object.assign(window, { copied: String((document.activeElement as HTMLTextAreaElement).value) }));
  });
  await page.goto("/styleguide");
  await openDialog(page);
  const button = dialogOf(page).getByRole("button", { name: "Copy prompt" });
  await button.click();
  await expect(dialogOf(page).getByRole("status")).toHaveText(/^Copied/);
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toContain("Why does the hive scale");
  await expect(button).toBeFocused();
});

test("when copying fails, the prompt is there to copy by hand", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.execCommand = () => false;
  });
  await page.goto("/styleguide");
  await openDialog(page);
  const whole = dialogOf(page).getByRole("textbox", { name: "The whole prompt" });
  await expect(whole).toBeHidden();
  await dialogOf(page).getByRole("button", { name: "Copy prompt" }).click();
  await expect(dialogOf(page).getByRole("status")).toHaveText(/did not work/);
  await expect(whole).toBeFocused();
  const [selected, all] = await whole.evaluate((area: HTMLTextAreaElement) => [area.selectionEnd - area.selectionStart, area.value.length]);
  expect(selected).toBe(all);
});

test("a text that does not come is said so, and can be asked for again", async ({ signedInPage: page }) => {
  await page.goto("/tutorials/java-01");
  await expect(askButton(page)).toBeVisible();
  await page.route("**/tutorials/java-01", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await openDialog(page);
  await expect(dialogOf(page).getByRole("status")).toHaveText(/could not be loaded/);
  await expect(dialogOf(page).getByRole("button", { name: "Copy prompt" })).toBeDisabled();
  await page.unroute("**/tutorials/java-01");
  await page.keyboard.press("Escape");
  await openDialog(page);
  expect(await copyPrompt(page)).toContain("- Title: Records");
});

test("a text that came is not called missing because an earlier request failed", async ({ signedInPage: page }) => {
  await page.goto("/tutorials/java-01");
  await expect(askButton(page)).toBeVisible();
  let fail = () => {};
  const isHeld = new Promise<void>((resolve) => (fail = resolve));
  let requests = 0;
  await page.route("**/tutorials/java-01", async (route) => {
    if (route.request().method() !== "POST" || ++requests > 1) return route.continue();
    await isHeld;
    return route.abort();
  });
  await openDialog(page);
  await expect.poll(() => requests).toBe(1);
  await page.keyboard.press("Escape");
  await openDialog(page);
  fail();
  expect(await copyPrompt(page)).toContain("- Title: Records");
});

test("a text that was corrected is fetched again", async ({ signedInPage: page, db }, { project }) => {
  // A draft, because it is never read from the cache; and one for each project, because they share the database.
  const part = project.name === "phone" ? 4 : 3;
  const id = `java-01-p${part}`;
  const [first] = await db.select().from(tutorial).where(eq(tutorial.id, "java-01"));
  await db.insert(tutorial).values({ ...first, id, part, title: "Before", status: "draft" });
  try {
    await page.goto(`/tutorials/${id}`);
    await openDialog(page);
    expect(await copyPrompt(page)).toContain("- Title: Before");
    await page.keyboard.press("Escape");
    await db.update(tutorial).set({ title: "After" }).where(eq(tutorial.id, id));
    await page.getByRole("button", { name: /^Priority/ }).click(); // refreshes the page
    await expect(page.getByRole("heading", { name: "After" })).toBeVisible();
    await openDialog(page);
    expect(await copyPrompt(page)).toContain("- Title: After");
  } finally {
    await db.delete(tutorial).where(eq(tutorial.id, id));
  }
});

test("a guest can use it for what is open, and has no button where it is not", async ({ page }) => {
  await page.goto("/try");
  await startAsGuest(page);
  await page.goto("/tutorials/java-01");
  await openDialog(page);
  expect(await copyPrompt(page)).toContain("- Title: Records");
  await page.goto("/tutorials/java-01-p2");
  await expect(page.getByRole("heading", { name: "Not for today" })).toBeVisible();
  await expect(askButton(page)).toHaveCount(0);
});

for (const height of [844, 420])
  test(`the dialog fits a phone ${height} px high, with the prompt open`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height });
    await page.goto("/styleguide");
    await openDialog(page);
    await dialogOf(page).getByText("Show the prompt").click();
    await expect(dialogOf(page).getByRole("textbox", { name: "The whole prompt" })).toBeVisible();
    const box = (await dialogOf(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(await dialogOf(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
  });
