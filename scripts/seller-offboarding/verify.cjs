const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const shots = fs.mkdtempSync(path.join(os.tmpdir(), "mallbyte-exit-screens-"));
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const site = "http://127.0.0.1:51902";
const api = "http://127.0.0.1:43902";
const project =
  process.env.OFFBOARD_TEST_PROJECT || "mallbyte-offboarding-check";
assert.match(project, /^mallbyte-offboard[a-z0-9-]*$/);
const compose =
  process.env.OFFBOARD_TEST_COMPOSE || path.join(__dirname, "compose.yaml");
const dc = ["compose", "-p", project, "-f", compose, "exec", "-T"];
const runId = crypto.randomBytes(3).toString("hex");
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
  assert.match(account, /^[a-z]+-[a-f0-9]{6}@example\.invalid$/);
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
const addr = (n) => n + "-" + runId + "@example.invalid";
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
      "from django.conf import settings\nassert settings.DEBUG and settings.DATABASES['default']['HOST']=='db' and settings.DATABASES['default']['NAME']=='offboard_fixture' and settings.EMAIL_HOST=='mailpit' and settings.EMAIL_PORT==1025 and settings.EMAIL_BACKEND=='django.core.mail.backends.smtp.EmailBackend' and settings.SETTLEMENTS_DEMO_ENABLED and settings.SETTLEMENTS_LEDGER_ENABLED\n" +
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
const fixture = JSON.parse(
  shell(`import json
from datetime import timedelta
from django.utils import timezone
from apps.accounts.models import User,Seller
from apps.rbac.models import Role,Permission,UserRole,RolePermission
from apps.accounts.mfa_models import AdminMFADevice
from apps.accounts.mfa import encrypt_secret,new_secret
from apps.products.models import Product,Category
from apps.inventory.models import Stock,Warehouse
from apps.orders.models import Order,OrderItem
from apps.reviews.models import ProductReview
from apps.payments.models import Payment
from apps.settlements.services import build_order_allocations,post_captured_payment
keys={}
for label,code in [('coord','manage_seller_exit'),('finance','clear_seller_finances'),('ops','manage_orders'),('root','superuser')]:
 u=User.objects.create_user(email=label+'-${runId}@example.invalid',email_verified=True,is_staff=label=='root',is_superuser=label=='root')
 if label!='root':
  role=Role.objects.create(name=label+'-${runId}')
  RolePermission.objects.create(role=role,permission=Permission.objects.get(codename=code))
  UserRole.objects.create(role=role,user=u)
 secret=new_secret()
 AdminMFADevice.objects.create(user=u,enabled=True,encrypted_secret=encrypt_secret(secret))
 keys[label]=secret
buyer=User.objects.create_user(email='${addr("buyer")}',email_verified=True)
cat=Category.objects.create(name='Studio prints ${runId}')
wh=Warehouse.objects.create(name='Demo warehouse ${runId}',code='W${runId}')
products=[]
for n in ['owner','other']:
 u=User.objects.create_user(email=n+'-${runId}@example.invalid',is_seller=True,email_verified=True)
 seller=Seller.objects.create(user=u,store_name=n+' studio ${runId}',status='approved')
 p=Product.objects.create(seller=u,category=cat,name=n+' print',sku=n+'-${runId}',price=100,status='approved',is_active=True)
 Stock.objects.create(product=p,warehouse=wh,quantity=20)
 products.append(p.pk)
 if n=='owner':
  owner=u
  profile=seller
  delivery=timezone.now()-timedelta(days=60)
  order=Order.objects.create(user=buyer,subtotal=100,status='delivered',payment_status='paid',delivered_at=delivery)
  item=OrderItem.objects.create(order=order,product=p,product_name=p.name,product_sku=p.sku,quantity=1,unit_price=100,total_price=100)
  build_order_allocations(order)
  payment=Payment.objects.create(order=order,user=buyer,status='success',paid_at=delivery,amount=100)
  post_captured_payment(payment)
  review=ProductReview.objects.create(customer=buyer,product=p,order_item=item,rating=5,comment='Synthetic review',status='approved')
print(json.dumps(dict(keys=keys,seller=profile.pk,uid=owner.pk,slug=profile.store_slug,products=products,order=order.pk,payment=payment.pk,review=review.pk)))`),
);
let stage = "";
const mark = (s) => {
  stage = s;
  console.log(s);
};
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
    const terms = {
      receiver_name: "Synthetic buyer",
      receiver_phone: "09123456789",
      province: "Demo",
      city: "Demo",
      address: "Synthetic address",
      postal_code: "1234567890",
    };
    const cart = "/api/orders/cart/",
      orders = "/api/orders/orders/";
    mark("Authenticated customer checkout and pre-existing cart");
    await login("buyer");
    await login("owner");
    await req("buyer", cart + "add/", {
      product: fixture.products[0],
      quantity: 1,
    });
    const order = await req("buyer", orders + "checkout/", terms, "POST", 201);
    await req("buyer", cart + "add/", {
      product: fixture.products[0],
      quantity: 1,
    });
    await req("buyer", cart + "add/", {
      product: fixture.products[1],
      quantity: 1,
    });
    mark("Coordinator starts case and approves sales restriction");
    const coord = await login("coord"),
      route = "/admin/sellers/offboarding";
    await coord.goto(site + route);
    await coord.getByText("Initiate offboarding", { exact: true }).click();
    await coord.getByLabel("Seller ID").fill(String(fixture.seller));
    await coord.getByLabel("Confirm store slug").fill(fixture.slug);
    await coord
      .getByLabel("Reason", { exact: true })
      .fill("Verified synthetic merchant closure");
    await coord.getByRole("button", { name: "Open case" }).click();
    const button = (p, name) => p.getByRole("button", { name, exact: true });
    async function decide(p, label, code = 200) {
      await button(p, label).click();
      await p
        .getByLabel("Decision reason")
        .fill("Independently reviewed synthetic case");
      const response = p.waitForResponse(
        (r) =>
          r.url().includes("/admin/seller-exits/") &&
          r.request().method() === "POST",
      );
      await button(p, "Confirm decision").click();
      assert.equal((await response).status(), code, label);
    }
    await decide(coord, "Restrict sales");
    await coord.getByRole("heading", { name: /Sales restricted/ }).waitFor();
    const cases = await req(
      "coord",
      "/api/auth/admin/seller-exits/?search=" + runId,
    );
    const id = cases.results[0].id;
    const detail = "/api/auth/admin/seller-exits/" + id + "/";
    async function open(p) {
      await p.goto(site + route);
      await p.getByLabel("Search stores").fill(runId);
      await p
        .getByRole("button", { name: new RegExp("owner studio " + runId) })
        .click();
    }
    await coord
      .locator("section.mb-card")
      .filter({ has: coord.getByRole("heading", { name: /owner studio/ }) })
      .screenshot({ path: path.join(shots, "restriction.png") });
    mark(
      "Purchase restrictions, cross-seller isolation and continuing fulfillment",
    );
    await req("buyer", orders + "checkout/", terms, "POST", 400);
    const rows = (await req("buyer", cart)).items;
    const line = rows.find((i) => i.product === fixture.products[0]);
    await req(
      "buyer",
      cart + "items/" + line.id + "/",
      undefined,
      "DELETE",
      200,
    );
    await req("buyer", orders + "checkout/", terms, "POST", 201);
    await req("owner", orders + "seller/");
    await req("buyer", detail, undefined, "GET", 403);
    const owner = clients.owner.page;
    await owner.setViewportSize({ width: 390, height: 844 });
    await owner.goto(site + "/seller/offboarding");
    await owner
      .getByRole("button", { name: new RegExp("owner studio " + runId) })
      .click();
    await owner.getByRole("heading", { name: /Sales restricted/ }).waitFor();
    await owner
      .locator("section.mb-card")
      .filter({ has: owner.getByRole("heading", { name: /owner studio/ }) })
      .screenshot({ path: path.join(shots, "seller-mobile.png") });
    mark(
      "Premature finalization refused; operational and simulated payout workflows",
    );
    const root = await login("root");
    await open(root);
    await decide(root, "Finalize offboarding", 409);
    await req("buyer", orders + order.id + "/cancel/", {});
    await req(
      "root",
      "/api/settlements/demo/payout/",
      {
        seller_id: fixture.uid,
        amount: "90.00",
        currency: "IRR",
        idempotency_key: "exit-test-" + runId,
      },
      "POST",
      200,
    );
    const ops = await login("ops");
    await open(ops);
    await decide(ops, "Approve operational readiness");
    const finance = await login("finance");
    await finance.setViewportSize({ width: 768, height: 1024 });
    await open(finance);
    await decide(finance, "Clear finances");
    await finance.getByText("Finance review · Current").waitFor();
    await finance
      .locator("section.mb-card")
      .filter({ has: finance.getByRole("heading", { name: /owner studio/ }) })
      .screenshot({ path: path.join(shots, "finance-tablet.png") });
    mark(
      "Independent final decision, session revocation and retained customer access",
    );
    await open(root);
    await decide(root, "Finalize offboarding");
    await root.getByRole("heading", { name: /Offboarded/ }).waitFor();
    await root
      .locator("section.mb-card")
      .filter({ has: root.getByRole("heading", { name: /owner studio/ }) })
      .screenshot({ path: path.join(shots, "completion.png") });
    await req("owner", "/api/auth/profile/", undefined, "GET", 401);
    await login("owner");
    await req("owner", "/api/auth/profile/");
    await req("owner", orders + "seller/", undefined, "GET", 403);
    assert.equal(
      shell(`from apps.accounts.models import Seller
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.reviews.models import ProductReview
from apps.inventory.models import Stock
from apps.settlements.models import ItemAllocation,ConfirmedPayout
from apps.notifications.models import Notification
s=Seller.objects.get(pk=${fixture.seller});c=s.exit_cases.get()
assert s.status=='offboarded' and s.user.is_active and not s.user.is_seller
assert Order.objects.filter(pk=${fixture.order}).exists() and Payment.objects.filter(pk=${fixture.payment}).exists() and ProductReview.objects.filter(pk=${fixture.review}).exists()
assert Stock.objects.filter(product_id=${fixture.products[0]}).exists() and ItemAllocation.objects.filter(seller=s.user).exists() and ConfirmedPayout.objects.filter(seller=s.user).exists()
assert c.events.count()==5 and Notification.objects.filter(related_object_type='seller_exit',related_object_id=str(c.pk)).count()==5
print('retained')`),
      "retained",
    );
    const customerPage = clients.owner.page;
    await customerPage.goto(site + "/profile");
    await customerPage
      .getByRole("link", { name: "View closure history" })
      .click();
    await customerPage
      .getByRole("button", { name: new RegExp("owner studio " + runId) })
      .click();
    await customerPage
      .getByRole("button", { name: "Request new seller review" })
      .waitFor();
    console.log(
      "PASS real six-account seller offboarding. Screenshots in " + shots,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(
    stage +
      ": " +
      String(e.message).split("\n").slice(0, 2).join(" ").slice(0, 240),
  );
  process.exitCode = 1;
});
