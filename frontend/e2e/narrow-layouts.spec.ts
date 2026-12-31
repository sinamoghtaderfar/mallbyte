import { expect, test, type Locator } from "@playwright/test";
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

/** Words of a button's label that are cut into two lines or reach out of the button. */
const damagedWords = (button: Locator) => button.evaluate((el) => {
  const box = el.getBoundingClientRect();
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const damaged: string[] = [];
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    for (const { 0: word, index } of node.textContent!.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const [first, ...more] = range.getClientRects();
      if (more.length || first.left < box.left || first.right > box.right) damaged.push(word);
    }
  }
  return damaged;
});

test("a button beside a full-width field keeps its word whole", async ({ page }) => {
  await openShopAs(page, adminUser, {
    "/api/products/categories/manage/": later({ count: 0, next: null, previous: null, results: [] }),
  });
  await page.goto("/de/admin/categories");
  await expect(page.getByRole("button", { name: "Kategorie hinzufügen" })).toBeVisible();
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await damagedWords(page.locator("#main-content").getByRole("button", { name: "Suchen", exact: true }))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("long German paging labels stay whole inside their card", async ({ page }) => {
  await openShopAs(page, adminUser);
  await page.goto("/de/admin/returns");
  const next = page.getByRole("button", { name: "Nächste Rücksendungen" });
  await expect(next).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const button of [page.getByRole("button", { name: "Vorherige Rücksendungen" }), next]) {
      expect(await damagedWords(button)).toEqual([]);
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }
});
