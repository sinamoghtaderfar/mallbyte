import { expect, test } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

for (const width of [390, 768, 1360]) {
  test(`delegated account closure at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const operator = { ...adminUser, is_staff: false, is_superuser: false, capabilities: ["delete_user"] };
    const customer = { ...operator, id: 7, email: "buyer@example.test", full_name: "Test Buyer",
      roles: [], date_joined: "2026-01-01", is_active: true, can_delete: true, is_deleted: false, deleted_at: null };
    let deleted = false;
    await installApiMocks(page, {
      "/api/auth/token/refresh/": route => fulfillJson(route, { access: "browser-test-access" }),
      "/api/auth/profile/": route => fulfillJson(route, { user: operator }),
      "/api/rbac/console/users/": route => {
        const filter = new URL(route.request().url()).searchParams.get("status");
        const row = deleted ? { ...customer, can_delete: false, is_active: false, is_deleted: true, deleted_at: "2026-01-02T10:00:00Z" } : customer;
        return fulfillJson(route, { count: 1, results: filter === "deleted" && !deleted ? [] : [row] });
      },
      "/api/auth/admin/users/7/delete/": route => {
        expect(route.request().method()).toBe("DELETE");
        expect(route.request().postDataJSON()).toEqual({ reason: "Verified synthetic closure", confirm_email: customer.email });
        expect(deleted).toBe(false);
        deleted = true;
        return fulfillJson(route, { message: "Account deleted" });
      },
    });
    await page.goto("/admin/users");
    await expect(page.getByRole("button", { name: /assign role/i })).toHaveCount(0);
    await page.getByRole("button", { name: "Delete user " + customer.email }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Delete Account" })).toBeDisabled();
    await dialog.getByLabel(/Deletion reason/).fill("Verified synthetic closure");
    await dialog.getByLabel(/Confirm the user/).fill(customer.email);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await dialog.getByRole("button", { name: "Delete Account" }).click();
    await page.getByLabel("Account status").selectOption("deleted");
    await expect(page.getByRole("row").filter({ hasText: customer.email }).getByText("Deleted", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete user " + customer.email })).toHaveCount(0);
  });
}
