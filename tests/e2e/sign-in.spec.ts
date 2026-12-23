import { expect, test } from "@playwright/test";

test("home needs a login", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: /Sign in/ })).toBeVisible();
});

test("asking for a link gives an answer that reveals nothing", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(async () => {
    await page.getByLabel("E-mail").fill("stranger@example.com");
    await page.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(page.getByRole("status")).toContainText("If this address has access", { timeout: 2000 });
  }).toPass();
});

test("a used link is explained", async ({ page }) => {
  await page.goto("/sign-in?error=INVALID_TOKEN");
  await expect(page.getByText("already used")).toBeVisible();
});

for (const { status, message } of [
  { status: 500, message: "Its log says why" },
  { status: 429, message: "Wait a minute" },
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
