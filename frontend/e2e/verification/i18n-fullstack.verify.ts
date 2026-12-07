import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import deAuth from "../../messages/de/authentication.json";
import enAuth from "../../messages/en/authentication.json";
import faAuth from "../../messages/fa/authentication.json";
import trAuth from "../../messages/tr/authentication.json";
import deTranslations from "../../messages/de/translations.json";
import enTranslations from "../../messages/en/translations.json";
import faTranslations from "../../messages/fa/translations.json";
import trTranslations from "../../messages/tr/translations.json";

/*
 * Full-stack i18n verification on an isolated stack with synthetic data
 * (.local/i18n_verify/seed_verification.py). Signs in for real: email codes are read from
 * the file-based mail backend and the admin authenticator is enrolled with a TOTP code
 * computed from the displayed setup key. Every screen is captured in 4 languages x
 * 2 palettes x 4 widths, and each capture is checked for language/direction, palette,
 * horizontal overflow, leaked drafts and missing messages.
 */
const LOCALES = ["en", "fa", "de", "tr"] as const;
type Locale = (typeof LOCALES)[number];
const PALETTES = ["light", "dark"] as const;
const WIDTHS = [390, 768, 1024, 1440] as const;
const HEIGHT: Record<number, number> = { 390: 844, 768: 1024, 1024: 768, 1440: 900 };

const API = process.env.VERIFY_API_URL ?? "http://localhost:8310";
const MAIL_DIR = required("VERIFY_MAIL_DIR");
const OUTPUT = required("VERIFY_OUTPUT_DIR");
const ADMIN_PASSWORD_FILE = required("VERIFY_ADMIN_PASSWORD_FILE");
// Optional comma-separated "role/screen" list to recapture only some screens.
const ONLY = (process.env.VERIFY_SCREENS ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
const RESULTS_FILE = process.env.VERIFY_RESULTS_FILE ?? "results.json";
const AUTH = { en: enAuth, fa: faAuth, de: deAuth, tr: trAuth } as const;
const TRANSLATIONS = { en: enTranslations, fa: faTranslations, de: deTranslations, tr: trTranslations } as const;

type Capture = {
  role: string;
  screen: string;
  locale: Locale;
  palette: string;
  width: number;
  file: string;
  status: number | null;
  problems: string[];
};
const captures: Capture[] = [];
const emails: Record<string, unknown>[] = [];

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}`);
  return value;
}

function base32(secret: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of secret.replace(/[\s=]/g, "").toUpperCase()) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error("Setup key is not base32");
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let offset = 0; offset + 8 <= bits.length; offset += 8) bytes.push(parseInt(bits.slice(offset, offset + 8), 2));
  return Buffer.from(bytes);
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits), the parameters the backend uses. */
function totp(secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const digest = createHmac("sha1", base32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, "0");
}

function decodeHeader(value: string): string {
  return value.replace(/=\?utf-8\?([bq])\?([^?]*)\?=/gi, (_match, encoding: string, text: string) =>
    encoding.toLowerCase() === "b"
      ? Buffer.from(text, "base64").toString("utf8")
      : Buffer.from(text.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16))), "latin1").toString("utf8"),
  ).replace(/\s+/g, " ").trim();
}

/** Waits for the newest message to `recipient` written after `since` and returns its code. */
async function readEmailCode(recipient: string, since: number, label: string): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const files = existsSync(MAIL_DIR)
      ? readdirSync(MAIL_DIR).map((name) => path.join(MAIL_DIR, name)).filter((file) => statSync(file).mtimeMs >= since - 1000)
      : [];
    for (const file of files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)) {
      const raw = readFileSync(file, "utf8");
      const messages = raw.split(/^-{79}$/m).filter((message) => new RegExp(`^To: ${recipient}$`, "mi").test(message));
      const message = messages.at(-1);
      if (!message) continue;
      const headers = message.split(/\r?\n\r?\n/, 1)[0];
      const plain = message.split(/Content-Type: text\/html/i)[0];
      const code = plain.slice(headers.length).match(/(?<![0-9])([0-9]{6})(?![0-9])/)?.[1];
      if (!code) continue;
      const subject = decodeHeader(headers.match(/^Subject: (.*(?:\r?\n[ \t].*)*)/m)?.[1] ?? "");
      const contentLanguage = headers.match(/^Content-Language: (.*)$/m)?.[1]?.trim() ?? null;
      // The HTML part declares language and direction on its root element.
      const html = message.split(/Content-Type: text\/html/i)[1] ?? "";
      const htmlLang = html.match(/<[a-z]+[^>]*\blang="([^"]+)"/i)?.[1] ?? null;
      const htmlDir = html.match(/<[a-z]+[^>]*\bdir="([^"]+)"/i)?.[1] ?? null;
      emails.push({ label, recipient, subject, contentLanguage, htmlLang, htmlDir, file: path.basename(file) });
      return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No email code for ${label}`);
}

async function requestEmailCode(page: Page, locale: Locale, email: string, label: string) {
  await page.goto(`/${locale}/auth`);
  await page.locator("#login-email").fill(email);
  const since = Date.now();
  await page.locator("#login-email").press("Enter");
  await expect(page.locator("#email-code")).toBeVisible({ timeout: 20_000 });
  const code = await readEmailCode(email, since, label);
  await page.locator("#email-code").fill(code);
  await page.locator("#email-code").press("Enter");
}

async function signInCustomer(page: Page, locale: Locale, email: string, label: string) {
  await requestEmailCode(page, locale, email, label);
  await page.waitForURL((url) => !url.pathname.endsWith("/auth"), { timeout: 20_000 });
}

async function signInAdmin(page: Page, locale: Locale) {
  const email = "admin@i18n-verify.test";
  await requestEmailCode(page, locale, email, `admin sign-in (${locale})`);
  await expect(page.locator("#admin-password")).toBeVisible({ timeout: 20_000 });
  await page.locator("#admin-password").fill(readFileSync(ADMIN_PASSWORD_FILE, "ascii").trim());
  await page.locator("#admin-password").press("Enter");
  const key = page.locator("code[dir=ltr].select-all");
  await expect(key).toBeVisible({ timeout: 20_000 });
  const secret = (await key.innerText()).trim();
  await screenshotOnce(page, "admin", "authenticator-setup", locale, "light", 1440, true);
  await page.locator("#factor-code").fill(totp(secret));
  await page.locator("#factor-code").press("Enter");
  const saved = page.getByRole("button", { name: AUTH[locale].otp.savedCodes });
  await expect(saved).toBeVisible({ timeout: 20_000 });
  await saved.click();
  await page.waitForURL((url) => !url.pathname.endsWith("/auth"), { timeout: 20_000 });
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(300);
}

async function inspect(page: Page, locale: Locale, palette: string, consoleProblems: string[]): Promise<string[]> {
  const state = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    theme: document.documentElement.dataset.theme ?? "",
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    text: document.body.innerText,
  }));
  const problems = [...consoleProblems];
  if (state.lang !== locale) problems.push(`html lang=${state.lang}`);
  if (state.dir !== (locale === "fa" ? "rtl" : "ltr")) problems.push(`html dir=${state.dir}`);
  if (state.theme !== palette) problems.push(`data-theme=${state.theme}`);
  if (state.overflow > 1) problems.push(`horizontal overflow ${state.overflow}px`);
  if (/\bDRAFT (fa|de|tr)\b|must not be public/.test(state.text)) problems.push("draft translation visible");
  return problems;
}

async function screenshotOnce(page: Page, role: string, screen: string, locale: Locale, palette: string, width: number, fullPage = false) {
  const file = path.join(OUTPUT, role, screen, `${locale}-${palette}-${width}.png`);
  mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, fullPage });
  return file;
}

/** Visits `screen` in every language, palette and width, capturing and checking each. */
async function captureMatrix(page: Page, role: string, screen: string, route: (locale: Locale) => string, prepare?: (page: Page, locale: Locale) => Promise<void>) {
  if (ONLY.length && !ONLY.includes(`${role}/${screen}`)) return;
  const consoleProblems: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (/MISSING_MESSAGE|INVALID_MESSAGE|FORMATTING_ERROR|Hydration failed|hydration mismatch/i.test(text)) consoleProblems.push(text.slice(0, 200));
  });
  for (const locale of LOCALES) {
    for (const palette of PALETTES) {
      await page.emulateMedia({ colorScheme: palette, reducedMotion: "reduce" });
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: HEIGHT[width] });
        consoleProblems.length = 0;
        const response = await page.goto(route(locale));
        await settle(page);
        if (prepare) await prepare(page, locale);
        const problems = await inspect(page, locale, palette, consoleProblems);
        const file = await screenshotOnce(page, role, screen, locale, palette, width, true);
        captures.push({ role, screen, locale, palette, width, file: path.relative(OUTPUT, file), status: response?.status() ?? null, problems });
      }
    }
  }
}

test.describe.configure({ mode: "serial" });

test("public storefront in every language, palette and width", async ({ page, request }) => {
  const products = await (await request.get(`${API}/api/products/products/?search=ceramic`)).json();
  const productId = products.results?.[0]?.id ?? products[0]?.id;
  expect(productId, "seeded product").toBeTruthy();
  for (const [screen, route] of [
    ["home", ""],
    ["products", "/products"],
    ["product-detail", `/products/${productId}`],
    ["product-fallback", `/products/${(await (await request.get(`${API}/api/products/products/?search=fountain`)).json()).results?.[0]?.id}`],
    ["content-page", "/pages/about"],
    ["faq", "/faq"],
    ["sign-in", "/auth"],
  ] as const) {
    await captureMatrix(page, "public", screen, (locale) => `/${locale}${route}`);
  }
});

test("customer account after a real email-code sign-in", async ({ page }) => {
  await signInCustomer(page, "fa", "customer@i18n-verify.test", "customer sign-in (fa)");
  for (const screen of ["profile", "orders", "notifications", "cart", "addresses"]) {
    await captureMatrix(page, "customer", screen, (locale) => `/${locale}/${screen}`);
  }
});

test("seller workspace and translation manager", async ({ page, request }) => {
  await signInCustomer(page, "de", "seller@i18n-verify.test", "seller sign-in (de)");
  const products = await (await request.get(`${API}/api/products/products/?search=ceramic`)).json();
  const productId = products.results?.[0]?.id;
  for (const screen of ["seller/dashboard", "seller/products", "seller/store"]) {
    await captureMatrix(page, "seller", screen.replace("/", "-"), (locale) => `/${locale}/${screen}`);
  }
  await captureMatrix(page, "seller", "product-translations", (locale) => `/${locale}/seller/products/${productId}/edit`, async (current, locale) => {
    const toggle = current.getByRole("button", { name: TRANSLATIONS[locale].panel.show });
    await toggle.scrollIntoViewIfNeeded();
    await toggle.click();
    await settle(current);
  });
});

test("admin consoles after email code, password and authenticator enrollment", async ({ page }) => {
  await signInAdmin(page, "tr");
  for (const screen of ["admin", "admin/content", "admin/categories", "admin/orders", "admin/users"]) {
    await captureMatrix(page, "admin", screen.replace("/", "-"), (locale) => `/${locale}/${screen}`);
  }
  await captureMatrix(page, "admin", "cms-translations", (locale) => `/${locale}/admin/content`, async (current, locale) => {
    // The record label can sit anywhere in the message ("{label} için çevirileri yönet").
    const [before, after] = TRANSLATIONS[locale].cms.openLabel.split("{label}");
    const selector = `button${before ? `[aria-label^="${before}"]` : ""}${after ? `[aria-label$="${after}"]` : ""}`;
    await current.locator(selector).first().click({ timeout: 20_000 });
    await settle(current);
  });
});

test.afterAll(() => {
  mkdirSync(OUTPUT, { recursive: true });
  const failures = captures.filter((capture) => capture.problems.length || (capture.status ?? 200) >= 400);
  writeFileSync(path.join(OUTPUT, RESULTS_FILE), JSON.stringify({ captures: captures.length, failures, emails, all: captures }, null, 2));
});

test("no capture reported a problem", () => {
  const failures = captures.filter((capture) => capture.problems.length || (capture.status ?? 200) >= 400);
  expect(failures.map((f) => `${f.role}/${f.screen} ${f.locale}-${f.palette}-${f.width}: ${f.status} ${f.problems.join("; ")}`)).toEqual([]);
});
