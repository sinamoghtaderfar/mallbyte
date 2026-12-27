import { expect, test, type Page, type Route } from "@playwright/test";
import { adminUser } from "./helpers/mock-api";
import { cart, customer, later, openShopAs, seller, type Answers } from "./helpers/small-shop";

/**
 * Private pages wait for the session check and then for their data. Nothing may jump when the
 * answers arrive. A cumulative layout shift of up to 0.1 is good: https://web.dev/articles/cls
 */
const GOOD = 0.1;
const viewports = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };

/** One answer first and another one for every later request. */
function first(answer: Answers[string], after: Answers[string]) {
  let asked = false;
  return (route: Route) => {
    const current = asked ? after : answer;
    asked = true;
    return current(route);
  };
}

async function visitAs(page: Page, user: typeof customer | null, more: Answers = {}) {
  await openShopAs(page, user, more);
  await page.addInitScript(() => {
    const lab = { bursts: [] as { start: number; end: number; value: number }[], moved: [] as string[] };
    Object.assign(window, { layoutShift: lab });
    type Shift = PerformanceEntry & { value: number; hadRecentInput: boolean; sources: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[] };
    const place = ({ x, y, width, height }: DOMRectReadOnly) => `${x},${y} ${width}x${height}`;
    new PerformanceObserver((list) => {
      for (const { startTime, value, hadRecentInput, sources } of list.getEntries() as Shift[]) {
        if (hadRecentInput) continue;
        // The metric is the largest burst: gaps below one second, five seconds at most.
        const last = lab.bursts[lab.bursts.length - 1];
        if (last && startTime - last.end < 1000 && startTime - last.start < 5000) Object.assign(last, { end: startTime, value: last.value + value });
        else lab.bursts.push({ start: startTime, end: startTime, value });
        lab.moved.push(value.toFixed(3), ...sources.map(({ node, previousRect, currentRect }) =>
          `  ${place(previousRect)} -> ${place(currentRect)} ${node instanceof Element ? `${node.tagName.toLowerCase()}.${node.className}`.slice(0, 90) : ""}`));
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

/** Waiting pages have no heading in their main part, so a heading means that the content is there. */
async function expectNoJump(page: Page, content = page.locator("#main-content").getByRole("heading").first()) {
  await expect(content).toBeVisible();
  await page.waitForLoadState("networkidle");
  const { cls, moved } = await page.evaluate(() => {
    const { bursts, moved } = (window as unknown as { layoutShift: { bursts: { value: number }[]; moved: string[] } }).layoutShift;
    return { cls: Math.max(0, ...bursts.map((burst) => burst.value)), moved };
  });
  expect.soft(cls, `${page.url()}\n${moved.join("\n")}`).toBeLessThanOrEqual(GOOD);
}

const emptyCart: Answers = { "/api/orders/cart/": later({ ...cart, items: [], total_items: 0, subtotal: "0" }) };
const privatePages: { name: string; path: string; user: typeof customer; answers?: Answers }[] = [
  { name: "cart", path: "/cart", user: customer },
  { name: "empty cart", path: "/cart", user: customer, answers: emptyCart },
  { name: "checkout", path: "/checkout", user: customer },
  { name: "checkout with an empty cart", path: "/checkout", user: customer, answers: emptyCart },
  { name: "profile", path: "/profile", user: customer },
  { name: "order list", path: "/orders", user: customer },
  { name: "seller dashboard", path: "/seller/dashboard", user: seller },
  { name: "administrator's start page", path: "/admin", user: adminUser },
];

for (const [device, viewport] of Object.entries(viewports)) {
  test.describe(device, () => {
    test.use({ viewport });

    for (const locale of ["en", "fa"]) {
      for (const { name, path, user, answers } of privatePages) {
        test(`${name} stays in place while it loads (${locale})`, async ({ page }) => {
          await visitAs(page, user, answers);
          await page.goto(`/${locale}${path}`);
          await expectNoJump(page);
          await page.reload();
          await expectNoJump(page);
        });
      }
    }

    test("a guest on the way to the sign-in page sees no jump", async ({ page }) => {
      await visitAs(page, null);
      await page.goto("/en/orders");
      await expectNoJump(page, page.getByRole("heading", { name: "Sign in to MallByte" }));
    });

    test("a guest on a page that asks for a sign-in sees no jump", async ({ page }) => {
      await visitAs(page, null);
      await page.goto("/en/support");
      await expectNoJump(page);
    });

    test("a customer on an administrator's page sees no jump", async ({ page }) => {
      await visitAs(page, customer);
      await page.goto("/en/admin");
      await expectNoJump(page, page.getByRole("link", { name: "View profile" }));
    });

    test("a session that expires while the page loads causes no jump", async ({ page }) => {
      await visitAs(page, customer, {
        "/api/auth/token/refresh/": first(later({ access: "browser-test-access" }), later({ detail: "Expired" }, 401)),
        "/api/orders/orders/": later({ detail: "Expired" }, 401),
      });
      await page.goto("/en/orders");
      await expectNoJump(page, page.getByText(/Your session has expired/));
    });

    test("a session check without an answer, and its repetition, cause no jump", async ({ page }) => {
      await visitAs(page, customer, { "/api/auth/token/refresh/": first(later({}, 503), later({ access: "browser-test-access" })) });
      await page.goto("/en/orders");
      const retry = page.getByRole("button", { name: "Retry session check" });
      await expect(retry).toBeVisible();
      // No answer is no identity: neither the account's navigation nor a sign-in page.
      const navigation = page.getByRole("navigation", { name: "Account navigation" });
      await expect(navigation).toHaveCount(0);
      await expect(page.getByRole("status").filter({ hasText: "Checking your session" })).toBeVisible();
      await expect(retry).toBeEnabled();
      await retry.click();
      await expect(navigation).toBeVisible();
      await expectNoJump(page);
    });

    test("a step between two account pages moves nothing", async ({ page }) => {
      await visitAs(page, customer);
      await page.goto("/en/orders");
      await expect(page.getByText("ORD-20")).toBeVisible();
      await page.getByRole("navigation", { name: "Account navigation" }).getByRole("link", { name: "Overview" }).click();
      await expectNoJump(page, page.getByRole("heading", { level: 1, name: customer.full_name }));
    });
  });
}

// The moving shine of a placeholder is painted by the thread that also starts the page. A waiting page
// stands still, so that the session check begins as early as possible. Cart and checkout show the
// placeholder of their own data at once and keep its shine.
for (const { name, path, user } of privatePages.filter((page) => !["/cart", "/checkout"].includes(page.path))) {
  test(`the ${name} stands still until the session check has answered`, async ({ page }) => {
    await visitAs(page, user, { "/api/auth/token/refresh/": later({ access: "browser-test-access" }, 200, 5_000) });
    await page.goto(`/en${path}`);
    await expect(page.getByRole("status").filter({ hasText: /^Checking/ })).toBeVisible();
    const moving = await page.evaluate(() => document.getAnimations().filter((one) => one.playState === "running").map((one) => (one as CSSAnimation).animationName));
    expect(moving).toEqual([]);
  });
}
