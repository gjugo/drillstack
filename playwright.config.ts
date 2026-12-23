import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const baseURL = `http://localhost:${port}`;

/** Runs against the production build: `pnpm test:e2e` builds first. */
export default defineConfig({
  testDir: "tests/e2e",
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
    env: { BETTER_AUTH_URL: baseURL, ADMIN_EMAIL: "e2e@example.com" },
    reuseExistingServer: false,
  },
});
