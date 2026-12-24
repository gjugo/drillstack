import { createAuth } from "@/services/auth";

import { authorizeQuery, challengeOf, clientMetadata } from "../oauth";
import { authSecret, baseURL } from "./env";
import { expect, test } from "./fixtures";

const request = authorizeQuery(baseURL, { code_challenge: challengeOf("verifier") });

test("the consent page says who asks and refuses a changed request", async ({ db, signedInPage: page, context }) => {
  // The same database and secret as the running app, but without a call to claude.ai.
  const auth = createAuth(db, {
    baseURL,
    secret: authSecret,
    adminEmail: "nobody@example.com",
    sendLink: () => {},
    fetchClientMetadata: async (url) => clientMetadata(String(url)),
  });
  const cookie = (await context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  const response = await auth.handler(new Request(`${baseURL}/api/auth/oauth2/authorize?${request}`, { headers: { cookie } }));
  const consent = response.headers.get("location")!;

  const answer = await page.goto(consent);
  expect(answer?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await expect(page.getByRole("heading", { name: "Allow Claude Code to use Drillstack?" })).toBeVisible();
  await expect(page.getByText("localhost:51234")).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow", exact: true })).toBeVisible();

  await page.goto(consent.replace("51234", "6666"));
  await expect(page.getByText("This request has expired or was changed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow", exact: true })).toHaveCount(0);
});

test("after signing in, the link continues the request of the program", async ({ page }) => {
  let callbackURL = "";
  await page.route("**/api/auth/sign-in/magic-link", async (route) => {
    ({ callbackURL } = route.request().postDataJSON());
    await route.fulfill({ json: { status: true } });
  });
  await page.goto(`/sign-in?${request}&exp=1&ba_iat=1&ba_param=client_id&sig=abc`);
  await expect(async () => {
    await page.getByLabel("E-mail").fill("someone@example.com");
    await page.getByRole("button", { name: "Send sign-in link" }).click({ timeout: 1000 });
    await expect(page.getByText("a sign-in link is on its way")).toBeVisible({ timeout: 1000 });
  }).toPass();
  expect(callbackURL).toBe(`/api/auth/oauth2/authorize?${request}`);
});
