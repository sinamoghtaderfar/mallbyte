const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const shots =
  process.env.MEDIA_SCREENSHOTS ||
  fs.mkdtempSync(path.join(os.tmpdir(), "mallbyte-media-screens-"));
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const site = "http://127.0.0.1:51933";
const api = "http://127.0.0.1:43933";
const project = process.env.MEDIA_TEST_PROJECT || "mallbyte-media-bench";
assert.match(project, /^mallbyte-media-bench$/);
const compose =
  process.env.MEDIA_TEST_COMPOSE || path.join(__dirname, "compose.yaml");
const dc = ["compose", "-p", project, "-f", compose, "exec", "-T"];

function totp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",
    bits = [...secret]
      .map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0"))
      .join("");
  const buffer = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = crypto.createHmac("sha1", buffer).update(time).digest();
  return String(
    (h.readUInt32BE(h.at(-1) & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0");
}
async function email(page, account) {
  await page.goto(site + "/auth");
  await page.getByLabel("Email address").fill(account);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByLabel("Email verification code")).toBeVisible();
  assert.match(account, /^[a-z]+(-[0-9a-f]{12})?@example\.invalid$/);
  const otp = execFileSync(
    "docker",
    [
      ...dc,
      "web",
      "python",
      "-c",
      `import json, re, sys
from urllib.parse import urlencode
from urllib.request import urlopen
def read(part):
    with urlopen("http://mailpit:8025/api/v1/" + part, timeout=5) as response:
        return json.load(response)
for message in read("search?" + urlencode({"query": "to:" + sys.argv[1]}))["messages"]:
    body = read("message/" + message["ID"])
    match = re.search(r"verification code is: ([0-9]{6})", body["Text"])
    if match:
        print(match[1])
        break`,
      account,
    ],
    { encoding: "utf8" },
  ).trim();
  assert.match(otp, /^[0-9]{6}$/);
  await page.getByLabel("Email verification code").fill(otp);
  const result = page.waitForResponse(
    (r) =>
      r.url() === api + "/api/auth/otp/verify/" &&
      r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Verify email" }).click();
  return (await result).json();
}
const curator =
  "curator-" + crypto.randomBytes(6).toString("hex") + "@example.invalid";
const addr = (n) => (n === "curator" ? curator : n + "@example.invalid");
const shell = (source) =>
  execFileSync(
    "docker",
    [
      ...dc,
      "web",
      "python",
      "manage.py",
      "shell",
      "-c",
      "from django.conf import settings\nassert settings.DEBUG and settings.DATABASES['default']['HOST']=='db' and settings.DATABASES['default']['NAME']=='media_bench' and settings.EMAIL_HOST=='mailpit' and settings.EMAIL_PORT==1025 and settings.EMAIL_BACKEND=='django.core.mail.backends.smtp.EmailBackend'\n" +
        "from django.db import transaction\nwith transaction.atomic():\n" +
        source
          .split("\n")
          .map((line) => "    " + line)
          .join("\n"),
    ],
    { encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .pop();

const secret = shell(`from apps.accounts.models import User
from apps.accounts.mfa_models import AdminMFADevice
from apps.accounts.mfa import encrypt_secret,new_secret
u=User.objects.create_user(email='${curator}',email_verified=True,is_staff=True,is_superuser=True)
key=new_secret()
AdminMFADevice.objects.create(user=u,enabled=True,encrypted_secret=encrypt_secret(key))
print(key)`);
const fixture = { keys: { curator: secret } };
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  });
  try {
    const clients = {};
    async function login(n) {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 960 },
      });
      let first = await email(page, addr(n));
      if (fixture.keys[n]) {
        assert.ok(first.mfa_required);
        await page.getByLabel("Authenticator code").fill(totp(fixture.keys[n]));
        const result = page.waitForResponse(
          (r) =>
            r.url() === api + "/api/auth/mfa/verify/" &&
            r.request().method() === "POST",
        );
        await page.getByRole("button", { name: "Verify and sign in" }).click();
        first = await (await result).json();
      }
      assert.ok(first.access);
      clients[n] = { page, token: first.access };
      return page;
    }
    async function req(n, path, data, method, expected = 200) {
      const c = clients[n];
      const response = await c.page.request.fetch(api + path, {
        method: method || (data ? "POST" : "GET"),
        headers: { Authorization: "Bearer " + c.token },
        data,
      });
      assert.equal(
        response.status(),
        expected,
        path + " expected " + expected + " got " + response.status(),
      );
      return expected === 204 ? null : response.json();
    }

    const artist = await login("artist");
    await login("curator");
    const catalog = "/api/products/products/1/";
    const images = api + "/api/products/product-images/";
    const original = fs.readFileSync(process.env.MEDIA_PHOTOGRAPH);
    const digest = (data) =>
      crypto.createHash("sha256").update(data).digest("hex");
    await artist.goto(site + "/seller/products/1");
    await artist.getByLabel("Image file").setInputFiles({
      name: "study.jpg",
      mimeType: "image/jpeg",
      buffer: original,
    });
    await artist.getByLabel("Alt text").fill("Red acer leaf study");
    const uploaded = artist.waitForResponse(
      (r) => r.url() === images && r.request().method() === "POST",
    );
    await artist.getByRole("button", { name: "Upload image" }).click();
    const response = await uploaded;
    assert.equal(response.status(), 201);
    const image = await response.json();
    const read = async () =>
      (
        await artist.request.get(images + image.id + "/", {
          headers: { Authorization: "Bearer " + clients.artist.token },
        })
      ).json();
    await expect
      .poll(async () => (await read()).image_variants.length, {
        timeout: 30000,
      })
      .toBeGreaterThan(0);
    const optimized = await read();
    assert.equal(
      digest(await (await artist.request.get(optimized.image)).body()),
      digest(original),
    );
    const anon = await artist.request.get(images + image.id + "/");
    assert.equal(anon.status(), 401);
    const denied = await clients.curator.page.request.patch(
      images + image.id + "/",
      {
        headers: { Authorization: "Bearer " + clients.curator.token },
        data: { alt_text: "Unauthorized edit" },
      },
    );
    assert.ok([403, 404].includes(denied.status()));
    await req("curator", catalog + "approve/", {}, "POST");
    const before = new Set(optimized.image_variants.map((v) => v.url));
    const replacement = await artist.request.patch(images + image.id + "/", {
      headers: { Authorization: "Bearer " + clients.artist.token },
      multipart: {
        image: {
          name: "replacement.png",
          mimeType: "image/png",
          buffer: fs.readFileSync(process.env.MEDIA_ARTWORK),
        },
      },
    });
    assert.equal(replacement.status(), 200);
    await expect
      .poll(async () => (await read()).image_variants.length, {
        timeout: 30000,
      })
      .toBeGreaterThan(0);
    assert.ok((await read()).image_variants.every((v) => !before.has(v.url)));
    await req("curator", catalog + "approve/", {}, "POST");
    const cart = await req("artist", "/api/orders/cart/");
    if (!cart.items?.length)
      await req("artist", "/api/orders/cart/add/", { product: 1, quantity: 1 });
    for (const [width, route, file] of [
      [390, "/", "mobile-home"],
      [820, "/products/1", "tablet-gallery"],
      [1440, "/products?category=1", "desktop-category"],
    ]) {
      await artist.setViewportSize({ width, height: 900 });
      await artist.goto(site + route, { waitUntil: "networkidle" });
      await expect
        .poll(() =>
          artist
            .locator("img")
            .evaluateAll(
              (images) =>
                images.filter(
                  (i) =>
                    i.complete &&
                    i.naturalWidth &&
                    i.currentSrc.includes("/optimized/"),
                ).length,
            ),
        )
        .toBeGreaterThan(0);
      await artist.screenshot({ path: path.join(shots, file + ".png") });
    }
    for (const [route, placements] of [
      ["/", ["home_hero", "home_top", "home_middle", "global"]],
      ["/products?category=1", ["category_top"]],
      ["/products/1", ["product_detail"]],
      ["/checkout", ["checkout"]],
    ]) {
      await artist.goto(site + route);
      for (const name of placements) {
        const picture = artist
          .locator('[data-placement="' + name + '"] picture img')
          .first();
        await picture.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            picture.evaluate(
              (i) =>
                i.complete &&
                i.naturalWidth > 0 &&
                i.currentSrc.includes("/optimized/"),
            ),
          )
          .toBe(true);
      }
    }
    await artist.goto(site + "/cart");
    await expect(artist.locator('img[src$="/160.webp"]').first()).toBeVisible();
    await artist.goto(site + "/products/1");
    await artist.getByRole("button", { name: /open full-size image/i }).click();
    const zoom = artist.getByRole("dialog").locator("img");
    await expect
      .poll(() =>
        zoom.evaluate((i) => i.complete && i.currentSrc.endsWith("/1920.webp")),
      )
      .toBe(true);
    await artist.keyboard.press("Escape");
    // A missing derivative should fall back to the original in the same gallery.
    await artist.route("**/media/optimized/**", (route) => route.abort());
    await artist.reload();
    const primary = artist
      .getByRole("button", { name: /open full-size image/i })
      .locator("img");
    await expect
      .poll(() =>
        primary.evaluate(
          (i) =>
            i.complete &&
            i.naturalWidth > 0 &&
            !i.currentSrc.includes("/optimized/"),
        ),
      )
      .toBe(true);
    await artist.unroute("**/media/optimized/**");
    await artist.goto(site + "/seller/store");
    await expect(artist.getByAltText("Store logo")).toBeVisible();
    console.log(
      "PASS seller upload, moderation, worker publication, checksum, replacement, authorization, gallery, cart, seller artwork and seven CMS placements",
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
