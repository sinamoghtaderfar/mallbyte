import { expect, test } from "@playwright/test";
import { fulfillJson } from "./helpers/mock-api";
import { customer, later, openShopAs } from "./helpers/small-shop";

test("retrying unavailable return eligibility only refreshes the order and claims", async ({ page }) => {
  const calls: string[] = [];
  await openShopAs(page, customer, {
    "/api/orders/orders/1/": later({ id: 1, items: [], status: "delivered", payment_status: "paid" }),
    "/api/returns/requests/": async route => {
      calls.push(route.request().method());
      if (calls.length === 1) return fulfillJson(route, { detail: "Offline" }, 503);
      await fulfillJson(route, {
        count: 0, results: [], previous: null, next: null,
        availability: { claimed: {}, delivered_sellers: [], has_seller_shipments: false },
      });
    },
  });
  await page.goto("/en/orders/1/return");
  await expect(page.getByRole("heading", { name: "Request a return" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "This order is not returnable yet" })).toBeVisible();
  expect(calls).toEqual(["GET", "GET"]);
});
