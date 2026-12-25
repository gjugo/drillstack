import { defineConfig, devices } from "@playwright/test";

import { authSecret, baseURL, databaseUrl, port } from "./tests/e2e/env";

/** Runs against the production build: `pnpm test:e2e` builds first. */
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "phone",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: `pnpm start --port ${port}`,
    url: `${baseURL}/styleguide`,
    env: {
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: authSecret,
      ADMIN_EMAIL: "e2e@example.com",
      GUESTS: "open",
      // No request to Cloudflare; tests/auth.test.ts covers the check.
      TURNSTILE_SITE_KEY: "",
      TURNSTILE_SECRET_KEY: "",
      PRIVACY_CONTACT: "Someone, privacy@example.com",
      DATABASE_URL: databaseUrl,
      // Never real ones: these win over .env.local, so no test can send an e-mail.
      RESEND_API_KEY: "",
      GOOGLE_CLIENT_ID: "test-client",
      GOOGLE_CLIENT_SECRET: "test-secret",
    },
    reuseExistingServer: false,
  },
});
