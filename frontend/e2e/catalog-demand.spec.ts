import { expect, test } from "@playwright/test";
import { fulfillJson, installApiMocks } from "./helpers/mock-api";

test("mobile catalog requests reference data only when the panel is needed", async ({ page }) => {
  const calls: string[] = [];
  await page.setViewportSize({ width: 390, height: 844 });
  await installApiMocks(page, {
    "/api/products/products/": route => fulfillJson(route, { count: 0, results: [], previous: null, next: null }),
    "/api/products/categories/": async route => {
      calls.push("category");
      await fulfillJson(route, [{ id: 1, name: "Books", is_active: true, parent: null }]);
    },
    "/api/products/brands/": async route => {
      calls.push("brand");
      await fulfillJson(route, [{ id: 2, name: "Paper", is_active: true }]);
    },
  });
  await page.goto("/en/products?category=1");
  await expect(page.getByText("No products match your filters")).toBeVisible();
  expect(calls).toEqual([]);
  const toggle = page.locator('[aria-controls="catalog-filter-panel"]');
  await toggle.click();
  const category = page.locator('select[name="category"]');
  await expect(category.locator("option:checked")).toHaveText("Books");
  await toggle.click();
  await toggle.click();
  await expect(category).toHaveValue("1");
  expect(calls.slice().sort()).toEqual(["brand", "category"]);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("region", { name: "Product results" })).toBeFocused();
  await page.reload();
  await expect(page.getByText("No products match your filters")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(category.locator("option:checked")).toHaveText("Books");
  expect(calls.slice().sort()).toEqual(["brand", "brand", "category", "category"]);
});

test("featured products load immediately and lower rows load once on approach", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  const calls: URLSearchParams[] = [];
  await installApiMocks(page, {
    "/api/content/homepage/": route => fulfillJson(route, {
      banners: [], announcements: [], featured_pages: [], featured_faqs: [],
    }),
    "/api/products/categories/": route => fulfillJson(route, []),
    "/api/products/products/": async route => {
      calls.push(new URL(route.request().url()).searchParams);
      await fulfillJson(route, {
        count: 1, next: null, previous: null,
        results: [{
          id: 7, name: "Notebook", slug: "notebook", main_image: null, price: "30",
          final_price: "30", compare_price: null, stock: 2, available_stock: 2,
          is_featured: true, labels: [], label_display: [],
        }],
      });
    },
  });
  await page.goto("/en");
  await expect(page.locator("main h1")).toBeVisible();
  await expect.poll(() => calls.some(params => params.has("is_featured"))).toBe(true);
  expect(calls.map(params => params.toString())).toHaveLength(1);
  expect(calls[0].get("page_size")).toBe("4");
  const pending = page.locator('[aria-labelledby="arrivals-heading"], [aria-labelledby="deals-heading"]');
  await expect(pending.getByRole("status")).toHaveCount(2);
  // Shelves may stay below the fold for the entire visit. Keep their space without continuous repaint.
  expect(await pending.evaluateAll(sections => sections.map(section => ({
    reserved: section.getBoundingClientRect().height > 0,
    repeating: section.getAnimations({ subtree: true }).some(animation => animation.effect?.getTiming().iterations === Infinity),
  })))).toEqual([{ reserved: true, repeating: false }, { reserved: true, repeating: false }]);
  await page.locator("#arrivals-heading").scrollIntoViewIfNeeded();
  await expect.poll(() => calls.some(params => params.has("ordering"))).toBe(true);
  await page.locator("#deals-heading").scrollIntoViewIfNeeded();
  await expect.poll(() => calls.some(params => params.has("has_discount"))).toBe(true);
  await expect(page.locator('[aria-labelledby="deals-heading"] article')).toContainText("Notebook");
  await page.locator("#arrivals-heading").scrollIntoViewIfNeeded();
  expect(calls.map(params => params.toString())).toHaveLength(3);
});
