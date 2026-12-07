import { defineConfig, devices } from "@playwright/test";

/*
 * Opt-in full-stack i18n verification against a running, isolated stack (real Django API,
 * real database, file-based email). Never part of the regular e2e run. See
 * docs/i18n/verification/README.md for how to start the stack.
 *
 *   VERIFY_BASE_URL=http://localhost:3310 VERIFY_API_URL=http://localhost:8310 \
 *   VERIFY_MAIL_DIR=… VERIFY_OUTPUT_DIR=… npx playwright test -c playwright.verify.config.ts
 */
export default defineConfig({
  testDir: "./e2e/verification",
  testMatch: "**/*.verify.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 3 * 60 * 60 * 1000,
  reporter: [["line"]],
  outputDir: process.env.VERIFY_OUTPUT_DIR ? `${process.env.VERIFY_OUTPUT_DIR}/test-results` : "test-results/verify",
  use: {
    baseURL: process.env.VERIFY_BASE_URL ?? "http://localhost:3310",
    trace: "off",
    ...devices["Desktop Chrome"],
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
});
