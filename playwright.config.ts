import { defineConfig, devices } from "@playwright/test";

// Playwright does not read .env by itself; the dev server and seed scripts do.
try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional when variables come from the shell.
}

/** Set E2E_BASE_URL to run against an already-running dev server; otherwise follow BETTER_AUTH_URL. */
const baseURL = process.env.E2E_BASE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const port = new URL(baseURL).port || "3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  // Generous timeouts: dev-server first compiles and remote databases are slow.
  timeout: 90_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /pwa\.spec\.ts/,
    },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
      testMatch: /pwa\.spec\.ts/,
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm dev -p ${port}`,
        url: `${baseURL}/login`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
});
