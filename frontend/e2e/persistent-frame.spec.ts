import { expect, test, type Page, type Route } from "@playwright/test";
import { fulfillJson, installApiMocks } from "./helpers/mock-api";
import { cart, customer, later, openShopAs, seller, type Answers } from "./helpers/small-shop";

/** Header, menus and footer belong to an area of the shop. They stay in place while its pages change. */
const FRAME_DATA = ["/api/content/navigation/", "/api/rbac/my-permissions/", "/api/orders/cart/", "/api/notifications/unread-count/"];
const NOW = "2026-11-18T10:24:00Z";
const product = {
  id: 1, name: "Valley postcard", slug: "valley-postcard", description: "A quiet valley.", short_description: "", price: "50.00", compare_price: null, final_price: "50.00", cost_per_item: null,
  seller_name: "Paper and Pine", seller_email: null, category: null, category_name: null, brand: null, brand_name: "Paper and Pine", brand_logo: null, sku: "PRINT-1",
  stock: 10, available_stock: 10, reserved_stock: 0, is_in_stock: true, low_stock_threshold: 2, weight: null, length: null, width: null, height: null, status: "approved", is_active: true, is_featured: false,
  main_image: null, images: [], variants: [], attributes: [], tags: [], average_rating: null, reviews_count: 0, views_count: 1, created_at: NOW, updated_at: NOW, barcode: null, labels: [], label_display: [],
};
const empty = { count: 0, next: null, previous: null, results: [] };
const shopAnswers: Answers = {
  "/api/products/categories/": later([]),
  "/api/products/brands/": later([]),
  "/api/products/products/": later({ ...empty, count: 1, results: [product] }),
  "/api/products/products/1/": later(product),
  "/api/orders/orders/seller/": later(empty),
};

/** The development server compiles a page for the first request. No test should wait for that after a click. */
const compile = async (page: Page, ...paths: string[]) => {
  for (const path of paths) await page.request.get(`/en${path}`);
};
const header = (page: Page) => page.getByRole("banner");
const cartLink = (page: Page) => header(page).getByRole("link", { name: /^Cart/ });
const inNavigation = (page: Page, navigation: string, name: string) => page.getByRole("navigation", { name: navigation }).getByRole("link", { name, exact: true });

const areas = [
  { area: "account", user: customer, from: "/orders", to: "/profile", loaded: (page: Page) => page.getByText("ORD-20"), link: (page: Page) => inNavigation(page, "Account navigation", "Overview"), next: customer.full_name },
  { area: "seller studio", user: seller, from: "/seller/dashboard", to: "/seller/orders", loaded: (page: Page) => page.getByRole("heading", { name: "Paper and Pine" }), link: (page: Page) => inNavigation(page, "Seller workspace", "Orders"), next: "Seller Orders" },
  { area: "storefront", user: null, from: "/products", to: "/products/1", loaded: (page: Page) => page.getByText(product.name), link: (page: Page) => page.locator("#main-content").getByRole("link", { name: product.name }).first(), next: product.name },
];

for (const { area, user, from, to, loaded, link, next } of areas) {
  test(`${area}: the next page keeps the frame and asks for none of its data again`, async ({ page }) => {
    await openShopAs(page, user, shopAnswers);
    await compile(page, to);
    await page.goto(`/en${from}`);
    await expect(loaded(page)).toBeVisible();
    await page.waitForLoadState("networkidle");
    const frame = await Promise.all([header(page), page.getByRole("contentinfo")].map((part) => part.elementHandle()));
    const asked: string[] = [];
    page.on("request", (request) => {
      const { pathname, search } = new URL(request.url());
      if (request.method() === "GET" && FRAME_DATA.includes(pathname)) asked.push(pathname + search);
    });

    await link(page).click();
    await expect(page.getByRole("heading", { level: 1, name: next })).toBeVisible();
    expect(asked).toEqual([]);
    expect(await Promise.all(frame.map((part) => part!.evaluate((node) => node.isConnected)))).toEqual([true, true]);
    // A keyboard user continues at the link of the menu, not at the top of the document.
    if (user) await expect(link(page)).toBeFocused();
  });
}

test("the header follows cart changes of this tab and of another one", async ({ page }) => {
  let current = cart;
  const answer = (count: number) => {
    current = { ...cart, items: cart.items.slice(0, count), total_items: count };
    return current;
  };
  await openShopAs(page, customer, {
    "/api/orders/cart/": (route) => fulfillJson(route, current),
    "/api/orders/cart/items/6/": (route) => fulfillJson(route, answer(5)),
  });
  await compile(page, "/cart");
  await page.goto("/en/orders");
  await expect(cartLink(page)).toContainText("6");
  await cartLink(page).click();
  await page.getByRole("listitem").filter({ hasText: "Valley postcard 6" }).getByRole("button", { name: "Remove" }).click();
  await expect(cartLink(page)).toContainText("5");
  await inNavigation(page, "Main navigation", "Orders").click();
  await expect(page.getByText("ORD-20")).toBeVisible();
  await expect(cartLink(page)).toContainText("5");

  answer(2);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(cartLink(page)).toContainText("2");
});

test("a menu of the frame closes when another page opens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openShopAs(page, customer);
  await compile(page, "/profile");
  await page.goto("/en/orders");
  await inNavigation(page, "Account navigation", "Overview").click();
  await expect(page.getByRole("heading", { level: 1, name: customer.full_name })).toBeVisible();

  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("ORD-20")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toHaveCount(0);

  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByRole("link", { name: "View all" })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: customer.full_name })).toBeVisible();
  await expect(page.getByRole("link", { name: "View all" })).toHaveCount(0);
});

test("the next page starts at its top, and going back returns to the old place", async ({ page }) => {
  await openShopAs(page, customer);
  await compile(page, "/profile");
  await page.goto("/en/orders");
  await expect(page.getByText("ORD-20")).toBeVisible();
  const place = () => page.evaluate(() => Math.round(window.scrollY));
  // The first distance leaves the top of the page's own content on the screen, the second one does not.
  for (const distance of [90, 500]) {
    await page.evaluate((y) => window.scrollTo(0, y), distance);
    // click() would scroll to the link first.
    await inNavigation(page, "Main navigation", "Profile").dispatchEvent("click");
    await expect(page.getByRole("heading", { level: 1, name: customer.full_name })).toBeVisible();
    await expect.poll(place).toBe(0);
    await page.goBack();
    await expect(page.getByText("ORD-20")).toBeVisible();
    await expect.poll(place).toBe(distance);
  }
});

test("a sign-out in another tab empties the frame", async ({ page, context }) => {
  await openShopAs(page, customer);
  await page.goto("/en/orders");
  await expect(page.getByText(customer.full_name)).toBeVisible();
  const other = await context.newPage();
  await installApiMocks(other, {});
  await other.goto("/en/faq");
  await other.evaluate(() => localStorage.setItem("mallbyte:logout", "confirmed:other-tab"));

  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByText(customer.full_name)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
});

test("signing in as somebody else leaves nothing of the first account in the frame", async ({ page }) => {
  const other = { ...customer, id: 9, email: "other@example.test", full_name: "Robin Other" };
  let user = customer;
  const mine = (first: unknown, second: unknown) => (route: Route) => fulfillJson(route, user === customer ? first : second);
  await openShopAs(page, customer, {
    "/api/auth/profile/": (route) => fulfillJson(route, { user }),
    "/api/rbac/my-permissions/": mine(
      { user_id: customer.id, email: customer.email, permissions: ["view_platform_analytics"], permissions_count: 1 },
      { user_id: other.id, email: other.email, permissions: [], permissions_count: 0 },
    ),
    "/api/notifications/unread-count/": mine({ unread_count: 41 }, { unread_count: 0 }),
    "/api/orders/cart/": mine(cart, { ...cart, items: [], total_items: 0 }),
    "/api/auth/logout/": (route) => fulfillJson(route, {}),
    "/api/auth/otp/request/": (route) => fulfillJson(route, { message: "OTP sent", expires_in: 300 }),
    "/api/auth/otp/verify/": (route) => {
      user = other;
      return fulfillJson(route, { user, access: "browser-test-other-access", is_new: false });
    },
  });
  await compile(page, "/auth", "/profile");
  await page.goto("/en/orders");
  await expect(page.getByText(customer.full_name)).toBeVisible();
  await expect(header(page).getByRole("link", { name: "Finance" })).toBeVisible();
  await expect(header(page).getByText("41")).toBeVisible();
  await expect(cartLink(page)).toContainText("6");

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email address").fill(other.email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Email verification code").fill("123456");
  await page.getByRole("button", { name: "Verify email" }).click();
  await inNavigation(page, "Main navigation", "Orders").click();
  await expect(page.getByText("ORD-20")).toBeVisible();
  await expect(page.getByText(other.full_name)).toBeVisible();
  await expect(page.getByText(customer.full_name)).toHaveCount(0);
  await expect(header(page).getByRole("link", { name: "Finance" })).toHaveCount(0);
  await expect(header(page).getByText("41")).toHaveCount(0);
  await expect(cartLink(page)).not.toContainText("6");
});
