import type { Page } from "@playwright/test";

import { makeExplanationId, type Breakdown } from "@/content/explanation";
import { explanation, question } from "@/db/schema";
import { hashOf } from "@/services/explanations";

import { clickUntil, expect, startMix, test } from "./fixtures";

const phone = { width: 390, height: 700 };

test("a walkthrough opens above the page, leads through its screens and gives the place back", async ({ signedInPage: page }) => {
  await page.setViewportSize(phone);
  await page.goto("/tutorials/java-01");
  const dialog = page.getByRole("dialog", { name: "Walk me through it" });
  const button = page.getByRole("button", { name: "Walk me through it" });
  await button.scrollIntoViewIfNeeded();
  await clickUntil(page, "Walk me through it", () => expect(dialog).toBeVisible({ timeout: 1000 }));
  const place = await page.evaluate(() => scrollY);
  const title = (name: string) => dialog.getByRole("heading", { name, exact: true });

  await expect(title("The question")).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Back" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(title("The parts")).toBeFocused();
  await expect(dialog.getByRole("img", { name: /^Overview: User to API/ })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("img", { name: "Browser to API: GET /; API to Browser: 200" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(title("The parts")).toBeVisible();
  for (const name of ["In order", "Tables", "Layers", "Times"]) {
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(title(name)).toBeFocused();
    // The way on stays on the screen, and nothing sticks out at the side.
    await expect(dialog.getByRole("button", { name: /^(Next|Done)$/ })).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
  }
  await expect(dialog.getByText("Screen 6 of 6")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(place);
});

test("Back on the phone closes the walkthrough and keeps the place in it", async ({ signedInPage: page }) => {
  await page.goto("/tutorials/java-01");
  const dialog = page.getByRole("dialog");
  const button = page.getByRole("button", { name: "Walk me through it" });
  await clickUntil(page, "Walk me through it", () => expect(dialog).toBeVisible({ timeout: 1000 }));
  await expect(dialog.getByRole("heading", { name: "The question" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("Screen 2 of 6")).toBeVisible();
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/tutorials\/java-01$/);

  await button.click();
  await expect(dialog.getByText("Screen 2 of 6")).toBeVisible();
  // Impatient, but still on the page.
  await page.evaluate(() => {
    for (let i = 0; i < 2; i++) document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/tutorials\/java-01$/);
});

test("on a short screen the walkthrough scrolls instead of squashing its content", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 240 });
  await page.goto("/styleguide");
  const dialog = page.getByRole("dialog");
  await clickUntil(page, "Walk me through it", () => expect(dialog).toBeVisible({ timeout: 1000 }));
  for (const name of ["In order", "The layers", "Over time", "Remember"]) {
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByRole("heading", { name, exact: true })).toBeFocused();
  }
  const code = dialog.locator("pre");
  const [text, box] = await code.evaluate((pre) => [pre.scrollHeight, pre.parentElement!.clientHeight]);
  expect(box).toBeGreaterThanOrEqual(text);
});

test("the code of the next screen starts at the left, wherever the last one was left", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/styleguide");
  const dialog = page.getByRole("dialog");
  await clickUntil(page, "Walk me through it", () => expect(dialog).toBeVisible({ timeout: 1000 }));
  const next = async (name: string) => {
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByRole("heading", { name, exact: true })).toBeFocused();
  };
  for (const name of ["In order", "The layers", "Over time"]) await next(name);
  const code = dialog.locator("pre");
  await code.evaluate((pre) => pre.scrollBy(60, 0));
  expect(await code.evaluate((pre) => pre.scrollLeft)).toBeGreaterThan(0);
  await next("Remember");
  expect(await code.evaluate((pre) => pre.scrollLeft)).toBe(0);
});

test("reading aloud keeps the name of a layer apart from its note", async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    window.speechSynthesis.speak = ({ text }) => void spoken.push(text);
  });
  await page.goto("/styleguide");
  const dialog = page.getByRole("dialog");
  await clickUntil(page, "Walk me through it", () => expect(dialog).toBeVisible({ timeout: 1000 }));
  for (const name of ["In order", "The layers"]) {
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByRole("heading", { name, exact: true })).toBeFocused();
  }
  await dialog.getByRole("button", { name: "Read aloud" }).click();
  const spoken = await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
  expect(spoken).toEqual(expect.arrayContaining(["Edge firewall", "blocks unwanted ports"]));
});

test("the help belongs to the step on the screen", async ({ signedInPage: page }) => {
  await page.goto("/coding/java-01");
  const simple = page.getByText("Import in simple words.");
  await clickUntil(page, "Explain more simply", () => expect(simple).toBeVisible({ timeout: 1000 }));
  await page.getByRole("button", { name: "More details" }).click();
  await expect(page.getByText("Import in more detail.")).toBeVisible();
  await expect(simple).toBeHidden(); // one at a time, or the buttons are far away
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("Import in more detail.")).toBeHidden();
  await expect(page.getByRole("button", { name: "More details" })).toBeFocused();
  await page.getByRole("button", { name: "More details" }).click();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Import in more detail.")).toBeHidden();
  await expect(page.getByText("Main in more detail.")).toBeHidden(); // closed again
  await page.getByRole("button", { name: "More details" }).click();
  await expect(page.getByText("Main in more detail.")).toBeVisible();
  // The summary at the end is no step of the code.
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  await expect(page.getByRole("button", { name: "More details" })).toHaveCount(0);
});

test("what was not written has no button", async ({ signedInPage: page }) => {
  await page.goto("/design/aws-01");
  await expect(page.getByRole("button", { name: /Ask a question/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Explain more simply|More details/ })).toHaveCount(0);
});

test("a design question can be simplified after it was scored, and again in the result", async ({ signedInPage: page, user, db }) => {
  await startMix(db, user.id, ["design-o01"]);
  await page.goto("/mix");
  const simplify = page.getByRole("button", { name: "Simplify" });
  await clickUntil(page, "Show model answer", () => expect(page.getByText("Model answer", { exact: true })).toBeVisible({ timeout: 2000 }));
  await expect(simplify).toHaveCount(0);
  await clickUntil(page, "I covered none of them", () => expect(simplify).toBeVisible({ timeout: 2000 }));
  await simplify.click();
  await expect(page.getByText("A shop in simple words.")).toBeVisible();
  await expect(page.getByText("Daily review done!")).toBeVisible();
  await page.getByRole("button", { name: "Walk me through it" }).click();
  await expect(page.getByRole("dialog").getByText("Screen 1 of 6")).toBeVisible();
  await expect(page.getByText("Daily review done!")).toBeHidden({ timeout: 1000 }); // it covered the title, and would leave by itself after 4 seconds
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(simplify).toBeVisible(); // the answer is still there
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(page.getByRole("heading", { name: "0 of 1 right" })).toBeVisible();
  await page.getByText("Design a shop.").click();
  await simplify.click();
  await expect(page.getByText("A shop in simple words.")).toBeVisible();
});

const node = (id: string, label: string, col: number) => ({ id, label, note: "", kind: "compute" as const, row: 0, col });
const lighthouse = {
  id: "design-lighthouse",
  prompt: "Design the lamp control of a lighthouse.",
  body: { answer: "Two lamps watch each other, and the keeper hears of every change.", rubric: ["A second lamp", "The keeper is told"] },
  simple: "A torch with a spare torch next to it.",
  breakdown: {
    arch: {
      title: "Lamp control",
      nodes: [node("sensor", "Light sensor", 0), node("control", "Lamp control", 1), node("lamp", "Main lamp", 2), node("spare", "Spare lamp", 3)],
      edges: [{ from: "sensor", to: "control", label: "reports darkness" }],
      groups: [],
    },
    deploy: {
      title: "Tower and shore",
      nodes: [node("tower", "Tower box", 0), node("shore", "Shore office", 1), node("phone", "Keeper phone", 2)],
      edges: [{ from: "tower", to: "shore", label: "radio link" }],
      groups: [{ label: "On the rock", nodes: ["tower"] }],
    },
    flow: [
      { from: "sensor", to: "control", text: "The sensor says that night has come." },
      { from: "control", to: "lamp", text: "The control lights the main lamp." },
      { from: "control", to: "spare", text: "The spare takes over when the main lamp stays dark." },
    ],
    explanation: [
      { title: "What decides it", text: "Ships must never see a dark tower." },
      { title: "What fails", text: "A bulb burns out about once a year." },
    ],
  } satisfies Breakdown,
};

test("the model answer of a design question comes in four parts, and they stay after the score", async ({ signedInPage: page, user, db }) => {
  const { id, prompt, body, simple, breakdown } = lighthouse;
  // Retired, so that no other test comes across it; a set that holds it still asks it.
  await db
    .insert(question)
    .values({ id, prompt, body, promptHash: id, topicId: "design-01", trackId: "design", tag: "Lamps", type: "open", level: 3, status: "retired" })
    .onConflictDoNothing();
  const text = { contentType: "question", contentId: id, sourceHash: hashOf.question({ prompt, body }) } as const;
  await db
    .insert(explanation)
    .values([
      { ...text, id: makeExplanationId("question", id, "simple"), variant: "simple", body: { text: simple } },
      { ...text, id: makeExplanationId("question", id, "breakdown"), variant: "breakdown", body: breakdown },
    ])
    .onConflictDoNothing();
  await startMix(db, user.id, [id]);

  const sent: Promise<string>[] = [];
  page.on("response", (r) => {
    if (/html|x-component|json/.test(r.headers()["content-type"] ?? "")) sent.push(r.text().catch(() => ""));
  });
  const allSent = async () => (await Promise.all(sent)).join("\n");
  const secrets = [body.answer, body.rubric[0], simple, "reports darkness", "radio link", breakdown.flow[0].text, breakdown.explanation[0].text];

  await page.goto("/mix");
  await expect(page.getByRole("button", { name: "Show model answer" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const before = await allSent();
  expect(before).toContain(prompt); // the texts are the ones with the question
  for (const secret of secrets) expect(before).not.toContain(secret);

  await clickUntil(page, "Show model answer", () => expect(page.getByRole("tab", { name: "Architecture" })).toBeVisible({ timeout: 2000 }));
  const after = await allSent();
  for (const secret of secrets) expect(after).toContain(secret); // so they would have been found before
  await expect(page.getByRole("button", { name: "Walk me through it" })).toHaveCount(0);
  await seeAllParts(page);

  await page.getByRole("checkbox", { name: "A second lamp" }).click();
  await page.getByRole("button", { name: "Score my answer: 1 of 2" }).click();
  const finish = page.getByRole("button", { name: "Finish" });
  await expect(finish).toBeVisible();
  await expect(page.getByRole("tab", { name: "Explanation" })).toHaveAttribute("aria-selected", "true"); // where the reader was
  await expect(page.getByRole("button", { name: "Simplify" })).toHaveCount(1);
  await seeAllParts(page);
  await finish.click();

  await expect(page.getByRole("heading", { name: "0 of 1 right" })).toBeVisible();
  await page.getByText(prompt).click();
  await seeAllParts(page);
  await expect(page.getByRole("button", { name: "Simplify" })).toHaveCount(1);
  // A fold in an open fold: its arrow says that it is closed itself.
  const arrow = (title: string) => page.locator("summary", { hasText: title }).locator("svg");
  await expect(arrow(prompt)).toHaveCSS("rotate", "180deg");
  await expect(arrow("The answer in one paragraph")).toHaveCSS("rotate", "none");
});

/** Opens each part, and Simplify on and off again in the last one. */
async function seeAllParts(page: Page) {
  const { breakdown, body } = lighthouse;
  const panel = page.getByRole("tabpanel");
  const show = (name: string) => page.getByRole("tab", { name }).click();
  await show("Architecture");
  await expect(panel.getByRole("img", { name: /^Lamp control: Light sensor to Lamp control, reports darkness/ })).toBeVisible();
  await show("Deployment");
  await expect(panel.getByRole("img", { name: /^Tower and shore: Tower box to Shore office, radio link/ })).toBeVisible();
  await show("Flow");
  await expect(panel.getByRole("listitem")).toHaveCount(3);
  await expect(panel.getByText(breakdown.flow[2].text)).toBeVisible();
  await show("Explanation");
  const reason = panel.getByText(breakdown.explanation[0].text);
  const inSimpleWords = panel.getByText(lighthouse.simple);
  await expect(reason).toBeVisible();
  await panel.getByRole("button", { name: "Simplify" }).click();
  await expect(inSimpleWords).toBeVisible();
  await expect(reason).toHaveCount(0);
  await panel.getByRole("button", { name: "Simplify" }).click();
  await expect(reason).toBeVisible();
  await expect(inSimpleWords).toHaveCount(0);
  await expect(panel.getByText(body.answer)).toBeHidden(); // in its fold
}
