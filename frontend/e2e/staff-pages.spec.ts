import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

for (const locale of ["en", "fa"]) {
  test(`bounded inventory pages, search and status in ${locale}`, async ({ page }) => {
    const rtl = locale === "fa";
    if (rtl) await page.setViewportSize({ width: 390, height: 844 });
    const calls: string[] = [];
    const empty = { count: 0, previous: null, next: null, results: [] };
    await installApiMocks(page, {
      "/api/auth/token/refresh/": route => fulfillJson(route, { access: "browser-test-access" }),
      "/api/auth/profile/": route => fulfillJson(route, { user: adminUser }),
      "/api/rbac/my-permissions/": route => fulfillJson(route, { permissions: ["view_inventory"] }),
      "/api/inventory/stock-movements/": route => fulfillJson(route, empty),
      "/api/inventory/stock-transfers/": route => fulfillJson(route, empty),
      "/api/inventory/warehouses/active/": route => fulfillJson(route, empty),
      "/api/inventory/stocks/": route => {
        const q = new URL(route.request().url()).searchParams;
        const number = Number(q.get("page"));
        const search = q.get("search");
        calls.push(`${number}:${search ?? ""}`);
        const rows = Array.from({length: 41}, (_, index) => ({
          id: index + 1, product_name: `Item-${index + 1}`, product_sku: `LAB-${index + 1}`,
          warehouse_name: "East", warehouse_code: "WH", quantity: 3, reserved_quantity: 1,
          available_quantity: 2, low_stock_threshold: 1, is_low_stock: false,
          last_updated: "2026-09-20T19:00:00Z",
        })).filter(row => !search || row.product_sku === search);
        const start = (number - 1) * 20;
        return fulfillJson(route, {
          count: rows.length, previous: start ? "/prev" : null, next: rows.length > start + 20 ? "/next" : null,
          results: rows.slice(start, start + 20), summary: { records: 41, total: 123, reserved: 41, available: 82, low: 0 },
        });
      },
    });
    await page.goto(`/${locale}/admin/inventory`);
    const nav = page.getByRole("navigation", { name: rtl ? "موجودی" : "Stock", exact: true });
    const next = nav.getByRole("button", { name: rtl ? "بعدی" : "Next" });
    await expect(page.getByText("Item-1", {exact: true})).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", rtl ? "rtl" : "ltr");
    await next.click();
    await expect(page.getByText("Item-21", {exact: true})).toBeVisible();
    await next.click();
    await expect(page.getByText("Item-41", {exact: true})).toBeVisible();
    await expect(next).toBeDisabled();
    await page.getByRole("searchbox", {name: rtl ? "جستجوی موجودی" : "Search stock", exact: true}).fill("LAB-17");
    await expect(page.getByText("Item-17", {exact: true})).toBeVisible();
    expect(calls.slice(-3)).toEqual(["2:", "3:", "1:LAB-17"]);
    expect(calls.filter(call => call === "2:")).toHaveLength(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("Persian mobile shipment status filters the server list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const calls: string[] = [];
  await installApiMocks(page, {
    "/api/auth/token/refresh/": route => fulfillJson(route, { access: "browser-test-access" }),
    "/api/auth/profile/": route => fulfillJson(route, { user: adminUser }),
    "/api/rbac/my-permissions/": route => fulfillJson(route, { permissions: ["manage_orders"] }),
    "/api/shipping/shipments/eligible-orders/": route => fulfillJson(route, {count: 0, results: [], previous: null, next: null}),
    "/api/shipping/shipments/": route => {
      const q = new URL(route.request().url()).searchParams;
      const status = q.get("status") || "pending";
      calls.push(`${q.get("page")}:${status}`);
      return fulfillJson(route, {
        count: 1, previous: null, next: null,
        results: [{
          id: 1, shipment_number: "SHIP-" + status, order_number: "ORDER-14",
          user_email: "buyer@example.com", status, carrier: "tipax", shipping_cost: "0",
          created_at: "2026-09-17T19:00:00Z",
        }],
      });
    },
  });
  await page.goto("/fa/admin/shipments");
  await expect(page.getByText("SHIP-pending")).toBeVisible();
  await page.getByRole("combobox", {name: "وضعیت مرسوله"}).selectOption("delivered");
  await expect(page.getByText("SHIP-delivered")).toBeVisible();
  await expect(page.getByText("SHIP-pending")).toHaveCount(0);
  expect(calls.filter(call => call === "1:delivered")).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
