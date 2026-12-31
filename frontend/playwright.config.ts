import { defineConfig, devices } from "@playwright/test";

/** Override with PLAYWRIGHT_PORT to keep port 3000 free for a running development stack. */
const port = process.env.PLAYWRIGHT_PORT ?? "3000";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // PLAYWRIGHT_CHANNEL=chromium runs the full Chromium build headless when the headless shell is not installed.
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) } }],
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/auth`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The browser's API calls are mocked. The web server's own calls must not find a real API either.
    env: { NEXT_PUBLIC_API_BASE_URL: "http://localhost:8000", INTERNAL_API_BASE_URL: "http://127.0.0.1:9" },
  },
});
