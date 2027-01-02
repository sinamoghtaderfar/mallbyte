import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

test("a lost checkout response can be confirmed after cart reconciliation", async ({ page }) => {
  const user = { ...adminUser, is_staff: false, is_superuser: false };
  const keys: string[] = [];
  const empty = { count: 0, results: [], next: null, previous: null };
  await installApiMocks(page, {
    "/api/auth/token/refresh/": async route => fulfillJson(route, { access: "browser-session" }),
    "/api/auth/profile/": async route => fulfillJson(route, { user }),
    "/api/content/navigation/": async route => fulfillJson(route, empty),
    "/api/content/banners/storefront/": async route => fulfillJson(route, []),
    "/api/auth/addresses/": async route => fulfillJson(route, { ...empty, count: 1, results: [{
      id: 1, title: "Home", province: "Tehran", city: "Tehran", street: "Print Court",
      building_number: "12", postal_code: "1234567890", receiver_name: "Taylor Print",
      receiver_phone: "09123456789", is_default: true,
    }] }),
    "/api/orders/cart/": async route => fulfillJson(route, {
      id: 1, user: user.id, total_items: keys.length ? 0 : 1, subtotal: keys.length ? "0" : "100",
      items: keys.length ? [] : [{ id: 1, product: 10, product_name: "Print", product_sku: "PRINT-01",
        available_stock: 20, quantity: 1, unit_price: "100", total_price: "100" }],
    }),
    "/api/orders/orders/checkout/": async route => {
      keys.push(route.request().postDataJSON().idempotency_key);
      if (keys.length === 1) return route.abort("connectionreset");
      await fulfillJson(route, { id: 55, status: "pending_payment" }, 201);
    },
  });
  await page.goto("/checkout");
  await expect(page.getByRole("option", { name: /Home/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("button", { name: "Confirm previous order" })).toBeVisible();
  expect(keys).toHaveLength(1);
  expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/);
  await expect(page).toHaveURL(/checkout$/);
  await page.getByRole("button", { name: "Confirm previous order" }).click();
  await expect(page).toHaveURL(/\/orders\/55$/);
  expect(keys).toEqual([keys[0], keys[0]]);
});
