import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

test("former seller reaches closure history from the ordinary customer profile", async ({
  page,
}) => {
  const customer = {
    ...adminUser,
    is_staff: false,
    is_superuser: false,
    is_seller: false,
    capabilities: [],
  };
  await installApiMocks(page, {
    "/api/auth/token/refresh/": (route) =>
      fulfillJson(route, { access: "browser-test-access" }),
    "/api/auth/profile/": (route) => fulfillJson(route, { user: customer }),
    "/api/auth/seller/status/": (route) =>
      fulfillJson(route, { status: "offboarded", store_slug: "print" }),
    "/api/auth/seller/exits/": (route) =>
      fulfillJson(route, { count: 0, results: [] }),
  });
  await page.goto("/profile");
  await page.getByRole("link", { name: "View closure history" }).click();
  await expect(
    page.getByRole("heading", { name: "Seller account status" }),
  ).toBeVisible();
  await expect(page.getByText("No matching cases.")).toBeVisible();
  await expect(page.getByText("Request store closure")).toHaveCount(0);
});

for (const width of [390, 768, 1360]) {
  test(`offboarding finance review at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const actor = {
      ...adminUser,
      is_staff: false,
      is_superuser: false,
      capabilities: ["clear_seller_finances"],
    };
    const row = {
      id: 12,
      seller_id: 9,
      store_name: "Print studio",
      stage: "restricted",
      type: "administrative",
      created_at: "2026-01-12",
      updated_at: "2026-01-13",
      open_fulfillments: 0,
    };
    const detail = {
      ...row,
      operational: {},
      financial: { "Unsettled currencies": 1 },
      actions: ["finance"],
      events: [],
      unsupported: [],
    };
    await installApiMocks(page, {
      "/api/auth/token/refresh/": (route) =>
        fulfillJson(route, { access: "browser-test-access" }),
      "/api/auth/profile/": (route) => fulfillJson(route, { user: actor }),
      "/api/auth/admin/seller-exits/": (route) =>
        fulfillJson(route, { count: 1, results: [row] }),
      "/api/auth/admin/seller-exits/12/": (route) =>
        route.request().method() === "GET"
          ? fulfillJson(route, detail)
          : fulfillJson(
              route,
              { detail: "Open financial obligations remain." },
              409,
            ),
    });
    await page.goto("/admin/sellers/offboarding");
    await page.getByRole("button", { name: /Print studio/ }).click();
    await expect(
      page.getByText("Unsettled currencies · 1 blocking"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Finalize offboarding" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Clear finances" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("button", { name: "Confirm decision" }),
    ).toBeDisabled();
    await dialog
      .getByLabel("Decision reason")
      .fill("Independent review completed");
    await dialog.getByRole("button", { name: "Confirm decision" }).click();
    await expect(page.locator("main [role=alert]")).toContainText(
      "Open financial obligations remain.",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
