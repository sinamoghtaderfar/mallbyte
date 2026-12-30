import { expect, test } from "@playwright/test";
import { adminUser } from "./helpers/mock-api";
import { customer, later, openShopAs, seller } from "./helpers/small-shop";

test.use({ viewport: { width: 320, height: 800 } });

test("German profile preferences keep their switches on screen", async ({ page }) => {
  await openShopAs(page, customer, {
    "/api/notifications/preferences/": later({
      in_app_enabled: true, email_enabled: true, push_enabled: false, sms_enabled: false,
      muted_notification_types: [], muted_channels: [],
    }),
  });
  await page.goto("/de/profile");
  const controls = page.getByRole("switch");
  await expect(controls.first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  for (const control of await controls.all()) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 1 });
  }
});

test("the order actions heading stays inside its scrolling table", async ({ page }) => {
  await openShopAs(page, adminUser);
  await page.goto("/en/admin/orders");
  await expect(page.getByText("ORD-1", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const table = page.getByRole("table").first();
  await expect(table).toBeVisible();
  expect(await table.evaluate(el => el.parentElement!.scrollWidth > el.parentElement!.clientWidth)).toBe(true);
});

test("seller order paging and the active workspace link fit a phone", async ({ page }) => {
  await openShopAs(page, seller);
  await page.goto("/en/seller/orders");
  await expect(page.getByRole("button", { name: "Next seller orders" })).toBeInViewport({ ratio: 1 });
  await expect(page.locator("aside nav [aria-current=page]")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("the current account destination is visible on direct RTL navigation", async ({ page }) => {
  await openShopAs(page, customer);
  await page.goto("/fa/recently-viewed");
  await expect(page.locator("aside nav [aria-current=page]")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
