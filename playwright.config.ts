import { defineConfig, devices } from "@playwright/test";
import { AUTH_STATE, BASE_URL, PORT, SERVER_ENV } from "./tests/e2e/support/env";

/**
 * End-to-end suite: the production build of the app against a local Supabase.
 * Prerequisites: Docker, `supabase start`, and `.env.playwright` (see README.md).
 */

const CI = !!process.env.CI;

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/support/global-setup.ts",
  // One test user and one database: the tests run one after another.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: AUTH_STATE },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    env: SERVER_ENV,
    // Never reuse: a server started some other way could point at production.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
