import { eq } from "drizzle-orm";
import type { Page } from "@playwright/test";

import { answer as answers, question } from "@/db/schema";

import { clickUntil, expect, test } from "./fixtures";

const card = (page: Page) => page.locator("[data-question]");

async function readTutorial(page: Page) {
  await page.goto("/tutorials/java-01");
  await clickUntil(page, "Mark as read", () => expect(page.getByText("Its questions are part of your daily review.")).toBeVisible({ timeout: 2000 }));
}

async function startReview(page: Page) {
  await readTutorial(page);
  await page.goto("/review");
  await clickUntil(page, "Start today’s review", () => expect(card(page)).toBeVisible({ timeout: 2000 }));
}

/** Answers the question on the screen, whichever kind it is. */
async function answer(page: Page) {
  const score = page.getByRole("button", { name: "Score my answer" });
  const right = page.getByRole("button", { name: "Right" });
  const model = page.getByRole("button", { name: "Show model answer" });
  await expect(right.or(model)).toBeVisible();
  if (await model.isVisible()) {
    await clickUntil(page, "Show model answer", () => expect(score).toBeVisible({ timeout: 2000 }));
    for (const point of await page.getByRole("checkbox").all()) await point.click();
    await score.click();
  } else await clickUntil(page, "Right", () => expect(page.getByRole("button", { name: /Next question|Finish/ })).toBeVisible({ timeout: 2000 }));
}

async function finishQuiz(page: Page) {
  for (let i = 0; i < 20; i++) {
    const before = await card(page).getAttribute("data-question");
    await answer(page);
    const next = page.getByRole("button", { name: /^(Next question|Finish)$/ });
    const isLast = (await next.textContent()) === "Finish";
    // On the last section of the day a dialog with the rewards is in the way.
    await next.click();
    if (isLast) return expect(page.getByRole("heading", { name: /^\d+ of \d+ right$/ })).toBeVisible();
    await expect(page.locator(`[data-question="${before}"]`)).toBeHidden();
  }
  throw new Error("the quiz did not end");
}

async function finishLesson(page: Page, path: string) {
  await page.goto(path);
  const done = page.getByRole("button", { name: "Mark as done" });
  await expect(async () => {
    if (!(await done.isVisible())) await page.getByRole("button", { name: "Next", exact: true }).click({ timeout: 1000 });
    await expect(done).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 15_000, intervals: [50] });
  await done.click();
}

test("a full day: all five sections, then the badge", async ({ signedInPage: page }) => {
  test.setTimeout(90_000);
  await startReview(page);
  await finishQuiz(page);
  await page.goto("/mix");
  await clickUntil(page, "Start mixed practice", () => expect(card(page)).toBeVisible({ timeout: 2000 }));
  await finishQuiz(page);
  await finishLesson(page, "/coding/java-01");
  await expect(page.getByRole("status").filter({ hasText: "Done" })).toBeVisible();
  await page.goto("/home");
  await expect(page.getByText("4 of 5 done, 1 section to go.")).toBeVisible();

  await finishLesson(page, "/design/aws-01");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: /badge!$/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Great!" }).click();
  await expect(dialog).toBeHidden();

  await page.goto("/home");
  await expect(page.getByText("Everything done. A perfect day!")).toBeVisible();
  await expect(page.getByText("1-day streak")).toBeVisible();
  await page.goto("/progress?view=rewards");
  await expect(page.getByRole("heading", { name: "Badges: 1 of 7 collected" })).toBeVisible();
});

test("a double click scores once", async ({ signedInPage: page, user, db }) => {
  await startReview(page);
  await expect(page.getByRole("button", { name: "Right" })).toBeVisible();
  await page.getByRole("button", { name: "Right" }).dblclick();
  const verdict = page.getByText(/^Correct \+\d+ points$/);
  await expect(verdict).toBeVisible();
  const shown = (await verdict.textContent())!.match(/\d+/)![0];
  expect(await db.select().from(answers).where(eq(answers.userId, user.id))).toHaveLength(1);
  await page.goto("/home");
  await expect(page.getByText(`${shown} points`)).toBeVisible();
});

test("the same answer sent several times at once scores once", async ({ signedInPage: page, user, db }) => {
  await startReview(page);
  // The same request again, as a second tab or an impatient network would send it.
  let copies: number[] = [];
  await page.route("**/review", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const again = await Promise.all(Array.from({ length: 5 }, () => page.request.fetch(request)));
    copies = again.map((r) => r.status());
    await route.fulfill({ response: again[0] });
  });
  await page.getByRole("button", { name: "Right" }).click();
  await expect(page.getByText(/^Correct/)).toBeVisible();
  expect(copies).toEqual([200, 200, 200, 200, 200]);
  expect(await db.select().from(answers).where(eq(answers.userId, user.id))).toHaveLength(1);
  await page.goto("/home");
  await expect(page.getByText(/^10 points/)).toBeVisible();
});

test("nothing that is sent for an unanswered question gives the answer away", async ({ signedInPage: page, db }) => {
  await readTutorial(page);
  const sent: Promise<string>[] = [];
  page.on("response", (r) => {
    if (/html|x-component|json/.test(r.headers()["content-type"] ?? "")) sent.push(r.text().catch(() => ""));
  });
  await page.goto("/review");
  await clickUntil(page, "Start today’s review", () => expect(card(page)).toBeVisible({ timeout: 2000 }));
  await page.reload();
  await expect(page.getByRole("button", { name: "Right" })).toBeVisible();
  const id = (await card(page).getAttribute("data-question"))!;
  const [{ body }] = await db.select().from(question).where(eq(question.id, id));
  const all = (await Promise.all(sent)).join("\n");
  expect(all).toContain(id); // the texts are the ones with the question
  expect(all).not.toContain(body.why);
  expect(all).not.toContain("Secret");
  // and the answers do come after answering
  await page.getByRole("button", { name: "Right" }).click();
  await expect(page.getByText(body.why!)).toBeVisible();
});

test("the keys 1 to 4 answer", async ({ signedInPage: page }) => {
  await startReview(page);
  await expect(page.getByRole("button", { name: "Right" })).toBeVisible();
  await expect(async () => {
    await page.keyboard.press("2");
    await expect(page.getByRole("button", { name: /Next question/ })).toBeVisible({ timeout: 1500 });
  }).toPass();
});

test("a Soon button only shows its hint", async ({ signedInPage: page }) => {
  const posts: string[] = [];
  for (const [path, name, hint] of [
    ["/tutorials/java-01", /Walk me through it/, "Walk me through it is coming later."],
    ["/coding/java-01", /More details/, "More details is coming later."],
    ["/tutorials", /Write now/, "Write now is coming later."],
  ] as const) {
    await page.goto(path);
    page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
    await expect(async () => {
      if (!(await page.getByText(hint).isVisible())) await page.getByRole("button", { name }).click({ force: true });
      await expect(page.getByText(hint)).toBeVisible({ timeout: 500 });
    }).toPass();
    expect(page.url()).toContain(path);
  }
  expect(posts).toEqual([]);
});

test("topics can be switched off and made a priority", async ({ signedInPage: page }) => {
  await page.goto("/tutorials");
  const star = page.getByRole("button", { name: "Priority: Topic 2" });
  await clickUntil(page, "Priority: Topic 2", () => expect(star).toHaveAttribute("aria-pressed", "true", { timeout: 1000 }));
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  const box = page.getByRole("checkbox", { name: "Topic 2" });
  await box.click();
  await expect(box).not.toBeChecked();
  await expect(star).toHaveAttribute("aria-pressed", "false");
});

test("an unknown tutorial or lesson is not found", async ({ signedInPage: page }) => {
  for (const path of ["/tutorials/nope", "/coding/nope", "/design/nope"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  }
});
