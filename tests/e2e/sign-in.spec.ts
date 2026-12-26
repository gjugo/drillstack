import { expect, test } from "./fixtures";

test("home needs a login", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: /Sign in/ })).toBeVisible();
});

test("the old address leads to the same page at the new one, others do not", async ({ request }) => {
  const visit = (host: string) => request.get("/sign-in?error=INVALID_TOKEN", { headers: { host }, maxRedirects: 0 });
  const old = await visit("drillstack-app.vercel.app");
  expect(old.status()).toBe(308);
  expect(old.headers().location).toBe("https://drillstack.eonideas.hr/sign-in?error=INVALID_TOKEN");
  for (const host of ["drillstack-app-git-main.vercel.app", "drillstack.eonideas.hr"]) expect((await visit(host)).status()).toBe(200);
});

test("asking for a link gives an answer that reveals nothing", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(async () => {
    await page.getByLabel("E-mail").fill("stranger@example.com");
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(page.getByRole("status")).toContainText("If this address has access", { timeout: 2000 });
  }).toPass();
});

test("another link can be asked for, for example after a typing mistake", async ({ page }) => {
  await page.route("**/api/auth/sign-in/magic-link", (route) => route.fulfill({ json: { status: true } }));
  await page.goto("/sign-in");
  await expect(async () => {
    await page.getByLabel("E-mail").fill("typo@example.com");
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(page.getByRole("status")).toBeVisible({ timeout: 2000 });
  }).toPass();
  await page.getByRole("button", { name: "Send another link" }).click();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeEnabled();
});

test("a used link is explained", async ({ page }) => {
  await page.goto("/sign-in?error=INVALID_TOKEN");
  await expect(page.getByText("already used")).toBeVisible();
});

for (const { status, message } of [
  { status: 400, message: "not a complete e-mail address" },
  { status: 500, message: "Its log says why" },
  { status: 429, message: "Try again in a few minutes" },
])
  test(`a failed request (${status}) says what to do`, async ({ page }) => {
    await page.route("**/api/auth/sign-in/magic-link", (route) => route.fulfill({ status, json: {} }));
    await page.goto("/sign-in");
    await expect(async () => {
      await page.getByLabel("E-mail").fill("stranger@example.com");
      await page.getByRole("button", { name: "Send sign-in link" }).click();
      await expect(page.getByText(message)).toBeVisible({ timeout: 2000 });
    }).toPass();
  });

test("a server that does not answer leaves the form usable", async ({ page }) => {
  await page.route("**/api/auth/sign-in/magic-link", (route) => route.abort());
  await page.goto("/sign-in");
  await expect(async () => {
    await page.getByLabel("E-mail").fill("stranger@example.com");
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(page.getByText("did not answer")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Send sign-in link" })).toBeEnabled();
});
