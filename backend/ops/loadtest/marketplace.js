// Mixed marketplace traffic for the isolated benchmark stack (docs/performance/README.md).
//
//   PROFILE   steady (default) | stress | spike
//   MIX       mixed (default) | browse | commerce | full (mixed with some purchases, for soak runs)
//   VUS, SECONDS, THINK (seconds between page views), ACCOUNTS (token file), RESULT (JSON summary)
//
// A virtual user pauses between page views. VUs are neither simultaneous requests nor customers.
import exec from "k6/execution";
import http from "k6/http";
import { SharedArray } from "k6/data";
import { check, randomSeed, sleep } from "k6";

// The commerce mix places orders, so this script has no override for remote hosts.
const base = (__ENV.BASE_URL || "http://127.0.0.1:18480").replace(/\/$/, "");
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) throw new Error("Only a local benchmark stack is allowed.");

const vus = Number(__ENV.VUS || 1);
const seconds = Number(__ENV.SECONDS || 30);
const think = Number(__ENV.THINK || 1);
const read = name => new SharedArray(name, () => [].concat(JSON.parse(open(__ENV.ACCOUNTS))[name]));
const [customers, sellers, admin, products, stocked, categories] =
  ["customers", "sellers", "admin", "products", "stocked_products", "categories"].map(read);
if (["commerce", "full"].includes(__ENV.MIX) && vus > customers.length) throw new Error("Each virtual buyer needs its own account.");

// Assumed proportions. No production traffic has been observed.
const mixes = {
  browse: [[80, browse], [20, search]],
  mixed: [[55, browse], [20, search], [15, account], [7, seller], [3, administrator]],
  commerce: [[100, purchase]],
  full: [[52, browse], [18, search], [14, account], [7, seller], [3, administrator], [6, purchase]],
};
const mix = mixes[__ENV.MIX || "mixed"];

const steady = (count, start, length, stop = "30s") =>
  ({ executor: "constant-vus", vus: count, startTime: `${start}s`, duration: `${length}s`, gracefulStop: stop });
const profiles = {
  // Only the second scenario is reported, so connections and caches are warm.
  steady: { warmup: steady(vus, 0, 8, "0s"), steady: steady(vus, 8, seconds) },
  stress: {
    stress: {
      executor: "ramping-vus", startVUs: 5, gracefulRampDown: "10s",
      stages: [{ duration: `${seconds}s`, target: vus }],
    },
  },
  spike: {
    before: steady(5, 0, 25), spike: steady(vus, 25, 20), recovery: steady(5, 45, 15), after: steady(5, 60, 30),
  },
};
const scenarios = profiles[__ENV.PROFILE || "steady"];
const reported = Object.keys(scenarios).filter(name => name !== "warmup");
const routes = [
  "homepage_content", "home_categories", "home_featured", "home_newest", "home_discounted", "catalog_list", "filter_categories",
  "filter_brands", "catalog_filter", "catalog_search", "product_detail", "product_view", "product_related", "product_reviews",
  "review_summary", "profile", "cart", "orders", "unread_count", "seller_summary", "seller_orders", "seller_products",
  "seller_analytics", "seller_series", "seller_top_products", "admin_orders", "admin_dashboard", "admin_series", "cart_add",
  "checkout", "order_detail", "order_cancel",
];

export const options = {
  scenarios,
  summaryTrendStats: ["count", "avg", "med", "p(95)", "p(99)", "max"],
  thresholds: {
    // Stop conditions, not targets.
    http_req_failed: [{ threshold: "rate<0.10", abortOnFail: true, delayAbortEval: "10s" }],
    http_req_duration: [{ threshold: "p(95)<15000", abortOnFail: true, delayAbortEval: "10s" }],
    // k6 reports a tagged series only when a threshold names it. These never fail.
    ...Object.fromEntries(reported.flatMap(name => [
      [`http_req_duration{scenario:${name}}`, ["max>=0"]],
      [`http_req_failed{scenario:${name}}`, ["rate>=0"]],
      [`http_reqs{scenario:${name}}`, ["count>=0"]],
      [`iterations{scenario:${name}}`, ["count>=0"]],
      ...routes.map(route => [`http_req_duration{scenario:${name},name:${route}}`, ["max>=0"]]),
    ])),
  },
};

randomSeed(__VU);
const pick = list => list[Math.floor(Math.random() * list.length)];
const pause = () => sleep(think * (0.5 + Math.random()));
// From half of the catalog down to nothing.
const terms = ["print", "postcard", "indigo", "forest frond", "tide pool in rose", "solar arc in sage", "zzqxjk"];

function request(route, method, path, account, body) {
  const headers = { Accept: "application/json" };
  if (account) headers.Authorization = `Bearer ${account.access}`;
  if (body) headers["Content-Type"] = "application/json";
  if (route === "checkout") headers["Idempotency-Key"] = `bench-${__VU}-${__ITER}-${Date.now()}`;
  return [method, `${base}${path}`, body ? JSON.stringify(body) : null, { headers, tags: { name: route } }];
}
const expected = { "expected status": r => r.status === 200 || r.status === 201 };
const get = (route, path, account) => request(route, "GET", path, account);
// A page sends its requests together, at most six at a time like a browser.
function send(...requests) {
  const responses = http.batch(requests);
  responses.forEach(response => check(response, expected));
  return responses[0];
}
const catalog = "/api/products/products/";

// The API requests of the home, listing and product pages. The session request that every full page load
// adds is left out: its limit counts addresses, and this generator has one.
function browse() {
  send(
    get("homepage_content", "/api/content/homepage/"), get("home_categories", "/api/products/categories/?page=1&page_size=12"),
    get("home_featured", `${catalog}?is_featured=true&page_size=8`), get("home_newest", `${catalog}?ordering=-created_at&page_size=8`),
    get("home_discounted", `${catalog}?has_discount=true&page_size=4`),
  );
  pause();
  send(
    get("catalog_list", `${catalog}?page=${1 + Math.floor(Math.random() * 20)}`),
    get("filter_categories", "/api/products/categories/?page=1&page_size=20"), get("filter_brands", "/api/products/brands/?page=1&page_size=20"),
  );
  pause();
  const id = pick(products);
  send(get("product_detail", `${catalog}${id}/`));
  send(
    request("product_view", "POST", `${catalog}${id}/add_view/`), get("product_related", `${catalog}${id}/related/`),
    get("product_reviews", `/api/reviews/product-reviews/?product=${id}`), get("review_summary", `/api/reviews/product-reviews/summary/?product=${id}`),
  );
  pause();
}

function search() {
  send(get("catalog_search", `${catalog}?search=${encodeURIComponent(pick(terms))}`));
  pause();
  send(get("catalog_filter", `${catalog}?category=${pick(categories)}&min_price=300000&max_price=2000000&ordering=price`));
  pause();
}

function account() {
  const customer = pick(customers);
  send(
    get("profile", "/api/auth/profile/", customer), get("cart", "/api/orders/cart/", customer),
    get("unread_count", "/api/notifications/unread-count/", customer), get("orders", "/api/orders/orders/", customer),
  );
  pause();
}

function seller() {
  const shop = pick(sellers);
  send(get("seller_summary", "/api/auth/seller/dashboard/", shop), get("seller_orders", "/api/orders/orders/seller/", shop), get("seller_products", `${catalog}my_products/`, shop));
  pause();
  send(
    get("seller_analytics", "/api/analytics/seller/dashboard/?period=month", shop), get("seller_series", "/api/analytics/seller/timeseries/?period=month", shop),
    get("seller_top_products", "/api/analytics/seller/products/?period=month", shop),
  );
  pause();
}

function administrator() {
  send(get("admin_orders", "/api/orders/orders/", admin[0]));
  pause();
  send(get("admin_dashboard", "/api/analytics/dashboard/?period=month", admin[0]), get("admin_series", "/api/analytics/timeseries/?period=month", admin[0]));
  pause();
}

// One account per virtual user: the API runs one user's writes one after another on purpose.
function purchase() {
  const buyer = customers[(exec.vu.idInTest - 1) % customers.length];
  send(request("cart_add", "POST", "/api/orders/cart/add/", buyer, { product: pick(stocked), quantity: 1 }));
  pause();
  const order = send(request("checkout", "POST", "/api/orders/orders/checkout/", buyer, {
    receiver_name: "Benchmark buyer", receiver_phone: "09120000000", province: "Tehran", city: "Tehran",
    address: "Synthetic address 1", postal_code: "1234567890",
  }));
  if (order.status !== 201) return;
  const id = order.json("id") || order.json("order.id");
  send(get("order_detail", `/api/orders/orders/${id}/`, buyer));
  pause();
  // Unpaid orders are cancelled, so stock returns and a run can be repeated.
  send(request("order_cancel", "POST", `/api/orders/orders/${id}/cancel/`, buyer, {}));
}

export default function () {
  let draw = Math.random() * 100;
  for (const [weight, journey] of mix) {
    draw -= weight;
    if (draw < 0) return journey();
  }
  return mix[0][1]();
}

export function handleSummary(data) {
  const values = name => (data.metrics[name] || {}).values;
  const result = Object.fromEntries(reported.map(name => [name, {
    requests: values(`http_reqs{scenario:${name}}`), failed: values(`http_req_failed{scenario:${name}}`),
    iterations: values(`iterations{scenario:${name}}`), duration: values(`http_req_duration{scenario:${name}}`),
    routes: Object.fromEntries(routes.map(route => [route, values(`http_req_duration{scenario:${name},name:${route}}`)])
      .filter(([, stats]) => stats && stats.count)),
  }]));
  const text = JSON.stringify({ scenarios: result, checks: values("checks"), sent: values("data_sent"), received: values("data_received"), vus_max: values("vus_max") }, null, 1);
  return __ENV.RESULT ? { [__ENV.RESULT]: text } : { stdout: `${text}\n` };
}
