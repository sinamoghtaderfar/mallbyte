import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

test("staff can reach older orders and filter the full list", async ({ page }) => {
  const calls: string[] = [];
  await installApiMocks(page, {
    "/api/auth/token/refresh/": route => fulfillJson(route, { access: "browser-test-access" }),
    "/api/auth/profile/": route => fulfillJson(route, { user: adminUser }),
    "/api/orders/orders/": route => {
      const query = new URL(route.request().url()).searchParams;
      const number = query.get("page");
      const status = query.get("status");
      calls.push(`${number}:${status ?? "all"}`);
      const orders = Array.from({ length: 21 }, (_, i) => ({
        id: i + 1, order_number: `MB-${i + 1}`, status: i < 20 ? "paid" : "processing",
        payment_status: "paid", total_amount: "100", created_at: "2026-01-01T00:00:00Z",
      })).filter(row => !status || row.status === status);
      const start = number === "2" ? 20 : 0;
      return fulfillJson(route, {
        count: orders.length, next: start + 20 < orders.length ? "/next" : null,
        previous: start ? "/previous" : null, results: orders.slice(start, start + 20),
      });
    },
  });
  await page.goto("/en/admin/orders");
  const nav = page.getByRole("navigation", { name: "Orders", exact: true });
  await expect(nav).toContainText("Showing 1–20 of 21");
  await nav.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("MB-21", { exact: true })).toBeVisible();
  await expect(nav).toContainText("Showing 21–21 of 21");
  await page.getByRole("combobox", { name: /order status/i }).selectOption("processing");
  await expect(nav).toContainText("Showing 1–1 of 1");
  await expect(nav.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(calls).toContain("2:all");
  expect(calls.at(-1)).toBe("1:processing");
});
