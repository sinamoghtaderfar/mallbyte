import { expect, test, type Page, type Route } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

const seller = { ...adminUser, is_staff: false, is_superuser: false, is_seller: true };
const report = {
  scope: { type: "seller", seller_id: seller.id },
  accounting_notes: {
    partial_refunds_supported: true, seller_ownership_source: "historical_line_snapshots",
    financial_coverage: "allocated", refund_evidence: "validated",
  },
};
const texts = {
  en: {
    dir: "ltr", title: "Your sales analytics", amount: /731/, chart: /^Trend chart:/, table: "View data table (1 day)",
    note: "The chart could not be loaded. The rest of the page is available. Reload the page to try again.",
  },
  fa: {
    dir: "rtl", title: "تحلیل فروش شما", amount: /۷۳۱/, chart: /^نمودار روند:/, table: "نمایش جدول داده (۱ روز)",
    note: "نمودار بارگذاری نشد. بخش‌های دیگر صفحه در دسترس‌اند. برای تلاش دوباره، صفحه را از نو بارگذاری کنید.",
  },
} as const;
type Locale = keyof typeof texts;

/** Opens the seller report. `code` answers every script that the page requests once its figures are there: the plot. */
async function openReport(page: Page, locale: Locale, code: (route: Route) => Promise<void>) {
  let mounted = () => {}, release = () => {};
  const requested = new Promise<void>((resolve) => { mounted = resolve; });
  const figures = new Promise<void>((resolve) => { release = resolve; });
  let deferred = false;
  await page.route(/\/_next\/static\/.+\.js/, (route) => deferred ? code(route) : route.continue());
  await installApiMocks(page, {
    "/api/auth/token/refresh/": (route) => fulfillJson(route, { access: "browser-test-access" }),
    "/api/auth/profile/": (route) => fulfillJson(route, { user: seller }),
    "/api/analytics/seller/dashboard/": async (route) => {
      mounted();
      await figures;
      await fulfillJson(route, {
        ...report, catalog: { active_products: 1 },
        currencies: [{ currency: "IRR", gross_merchandise_value: "731.00", units_sold: 1, net_merchandise_value: "731.00", refunded_merchandise_value: "0.00" }],
      });
    },
    "/api/analytics/seller/timeseries/": (route) => fulfillJson(route, {
      ...report, series: [{ currency: "IRR", points: [{ date: "2026-01-01", gross_merchandise_value: "731.00", refunded_merchandise_value: "0.00" }] }],
    }),
    "/api/analytics/seller/products/": (route) => fulfillJson(route, {
      ...report, products_by_currency: [{ currency: "IRR", products: [{ product_id: 1, name: "Synthetic sale", sku: "SCREEN", units_sold: 1, gross_merchandise_value: "731.00" }] }],
    }),
  });
  await page.goto(`/${locale}/seller/analytics`);
  await requested;
  deferred = true;
  release();
}

/** Amounts, best sellers, the table behind the chart and the navigation. */
async function expectReportWithoutPlot(page: Page, locale: Locale) {
  const text = texts[locale];
  await expect(page.locator("html")).toHaveAttribute("dir", text.dir);
  await expect(page.getByRole("heading", { level: 1, name: text.title })).toBeVisible();
  await expect(page.getByText("Synthetic sale")).toBeVisible();
  await expect(page.locator("main section").getByText(text.amount).first()).toBeVisible();
  await expect(page.locator("nav a").first()).toBeVisible();
  await page.getByText(text.table).click();
  await expect(page.getByRole("table").getByText(text.amount)).toBeVisible();
  await expect(page.locator(".recharts-surface")).toHaveCount(0);
}

for (const locale of ["en", "fa"] as const) {
  const text = texts[locale];

  test(`draws the chart of the seller report in ${locale}`, async ({ page }) => {
    let scripts = 0;
    await openReport(page, locale, async (route) => { scripts += 1; await route.continue(); });
    await expect(page.getByRole("img", { name: text.chart }).locator(".recharts-surface").first()).toBeVisible();
    await expect(page.getByText(text.note)).toHaveCount(0);
    // The other tests hold or refuse these scripts.
    expect(scripts).toBeGreaterThan(0);
  });

  test(`shows the seller report while the chart is still loading in ${locale}`, async ({ page }) => {
    let arrive = () => {};
    const slow = new Promise<void>((resolve) => { arrive = resolve; });
    await openReport(page, locale, async (route) => { await slow; await route.continue(); });
    await expectReportWithoutPlot(page, locale);
    const place = page.getByRole("img", { name: text.chart });
    const reserved = await place.boundingBox();
    arrive();
    await expect(place.locator(".recharts-surface").first()).toBeVisible();
    expect((await place.boundingBox())?.height).toBe(reserved?.height);
    await expect(page.getByText(text.note)).toHaveCount(0);
  });

  test(`keeps the seller report when the chart cannot be loaded in ${locale}`, async ({ page }) => {
    // No network, or an old tab that asks for a file of the previous release.
    let refused = true;
    await openReport(page, locale, (route) => !refused ? route.continue()
      : locale === "en" ? route.abort("failed") : route.fulfill({ status: 404, body: "Not found" }));
    await expect(page.getByRole("status").filter({ hasText: text.note })).toBeVisible();
    await expectReportWithoutPlot(page, locale);
    await expect(page.getByRole("img", { name: text.chart })).toHaveCount(0);
    refused = false;
    await page.reload();
    await expect(page.getByRole("img", { name: text.chart }).locator(".recharts-surface").first()).toBeVisible();
    await expect(page.getByText(text.note)).toHaveCount(0);
  });
}
