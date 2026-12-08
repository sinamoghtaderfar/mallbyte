import { defineConfig, devices } from "@playwright/test";

/*
 * Opt-in full-stack i18n verification against a running, isolated stack (real Django API,
 * real database, file-based email). Never part of the regular e2e run. See
 * docs/i18n/verification/README.md for how to start the stack.
 *
 *   VERIFY_BASE_URL=http://localhost:3310 VERIFY_API_URL=http://localhost:8310 \
 *   VERIFY_MAIL_DIR=… VERIFY_OUTPUT_DIR=… playwright test -c e2e/verification/playwright.config.ts
 *
 * Lives under e2e/ so the application's tsconfig, `next build` and the Docker build context
 * never see it; e2e/tsconfig.json type-checks it with the isolated Playwright runner.
 * Relative paths here resolve from this directory.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.verify.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 3 * 60 * 60 * 1000,
  reporter: [["line"]],
  outputDir: process.env.VERIFY_OUTPUT_DIR ? `${process.env.VERIFY_OUTPUT_DIR}/test-results` : "../../test-results/verify",
  use: {
    baseURL: process.env.VERIFY_BASE_URL ?? "http://localhost:3310",
    trace: "off",
    ...devices["Desktop Chrome"],
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
});
