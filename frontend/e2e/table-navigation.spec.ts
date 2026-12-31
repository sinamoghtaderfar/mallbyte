import { expect, test } from "@playwright/test";
import { adminUser } from "./helpers/mock-api";
import { openShopAs } from "./helpers/small-shop";

test("the order table supports keyboard scrolling only while it overflows", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await openShopAs(page, adminUser);
  await page.goto("/en/admin/orders");
  await expect(page.getByText("ORD-1", { exact: true })).toBeVisible();

  const viewport = page.getByRole("group", { name: "Orders", exact: true });
  await expect(viewport).toHaveAttribute("tabindex", "0");
  await expect(viewport).toHaveAccessibleDescription(/scroll horizontally/i);
  await viewport.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => viewport.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  await expect(page.getByRole("table").first()).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(viewport).toHaveCount(0);
  await expect(page.getByText("ORD-1", { exact: true })).toBeVisible();
});
