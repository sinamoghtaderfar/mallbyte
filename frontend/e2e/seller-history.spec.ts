import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

for (const locale of ["en", "fa"]) {
  test(`seller merchandise coverage and scope at mobile width in ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const seller = { ...adminUser, is_staff: false, is_superuser: false, is_seller: true };
    const scope = { type: "seller", seller_id: seller.id };
    const accounting_notes = {
      seller_ownership_source: "historical_line_snapshots", financial_coverage: "limited", refund_evidence: "unavailable",
    };
    let otherScope = false;
    let incomplete = false;
    await installApiMocks(page, {
      "/api/auth/token/refresh/": (route) => fulfillJson(route, { access: "browser-test-access" }),
      "/api/auth/profile/": (route) => fulfillJson(route, { user: seller }),
      "/api/analytics/seller/dashboard/": (route) => fulfillJson(route, {
        scope, accounting_notes, catalog: { active_products: 1 },
        currencies: [{ currency: "IRR", gross_merchandise_value: "31.00", units_sold: 1,
          net_merchandise_value: "31.00", refunded_merchandise_value: "0.00" }],
      }),
      "/api/analytics/seller/timeseries/": (route) => fulfillJson(route, {
        scope, accounting_notes: incomplete ? { ...accounting_notes, refund_evidence: "incomplete" } : accounting_notes,
        series: [{ currency: "IRR", points: [{
          date: "2026-01-01", gross_merchandise_value: "31.00", refunded_merchandise_value: "0.00",
        }] }],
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
    const csv = page.getByRole("button", { name: /CSV/ });
    await expect(csv).toHaveCount(0);
    accounting_notes.financial_coverage = "allocated";
    accounting_notes.refund_evidence = "validated";
    await page.reload();
    await expect(csv).toBeVisible();
    const download = page.waitForEvent("download");
    await csv.click();
    expect((await download).suggestedFilename()).toContain("seller-merchandise");
    incomplete = true;
    await page.reload();
    await expect(page.getByText("Synthetic sale")).toBeVisible();
    await expect(csv).toHaveCount(0);
    await expect(page.getByText(locale === "en" ? /Refund evidence is incomplete/ : /مدارک بازپرداخت ناقص است/)).toBeVisible();
    // A missing refund breakdown still has a sale allocation and numeric
    // zero in the API. Only a validated zero permits a chart download.
    incomplete = false;
    accounting_notes.refund_evidence = "incomplete";
    await page.reload();
    await expect(page.getByText("Synthetic sale")).toBeVisible();
    await expect(page.getByText(locale === "en" ? /Refund evidence is incomplete/ : /مدارک بازپرداخت ناقص است/)).toBeVisible();
    await expect(csv).toHaveCount(0);
    accounting_notes.refund_evidence = "unavailable";
    await page.reload();
    await expect(page.getByText(locale === "en" ? /Refund evidence is unavailable/ : /مدارک بازپرداخت در دسترس نیست/)).toBeVisible();
    await expect(csv).toHaveCount(0);
    otherScope = true;
    await page.reload();
    await expect(page.getByText("Synthetic sale")).toHaveCount(0);
    await expect(page.getByRole("alert").first()).toBeVisible();
  });
}
