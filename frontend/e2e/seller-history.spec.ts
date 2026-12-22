import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

for (const locale of ["en", "fa"]) {
  test(`seller merchandise coverage and scope at mobile width in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const seller = { ...adminUser, is_staff: false, is_superuser: false, is_seller: true };
    const scope = { type: "seller", seller_id: seller.id };
    const accounting_notes = {
      seller_ownership_source: "historical_line_snapshots", financial_coverage: "limited",
    };
    let otherScope = false;
    await installApiMocks(page, {
      "/api/auth/token/refresh/": (route) => fulfillJson(route, { access: "browser-test-access" }),
      "/api/auth/profile/": (route) => fulfillJson(route, { user: seller }),
      "/api/analytics/seller/dashboard/": (route) => fulfillJson(route, {
        scope, accounting_notes, catalog: { active_products: 1 },
        currencies: [{ currency: "IRR", gross_merchandise_value: "31.00", units_sold: 1 }],
      }),
      "/api/analytics/seller/timeseries/": (route) => fulfillJson(route, {
        scope, accounting_notes, series: [],
      }),
      "/api/analytics/seller/products/": (route) => fulfillJson(route, {
        scope: otherScope ? { ...scope, seller_id: seller.id + 1 } : scope, accounting_notes,
        products_by_currency: [{ currency: "IRR", products: [{
          product_id: 1, name: "Synthetic sale", sku: "SCREEN", units_sold: 1,
          gross_merchandise_value: "31.00",
        }] }],
      }),
    });
    await page.goto(`/${locale}/seller/analytics`);
    await expect(page.getByText("Synthetic sale")).toBeVisible();
    await expect(page.getByText(locale === "en" ? /Some lines lack/ : /سهم تخفیف و بازپرداخت/)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", locale === "fa" ? "rtl" : "ltr");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    otherScope = true;
    await page.reload();
    await expect(page.getByText("Synthetic sale")).toHaveCount(0);
    await expect(page.getByRole("alert").first()).toBeVisible();
  });
}
