import { expect, test, type Page } from "@playwright/test";
import de from "../messages/de/storefront.json";
import en from "../messages/en/storefront.json";
import fa from "../messages/fa/storefront.json";
import tr from "../messages/tr/storefront.json";
import { adminUser, fulfillJson, installApiMocks } from "./helpers/mock-api";

type Captured = { url: string; language: string | undefined }[];

async function mockStorefront(page: Page, requests: Captured = []) {
  const capture = (route: Parameters<Parameters<typeof installApiMocks>[1][string]>[0]) => {
    requests.push({ url: route.request().url(), language: route.request().headers()["accept-language"] });
  };
  await installApiMocks(page, {
    "/api/content/navigation/": async (route) => { capture(route); await fulfillJson(route, []); },
    "/api/content/homepage/": async (route) => {
      capture(route);
      await fulfillJson(route, { banners: [], announcements: [], featured_pages: [], featured_faqs: [] });
    },
    "/api/content/announcements/": async (route) => { capture(route); await fulfillJson(route, []); },
    "/api/content/banners/storefront/": async (route) => { capture(route); await fulfillJson(route, []); },
    "/api/products/categories/": async (route) => { capture(route); await fulfillJson(route, []); },
    "/api/products/brands/": async (route) => { capture(route); await fulfillJson(route, []); },
    "/api/products/products/": async (route) => {
      capture(route);
      await fulfillJson(route, {
        count: 1, next: null, previous: null,
        results: [{
          id: 7, name: "کتاب دست‌ساز", slug: "handmade-book", main_image: null, price: "120000", compare_price: null,
          final_price: "120000", brand_name: null, category_name: null, stock: 3, available_stock: 3, reserved_stock: 0,
          is_featured: false, views_count: 0, created_at: "2026-01-01T00:00:00Z", barcode: null, labels: [], label_display: [],
          original_language: "fa", content_language: "fa",
        }],
      });
    },
  });
}

test("a missing banner keeps featured products reachable on a narrow RTL home", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await mockStorefront(page);
  await page.goto("/fa");
  const hero = page.locator('[data-placement="home_hero"]');
  const product = hero.getByRole("link", { name: /کتاب دست‌ساز/ });
  await expect(product).toBeVisible();
  await expect(product).toHaveAttribute("href", "/fa/products/7");
  await expect(hero.locator('a[href$="#categories"]')).toHaveCount(0);
  await product.focus();
  await expect(product).toBeFocused();
});

test.describe("locale routing", () => {
  test("an unprefixed URL follows the browser language and keeps the query string", async ({ browser }) => {
    const context = await browser.newContext({ locale: "de-DE", extraHTTPHeaders: { "Accept-Language": "de-DE,de;q=0.9,en;q=0.5" } });
    const page = await context.newPage();
    await mockStorefront(page);
    await page.goto("/products?category=3&page=2");
    await expect(page).toHaveURL(/\/de\/products\?category=3&page=2$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await context.close();
  });

  test("an explicit language choice beats the browser language", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-US" });
    await context.addCookies([{ name: "NEXT_LOCALE", value: "tr", url: test.info().project.use.baseURL! }]);
    const page = await context.newPage();
    await mockStorefront(page);
    await page.goto("/faq");
    await expect(page).toHaveURL(/\/tr\/faq$/);
    await context.close();
  });

  test("an invalid language cookie is ignored", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-US" });
    await context.addCookies([{ name: "NEXT_LOCALE", value: "xx", url: test.info().project.use.baseURL! }]);
    const page = await context.newPage();
    await mockStorefront(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
    await context.close();
  });
});

test.describe("Persian storefront", () => {
  test("renders right to left, sends the page language to the API and isolates product text", async ({ page }) => {
    const requests: Captured = [];
    await mockStorefront(page, requests);
    await page.goto("/fa/products");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "fa");
    await expect(page.getByRole("heading", { level: 1, name: "محصولات" })).toBeVisible();
    await expect(page.getByText("کتاب دست‌ساز")).toBeVisible();
    await expect.poll(() => requests.filter((request) => request.url.includes("/api/products/products/")).length).toBeGreaterThan(0);
    for (const request of requests) expect(request.language).toBe("fa");
    // Logical layout: the page heading starts at the right edge in RTL.
    const box = await page.getByRole("heading", { level: 1 }).boundingBox();
    const width = page.viewportSize()!.width;
    expect(box!.x + box!.width).toBeGreaterThan(width / 2);
  });

  test("text in another language than the page keeps its own lang and direction", async ({ page }) => {
    await mockStorefront(page);
    await page.goto("/de/products");
    const name = page.getByText("کتاب دست‌ساز");
    await expect(name).toHaveAttribute("lang", "fa");
    await expect(name).toHaveAttribute("dir", "rtl");
  });
});

test.describe("language selector", () => {
  test("keeps the signed-in account and cart available across a locale switch", async ({ page }) => {
    const owner = { ...adminUser, is_staff: false, is_superuser: false, preferred_language: "en" };
    const cartMethods: string[] = [];
    await installApiMocks(page, {
      "/api/auth/token/refresh/": route => fulfillJson(route, { access: "browser-fixture" }),
      "/api/auth/profile/": async route => {
        if (route.request().method() === "PATCH") owner.preferred_language = route.request().postDataJSON().preferred_language;
        await fulfillJson(route, { user: owner });
      },
      "/api/orders/cart/": async route => {
        cartMethods.push(route.request().method());
        await fulfillJson(route, { id: 12, user: owner.id, total_items: 3, subtotal: "30", items: [] });
      },
    });
    await page.goto("/en/faq");
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Cart 3" })).toBeVisible();
    await header.getByRole("combobox", { name: "Language" }).selectOption("de");
    await expect(page).toHaveURL(/\/de\/faq$/);
    await expect(header.getByRole("link", { name: "Konto", exact: true })).toHaveAttribute("href", "/de/profile");
    await expect(header.getByRole("link", { name: "Warenkorb 3" })).toBeVisible();
    expect(owner.preferred_language).toBe("de");
    expect(cartMethods).not.toContain("DELETE");
  });

  test("switches language in place, keeps the query and remembers the choice", async ({ page, context }) => {
    await mockStorefront(page);
    await page.goto("/en/products?sort=price&page=2#main-content");
    const header = page.getByRole("banner");
    const language = header.getByRole("combobox", { name: "Language", exact: true });
    await language.selectOption({ label: "Persian" });
    await expect(page).toHaveURL(/\/fa\/products\?sort=price&page=2#main-content$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const cookies = await context.cookies();
    expect(cookies.find((cookie) => cookie.name === "NEXT_LOCALE")?.value).toBe("fa");
    const persian = header.getByRole("combobox", { name: "زبان", exact: true });
    await expect(persian).toHaveValue("fa");
    await expect(persian.locator("option")).toHaveText(["English", "Persian", "German", "Turkish"]);
    await expect(header.getByText("Persian", { exact: true }).filter({ visible: true })).toBeVisible();
  });
});

test.describe("search engine metadata", () => {
  test("public pages link every language and an x-default", async ({ page }) => {
    await mockStorefront(page);
    await page.goto("/de/products");
    const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
      links.map((link) => [link.getAttribute("hreflang"), new URL(link.getAttribute("href")!).pathname]),
    );
    expect(alternates).toEqual(expect.arrayContaining([
      ["en", "/en/products"], ["fa", "/fa/products"], ["de", "/de/products"], ["tr", "/tr/products"], ["x-default", "/products"],
    ]));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/de\/products$/);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "de_DE");
  });

  test("private pages are not indexed", async ({ page }) => {
    await mockStorefront(page);
    await page.goto("/fa/cart");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  /* The web server of this suite never reaches the API, as during an overload or a release. */
  for (const [reader, userAgent] of [
    ["a browser", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"],
    ["a search engine", "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"],
  ]) {
    test(`a product page tells ${reader} nothing wrong while the API fails`, async ({ request }) => {
      for (const [locale, messages] of Object.entries({ en, de, fa, tr })) {
        const response = await request.get(`/${locale}/products/7`, { headers: { "User-Agent": userAgent } });
        const html = await response.text();
        expect(response.status()).toBe(200);
        expect(html).not.toMatch(/<meta name="(robots|googlebot)"/);
        expect(html).toContain(`<title>${messages.meta.title}</title>`);
        expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*/${locale}/products/7"`));
      }
    });
  }
});
