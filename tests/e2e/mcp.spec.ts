import { createHash } from "node:crypto";

import { mcpClients, mcpPath } from "@/config/mcp";
import { createAuth } from "@/services/auth";

import { authSecret, baseURL } from "./env";
import { expect, test } from "./fixtures";

const [clientId] = mcpClients;
const request = new URLSearchParams({
  response_type: "code",
  client_id: clientId,
  redirect_uri: "http://localhost:51234/callback",
  scope: "content offline_access",
  prompt: "consent",
  state: "some-state",
  resource: baseURL + mcpPath,
  code_challenge: createHash("sha256").update("verifier").digest("base64url"),
  code_challenge_method: "S256",
});

test("the consent page says who asks and refuses a changed request", async ({ db, signedInPage: page, context }) => {
  // The same database and secret as the running app, but without a call to claude.ai.
  const auth = createAuth(db, {
    baseURL,
    secret: authSecret,
    adminEmail: "nobody@example.com",
    sendLink: () => {},
    fetchClientMetadata: async () =>
      Response.json({
        client_id: clientId,
        client_name: "Claude Code",
        redirect_uris: ["http://localhost/callback"],
        application_type: "native",
        token_endpoint_auth_method: "none",
      }),
  });
  const cookie = (await context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  const response = await auth.handler(new Request(`${baseURL}/api/auth/oauth2/authorize?${request}`, { headers: { cookie } }));
  const consent = response.headers.get("location")!;

  const answer = await page.goto(consent);
  expect(answer?.headers()["content-security-policy"]).toBe("frame-ancestors 'none'");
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
