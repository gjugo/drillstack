import { expect, test } from "./fixtures";

test("the health check asks the database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("the content policy is sent and blocks nothing that the pages need", async ({ signedInPage: page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (/content security policy|refused to/i.test(message.text())) problems.push(message.text());
  });
  for (const path of ["/home", "/review", "/mix", "/tutorials/java-01", "/coding/java-01", "/design/aws-01", "/progress", "/settings", "/admin"]) {
    const response = await page.goto(path);
    expect(response?.headers()).toMatchObject({
      "content-security-policy": expect.stringContaining("frame-ancestors 'none'"),
      "x-content-type-options": "nosniff",
    });
    await expect(page.locator("main h1")).toBeVisible();
  }
  expect(problems).toEqual([]);

  // A script of another site is refused, which also proves that the check above can fail.
  await page.evaluate(() => {
    const script = document.createElement("script");
    script.src = "https://example.com/x.js";
    document.body.append(script);
  });
  await expect.poll(() => problems.length).toBeGreaterThan(0);
});

test("the Google button leads to Google", async ({ page }) => {
  let target = "";
  await page.route("https://accounts.google.com/**", (route) => {
    target = route.request().url();
    return route.fulfill({ body: "Google" });
  });
  await page.goto("/sign-in");
  await expect(async () => {
    await page.getByRole("button", { name: "Continue with Google" }).click({ timeout: 1000 });
    await expect.poll(() => target, { timeout: 2000 }).toContain("client_id=test-client");
  }).toPass({ timeout: 15_000 });
});

test("a refused Google sign-in says what to do", async ({ page }) => {
  await page.goto("/sign-in?error=account_not_linked");
  await expect(page.getByText("Sign in with a link by e-mail once")).toBeVisible();
});
