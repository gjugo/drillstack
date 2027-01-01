import { and, eq, isNotNull } from "drizzle-orm";
import type { Page } from "@playwright/test";

import { defaultTimezone } from "@/config/settings";
import { answer as answers, contentDone, dailyProgress, question, sessionItem, trackChoice, tutorial } from "@/db/schema";
import { formatDay, localDay, weekOf } from "@/domain/day";

import { clickUntil, expect, markAsRead as readToEnd, startMix, test } from "./fixtures";

const card = (page: Page) => page.locator("[data-question]");

/** One of the large numbers on Today. */
const figure = (page: Page, label: string) => page.locator("main dl > div").filter({ hasText: label }).locator("dd");

const markAsRead = (page: Page) =>
  readToEnd(page, () => expect(page.getByRole("status")).toHaveText("Read", { timeout: 2000 }));

async function readTutorial(page: Page) {
  await page.goto("/tutorials/java-01");
  await readToEnd(page, () => expect(page.getByText("Its questions are part of your daily review.")).toBeVisible({ timeout: 2000 }));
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
    await clickUntil(page, "Show model answer", () => expect(page.getByRole("checkbox").first()).toBeVisible({ timeout: 2000 }));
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
  await expect(figure(page, "day streak")).toHaveText("1");
  await expect(page.locator("[aria-current=date]")).toHaveText(/a full day$/);
  await page.goto("/progress?view=rewards");
  await expect(page.getByRole("heading", { name: "Badges: 1 of 7 collected" })).toBeVisible();
});

test("the day leads from one part to the next", async ({ signedInPage: page }) => {
  const next = page.getByRole("listitem").filter({ hasText: "Start" });
  await page.goto("/home");
  // Without a tutorial there is nothing to review yet, so the day begins with the tutorial itself.
  await expect(next).toContainText("Tutorials");
  await next.getByRole("link").click();
  await expect(page).toHaveURL(/\/tutorials\/.+/);
  await markAsRead(page);
  await page.locator("main").getByRole("link", { name: "Daily review" }).click();
  await clickUntil(page, "Start today’s review", () => expect(card(page)).toBeVisible({ timeout: 2000 }));
});

test("Today shows the week, and the next part stays above it", async ({ signedInPage: page, user, db }) => {
  const today = localDay(defaultTimezone);
  const week = weekOf(today);
  const [full, other] = week.filter((day) => day !== today);
  await db.insert(dailyProgress).values([
    { userId: user.id, day: full, isFull: true, mixDone: true },
    { userId: user.id, day: other, mixDone: true, points: 40 },
  ]);
  await page.goto("/home");
  const days = page.getByRole("region", { name: "This week" }).getByRole("listitem");
  const says = (day: string) => (day === full ? "a full day" : day > today ? "still to come" : day === other ? "1 of 5 parts" : "0 of 5 parts");
  const names = (await days.locator(".sr-only").allTextContents()).map((text) => text.trim());
  expect(names).toEqual(week.map((day) => `${formatDay(day, { weekday: "long" })}: ${says(day)}`));
  await expect(page.locator("main [aria-current=date] .sr-only")).toContainText(formatDay(today, { weekday: "long" }));
  const colours = (day: string) => days.nth(week.indexOf(day)).locator("[data-section]").evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell).backgroundColor));
  expect(new Set(await colours(full))).toEqual(new Set(["rgb(240, 185, 46)"]));
  expect((await colours(other))[2]).toBe("rgb(116, 52, 166)");
  await expect(figure(page, "points")).toHaveText("40");

  const top = async (width: number) => {
    await page.setViewportSize({ width, height: 844 });
    const [parts, strip, badge] = await Promise.all([
      page.locator("main ul").first().boundingBox(),
      page.getByRole("region", { name: "This week" }).boundingBox(),
      page.getByText(/badge\.$/).boundingBox(),
    ]);
    return { parts: parts!, strip: strip!, badge: badge! };
  };
  const phone = await top(390);
  expect(phone.strip.y).toBeGreaterThan(phone.parts.y + phone.parts.height);
  const laptop = await top(1280);
  expect(laptop.strip.y).toBeGreaterThan(laptop.badge.y + laptop.badge.height);
  expect(laptop.strip.x + laptop.strip.width).toBeLessThan(laptop.parts.x);
});

test("the way on stays in reach on a phone", async ({ signedInPage: page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/coding/java-01");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeInViewport({ ratio: 1 });
  await startReview(page);
  await page.getByRole("button", { name: "Right" }).click();
  await expect(page.getByRole("button", { name: /^(Next question|Finish)$/ })).toBeInViewport({ ratio: 1 });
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
  await expect(figure(page, "points")).toHaveText(shown);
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
  const verdict = page.getByText(/^Correct \+\d+ points$/);
  await expect(verdict).toBeVisible();
  const shown = (await verdict.textContent())!.match(/\d+/)![0]; // the set is random, and so is its first level
  expect(copies).toEqual([200, 200, 200, 200, 200]);
  expect(await db.select().from(answers).where(eq(answers.userId, user.id))).toHaveLength(1);
  await page.goto("/home");
  await expect(figure(page, "points")).toHaveText(shown);
});

test("the chosen answer is marked while the server checks it", async ({ signedInPage: page }) => {
  await startReview(page);
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route("**/review", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  const chosen = page.getByRole("button", { name: "Right" });
  await chosen.click();
  await expect(chosen).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("group", { name: "Answers" }).locator("[aria-busy]")).toHaveCount(1);
  letGo();
  await expect(page.getByText(/^Correct \+\d+ points$/)).toBeVisible();
  await expect(page.locator("button[aria-busy]")).toHaveCount(0);
});

test("a letter of the day rises once, when its part has progressed", async ({ signedInPage: page }) => {
  await page.addInitScript(() => {
    const rises: unknown[] = [];
    Object.assign(window, { rises });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this instanceof SVGPathElement) rises.push((frames as Keyframe[]).map((f) => f.clipPath));
      return animate.call(this, frames, options);
    };
  });
  const rises = () => page.evaluate(() => (window as unknown as { rises: unknown[] }).rises);
  const today = page.getByRole("heading", { name: "Today", exact: true });
  await page.goto("/home");
  await expect(today).toBeVisible();
  const next = page.getByRole("listitem").filter({ hasText: "Start" }).getByRole("link");
  await next.click();
  await markAsRead(page);
  await page.locator("main").getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByText("1 of 5 done")).toBeVisible();
  const once = [["inset(100% 0 0)", "inset(0% 0 0)"]];
  await expect.poll(rises).toEqual(once);
  // Only a visit: nothing has progressed.
  await page.getByRole("link", { name: "Library" }).click();
  await expect(today).toBeHidden();
  await page.getByRole("link", { name: "Today", exact: true }).last().click();
  await expect(today).toBeVisible();
  expect(await rises()).toEqual(once);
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

test("a question counts as shown when it is opened, not when its page is loaded ahead", async ({ signedInPage: page, user, db }) => {
  const sessionId = await startMix(db, user.id, ["bulk-java-1"]);
  const shown = () => db.$count(sessionItem, and(eq(sessionItem.sessionId, sessionId), isNotNull(sessionItem.shownAt)));

  const isAhead = (url: string, headers: Record<string, string>) => new URL(url).pathname === "/mix" && headers["next-router-prefetch"] !== undefined;
  const ahead = page.waitForResponse((r) => isAhead(r.url(), r.request().headers()));
  await page.goto("/home");
  await ahead;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000); // the server may go on after its answer
  expect(await shown()).toBe(0);

  await page.goto("/mix");
  await expect(card(page)).toBeVisible();
  expect(await shown()).toBe(1);
});

test("the keys 1 to 4 answer", async ({ signedInPage: page }) => {
  await startReview(page);
  await expect(page.getByRole("button", { name: "Right" })).toBeVisible();
  await expect(async () => {
    await page.keyboard.press("2");
    await expect(page.getByRole("button", { name: /Next question/ })).toBeVisible({ timeout: 1500 });
  }).toPass();
});

test("the arrow keys still work after a click on Next", async ({ signedInPage: page }) => {
  await page.goto("/design/aws-01");
  await clickUntil(page, "Next", () => expect(page.getByText("Step 2 of")).toBeVisible({ timeout: 1000 }));
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Step 3 of")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Step 2 of")).toBeVisible();
  // the text beside the last actor is not cut off
  const cut = await page.locator("svg[role=img]").evaluate((svg) => {
    const { right } = svg.getBoundingClientRect();
    return [...svg.querySelectorAll("text")].filter((t) => t.getBoundingClientRect().right > right).map((t) => t.textContent);
  });
  expect(cut).toEqual([]);
});

/** Nothing is played; the texts are collected instead. */
const recordSpeech = (page: Page) =>
  page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    window.speechSynthesis.speak = ({ text }) => void spoken.push(text);
  });

test("reading aloud also names the services of a design", async ({ signedInPage: page }) => {
  await recordSpeech(page);
  await page.goto("/design/aws-01");
  const service = page.getByRole("heading", { name: "API", level: 4 });
  await clickUntil(page, "Next", () => expect(service).toBeVisible({ timeout: 500 }));
  await page.getByRole("button", { name: "Read aloud" }).click();
  const spoken = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
  expect(spoken).toEqual(expect.arrayContaining(["API", "Serves"]));
  // What stands below every step is not repeated with each of them.
  expect(spoken.join(" ")).not.toContain("Close to it");
});

test("reading aloud ends when the page is left", async ({ signedInPage: page }) => {
  await recordSpeech(page);
  await page.goto("/tutorials/java-01");
  await clickUntil(page, "Read aloud", () => expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible({ timeout: 1000 }));
  await page.getByRole("link", { name: "Today" }).last().click();
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Read aloud" })).toBeVisible();
});

test("another area can be chosen when the chosen one has no questions left", async ({ signedInPage: page, user, db }) => {
  await db.insert(trackChoice).values({ userId: user.id, area: "quiz", track: "java" });
  const ids = (await db.select({ id: question.id }).from(question).where(eq(question.trackId, "java"))).map((q) => q.id);
  const sessionId = await startMix(db, user.id, ids);
  await db.insert(answers).values(ids.map((questionId) => ({ userId: user.id, sessionId, questionId, isCorrect: true, points: 5, ranked: false })));
  await page.goto("/mix");
  await expect(page.getByText("There is nothing more to repeat for now.")).toBeVisible();
  await clickUntil(page, "System design", () => expect(page.getByRole("button", { name: "5 more questions" })).toBeVisible({ timeout: 2000 }));
});

test("a Soon button only shows its hint", async ({ signedInPage: page }) => {
  const posts: string[] = [];
  for (const [path, name, hint] of [
    ["/tutorials", /Write now/, "Write now is coming later."],
    ["/coding", /Write now/, "Write now is coming later."],
  ] as const) {
    await page.goto(path);
    page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
    await expect(async () => {
      // By keyboard: a click needs `force` on an aria-disabled button, and then hits its neighbour while the page still moves
      if (!(await page.getByText(hint).isVisible())) await page.getByRole("button", { name }).press("Enter");
      await expect(page.getByText(hint)).toBeVisible({ timeout: 500 });
    }).toPass();
    expect(page.url()).toContain(path);
  }
  expect(posts).toEqual([]);
});

test("topics can be switched off and made a priority", async ({ signedInPage: page }) => {
  await page.goto("/tutorials?track=java");
  const open = () => page.getByText("Choose topics").click();
  await open();
  const star = page.getByRole("button", { name: "Priority: Topic 2" });
  const saved = page.waitForResponse((r) => r.request().method() === "POST"); // the star shows before it is saved
  await clickUntil(page, "Priority: Topic 2", () => expect(star).toHaveAttribute("aria-pressed", "true", { timeout: 1000 }));
  await (await saved).finished();
  await page.reload();
  await open();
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

/** A phone with little height, so that nothing fits on the screen as a whole. */
const smallPhone = { width: 390, height: 560 };

test("a tutorial is marked as read at its end, and that can be undone", async ({ signedInPage: page, user, db }) => {
  await page.setViewportSize(smallPhone);
  await page.goto("/tutorials/java-01");
  const done = () => db.$count(contentDone, eq(contentDone.userId, user.id));
  const read = page.getByRole("button", { name: "Mark as read" });
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await expect(read).toHaveCount(0);
  await clickUntil(page, "Continue", () => expect(read).toBeVisible({ timeout: 700 }));
  expect(await done()).toBe(0);

  await read.click();
  await expect(page.getByRole("status")).toBeFocused();
  expect(await done()).toBe(1);
  await page.getByRole("button", { name: "Mark as not read" }).click();
  await expect(read).toBeFocused();
  expect(await done()).toBe(0);
});

test("after a wrong answer a small screen shows the reason and the right answer", async ({ signedInPage: page, user, db }) => {
  await page.setViewportSize(smallPhone);
  await startMix(db, user.id, ["bulk-java-1", "bulk-java-2"]);
  await page.goto("/mix");
  // As tall as a real question with code. The made-up one is so short that everything fits without scrolling.
  await page.addStyleTag({ content: "main h1 { padding-bottom: 14rem }" });
  await clickUntil(page, "Wrong 1", () => expect(page.getByRole("button", { name: "Next question" })).toBeVisible({ timeout: 2000 }));
  const bar = page.getByRole("button", { name: "Next question" });
  const reason = page.getByText("Secret reason bulk-java-1.");
  await expect(async () => {
    const [text, edge] = [(await reason.boundingBox())!, (await bar.boundingBox())!];
    expect(text.y + text.height).toBeLessThan(edge.y - 12);
  }).toPass({ timeout: 3000 });
  await expect(page.getByRole("button", { name: "Right" })).toBeInViewport({ ratio: 1 });
});

test("the keyboard keeps its place from one question to the result", async ({ signedInPage: page, user, db }) => {
  await startMix(db, user.id, ["bulk-java-1", "bulk-java-2", "design-o01"]);
  await page.goto("/mix");
  const title = page.getByRole("heading", { level: 1 });
  await clickUntil(page, "Wrong 1", () => expect(page.getByRole("button", { name: "Next question" })).toBeFocused({ timeout: 2000 }));
  await page.keyboard.press("Enter");
  await expect(title).toHaveText("What does bulk-java-2 ask?");
  await expect(title).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("group", { name: "Answers" }).getByRole("button").first()).toBeFocused();
  await page.getByRole("button", { name: "Right" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: /^Correct, \d+ points$/ })).toBeAttached();
  await page.getByRole("button", { name: "Next question" }).press("Enter");

  await page.getByRole("button", { name: "Show model answer" }).press("Enter");
  await expect(page.locator(":focus")).toHaveText("Model answer");
  await page.getByRole("checkbox").first().press("Space");
  await page.getByRole("button", { name: "Score my answer: 1 of 2" }).press("Enter");
  await page.getByRole("button", { name: "Finish" }).press("Enter");
  await expect(title).toHaveText("1 of 3 right");
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();

  // What was missed is there to read again.
  await page.getByText("What does bulk-java-1 ask?").click();
  await expect(page.getByText("Secret reason bulk-java-1.")).toBeVisible();
  await expect(page.getByText("What does bulk-java-2 ask?")).toHaveCount(0);
});

test("an open prompt is not scored before its checklist has been seen", async ({ signedInPage: page, user, db }) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await startMix(db, user.id, ["design-o01"]);
  await page.goto("/mix");
  const none = page.getByRole("button", { name: "I covered none of them" });
  await clickUntil(page, "Show model answer", () => expect(page.getByText("Model answer", { exact: true })).toBeVisible({ timeout: 2000 }));
  await expect(none).toHaveCount(0);
  await clickUntil(page, "Continue", () => expect(none).toBeVisible({ timeout: 700 }));
  expect(await db.$count(answers, eq(answers.userId, user.id))).toBe(0);
  await none.click();
  await expect(page.getByRole("button", { name: "Finish" })).toBeVisible();
});

test("a double tap on the way to the checklist scores nothing", async ({ signedInPage: page, user, db }) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await startMix(db, user.id, ["design-o01"]);
  await page.goto("/mix");
  await clickUntil(page, "Show model answer", () => expect(page.getByText("Model answer", { exact: true })).toBeVisible({ timeout: 2000 }));
  const { x, y, width, height } = (await page.getByRole("button", { name: "Continue" }).boundingBox())!;
  for (const delay of [0, 250]) {
    await page.waitForTimeout(delay);
    await page.mouse.click(x + width / 2, y + height / 2);
  }
  await expect(page.getByRole("button", { name: "I covered none of them" })).toBeEnabled();
  expect(await db.$count(answers, eq(answers.userId, user.id))).toBe(0);
});

test("a lesson opens again at the same step", async ({ signedInPage: page }) => {
  await page.goto("/design/aws-01");
  await clickUntil(page, "Next", () => expect(page.getByText("Step 2 of")).toBeVisible({ timeout: 1000 }));
  await expect(page).toHaveURL(/\?step=2$/);
  await page.reload();
  await expect(page.getByText("Step 2 of")).toBeVisible();
  await page.goto("/design/aws-01?step=99");
  await expect(page.getByText("Step 1 of")).toBeVisible();
});

test("the review says when a tutorial that was read has no questions", async ({ signedInPage: page, user, db }) => {
  // Retired, so that no other test comes across it; it still counts as read.
  const [records] = await db.select().from(tutorial).where(eq(tutorial.id, "java-01"));
  await db.insert(tutorial).values({ ...records, id: "java-03", topicId: "java-03", status: "retired" }).onConflictDoNothing();
  await db.insert(contentDone).values({ userId: user.id, kind: "tutorial", contentId: "java-03", doneOn: "2026-01-01" });
  await page.goto("/review");
  await expect(page.getByText("What you have read has no questions yet.")).toBeVisible();
});
