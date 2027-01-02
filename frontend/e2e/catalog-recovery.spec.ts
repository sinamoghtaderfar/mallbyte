import { expect, test } from "@playwright/test";
import { fulfillJson, installApiMocks } from "./helpers/mock-api";

test.use({ viewport: { width: 320, height: 800 } });

test("a long query keeps the filter removal action on screen", async ({ page }) => {
  const empty = { count: 0, results: [], previous: null, next: null };
  await installApiMocks(page, {
    "/api/products/products/": route => fulfillJson(route, empty),
    "/api/products/brands/": route => fulfillJson(route, []),
    "/api/products/categories/": route => fulfillJson(route, []),
  });
  await page.goto("/en/products?search=" + "a".repeat(90));
  await expect(page.getByRole("button", { name: /remove.*aaa/i })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
