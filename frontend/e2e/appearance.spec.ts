import { expect, test } from "@playwright/test";
import { installApiMocks } from "./helpers/mock-api";

test("system appearance follows the OS and explicit selection survives refresh and navigation", async ({ page }) => {
  await installApiMocks(page, {});
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/auth");
  const html = page.locator("html");
  const selector = page.getByRole("combobox", { name: "Appearance" });
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(selector).toHaveValue("system");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(selector).toBeEnabled();
  await selector.press("Home");
  await selector.press("ArrowDown");
  await expect(selector).toHaveValue("dark");
  await expect(html).toHaveAttribute("data-appearance", "dark");
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("mallbyte.appearance"))).toBe("dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-appearance", "dark");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("link", { name: "Back to store" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", "#141312");
});

test("the appearance control only accepts input after hydration", async ({ page }) => {
  await installApiMocks(page, {});
  let resume!: () => void;
  const gate = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/_next/static/**/*.js*", async route => {
    await gate;
    await route.continue();
  });
  const control = page.getByRole("combobox", { name: "Appearance" });
  try {
    await page.goto("/auth", { waitUntil: "commit" });
    await expect(control).toBeVisible();
    await expect(control).toBeDisabled();
    expect(await page.evaluate(() => localStorage.getItem("mallbyte.appearance"))).toBeNull();
  } finally {
    resume();
  }
  await expect(control).toBeEnabled();
  await control.selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "dark");
});

test("saved appearance is applied before hydration and changes synchronize between tabs", async ({ page, context }) => {
  await installApiMocks(page, {});
  await page.goto("/auth");
  await page.getByRole("combobox", { name: "Appearance" }).selectOption("dark");
  const peer = await context.newPage();
  await peer.route("**/_next/static/**/*.js*", route => route.abort());
  await peer.goto("/auth");
  await expect(peer.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(peer.getByRole("link", { name: "Back to store" })).toBeVisible();
  await page.getByRole("combobox", { name: "Appearance" }).selectOption("light");
  await expect(peer.locator("html")).toHaveAttribute("data-theme", "light");
});

for (const width of [375, 768, 1024, 1440, 1920]) {
  test(`appearance is reachable in navigation at ${width}px`, async ({ page }) => {
    await installApiMocks(page, {});
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/products", { waitUntil: "networkidle" });
    if (width < 640) await page.getByRole("button", { name: "Open menu" }).click();
    const preferences = page.getByRole("group", { name: "Preferences" });
    await expect(preferences.getByRole("combobox", { name: "Language" })).toBeInViewport();
    const selector = preferences.getByRole("combobox", { name: "Appearance" });
    await selector.selectOption("dark");
    await expect(selector).toHaveValue("dark");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}

test("rendered text, control boundaries, and focus meet the palette contrast targets", async ({ page }) => {
  await installApiMocks(page, {});
  await page.goto("/auth");
  for (const mode of ["light", "dark"]) {
    await page.getByRole("combobox", { name: "Appearance" }).selectOption(mode);
    // Computed colors on actual panels catch inherited, pre-resolved CSS variables
    // that a token-only contrast check on the document cannot exercise.
    const panel = page.getByRole("complementary");
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS("background-color", "rgb(18, 18, 17)");
    await expect(panel).toHaveCSS("color", "rgb(255, 255, 255)");
    const results = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("span"));
      const ctx = document.createElement("canvas").getContext("2d")!;
      const luminance = (token: string) => {
        probe.style.color = `var(--${token})`;
        ctx.fillStyle = getComputedStyle(probe).color;
        ctx.fillRect(0, 0, 1, 1);
        const channels = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(c => {
          const s = c / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      const pairs = [
        ["foreground", "background"], ["muted", "surface-sunken"], ["secondary", "surface"],
        ["on-action", "ink"], ["on-brand", "brand"], ["on-brand", "danger"], ["foreground", "tooltip"],
        ...["success", "warning", "danger", "info"].map(s => [s, s + "-soft"]),
        ["focus", "background"], ["control-line", "surface"],
      ];
      const values = pairs.map(([fg, bg]) => {
        const a = luminance(fg), b = luminance(bg);
        return { fg, bg, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      });
      probe.remove();
      return values;
    });
    for (const { fg, bg, ratio } of results) {
      expect(ratio, `${mode} ${fg} on ${bg}`).toBeGreaterThanOrEqual(["focus", "control-line"].includes(fg) ? 3 : 4.5);
    }
  }
});

test("catalog loading and failure feedback remain visible in dark mode", async ({ page }) => {
  await installApiMocks(page, {});
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/products/products/**", async route => {
    await pending;
    await route.abort("failed");
  });
  await page.goto("/products", { waitUntil: "domcontentloaded" });
  const results = page.getByRole("region", { name: "Product results" });
  try {
    await expect(results.getByRole("status")).toContainText("Loading products");
  } finally {
    release();
  }
  await expect(results.getByRole("alert")).toContainText("Could not load products");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("changing appearance preserves control geometry and focus at increased zoom", async ({ page, context }) => {
  await installApiMocks(page, {});
  await page.goto("/auth", { waitUntil: "networkidle" });
  const session = await context.newCDPSession(page);
  await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(2);
  const selector = page.getByRole("combobox", { name: "Appearance" });
  await selector.focus();
  const geometry = await selector.boundingBox();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await expect(selector).toHaveValue("dark");
  await expect(selector).toBeFocused();
  expect(await selector.boundingBox()).toEqual(geometry);
});
