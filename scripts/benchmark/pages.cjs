// Laboratory page measurements of the production frontend. Not field data.
//
//   node pages.cjs <accounts.json> <result.json> [--profile desktop|mobile] [--match a,b] [--skip a,b] [--runs 3]
//     [--prototype control|keep-visitor|single-mount]
//   node pages.cjs <accounts.json> <result.json> --journeys     one click from page to page instead of full page loads
//   node pages.cjs <accounts.json> <result.json> --lists [--runs 1] [--limit 300]     pages that read a list to its end, cold only
//
// Runs in the Playwright container on the host network (docs/performance/README.md). A cold load
// uses a new browser context. A warm load repeats the page in that context. Mobile applies
// Lighthouse's default simulation: 4 times slower CPU, 150 ms round trips and 1.6 Mbit/s.
// A prototype changes one served script inside the test browser. Compare it with "control", which
// passes the same files through unchanged, because the interception itself changes the timing.
const { chromium } = require("playwright");
const { readFileSync, writeFileSync } = require("node:fs");

const [accountsFile, resultFile, ...rest] = process.argv.slice(2);
const option = (name, fallback) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : fallback);
const site = process.env.SITE || "http://127.0.0.1:13480";
const api = process.env.API || "http://127.0.0.1:18480";
const accounts = JSON.parse(readFileSync(accountsFile, "utf8"));
const actors = { customer: accounts.deep_customer, seller: accounts.deep_seller, admin: accounts.admin };
const product = accounts.products[7];
const named = (name, texts) => texts.split(",").some(text => text && name.includes(text));

const pages = [
  ["home", "/en", null], ["home, Persian", "/fa", null], ["product list", "/en/products", null], ["product list, Persian", "/fa/products", null],
  ["product detail", `/en/products/${product}`, null], ["sign-in", "/en/auth", null],
  ["cart", "/en/cart", "customer"], ["checkout", "/en/checkout", "customer"], ["profile", "/en/profile", "customer"], ["orders", "/en/orders", "customer"],
  ["seller dashboard", "/en/seller/dashboard", "seller"], ["seller analytics", "/en/seller/analytics", "seller"], ["seller orders, Persian", "/fa/seller/orders", "seller"],
  ["admin home", "/en/admin", "admin"], ["platform analytics", "/en/admin/analytics", "admin"], ["platform analytics, Persian", "/fa/admin/analytics", "admin"], ["finance overview", "/en/admin/financial", "admin"],
];
// Screens with long tables or lists. {order} is a delivered order of the customer with many orders.
const lists = [
  ["order detail", "/en/orders/{order}", "customer"], ["order detail, staff", "/en/orders/{order}", "admin"],
  ["staff orders", "/en/admin/orders", "admin"], ["shipments", "/en/admin/shipments", "admin"], ["stock", "/en/admin/inventory", "admin"],
];
const chosen = (rest.includes("--lists") ? lists : pages).filter(([name]) => (!option("match") || named(name, option("match"))) && !named(name, option("skip", "")));
const journeys = [
  ["home to product list", "/en", null, "/en/products"], ["product list to cart", "/en/products", "customer", "/en/cart"], ["orders to profile", "/en/orders", "customer", "/en/profile"],
  ["seller dashboard to analytics", "/en/seller/dashboard", "seller", "/en/seller/analytics"], ["header search", "/en/orders", "customer", "/en/products?search=print"],
];
const profiles = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, cpu: 4, network: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 } },
};
const prototypes = {
  control: body => body,
  // A failed session check changes nothing while no access token exists: neither the page nor the
  // session number that running requests carry (session-storage.ts, invalidateSession).
  "keep-visitor": body => body.replace(/function (\w+)\((\w+)\)\{(for\(let (\w+) of\((\w+)=null,\w+\+=1,\w+\)\)\4\(\2\))\}/, 'function $1($2){if("logout"!==$2&&null===$5)return;$3}'),
  // Only skips the rebuild (auth-provider.tsx). Requests still running are then dropped and not repeated.
  "single-mount": body => body.replace(/(let (\w+)=[\w.]+\.getState\(\)\.isAuthenticated;.{0,400}?"logout-unconfirmed":null\),)(\w+\((\w+)=>\4\+1\)\})/, "$1$2&&$3"),
};
async function intercept(session, name) {
  const result = { changed: 0 };
  await session.route(/\/_next\/static\/chunks\/.*\.js/, async route => {
    const response = await route.fetch({ maxRetries: 3 });
    const body = await response.text();
    const next = prototypes[name](body);
    result.changed += next === body ? 0 : 1;
    await route.fulfill({ response, body: next });
  });
  return result;
}
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function observe(tables) {
  const lab = (window.lab = { lcp: 0, lcpElement: "", cls: 0, windows: [], shifts: [], tasks: [], rows: 0, rowsAt: 0 });
  if (tables) {
    // When the tables got their last row.
    new MutationObserver(() => { const rows = document.querySelectorAll("tbody tr").length; if (rows !== lab.rows) Object.assign(lab, { rows, rowsAt: performance.now() }); }).observe(document, { childList: true, subtree: true });
    // Production settings make the API write https into its links to the next page, and this stack has no TLS.
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url, ...more) { return open.call(this, method, String(url).replace(/^https:(?=\/\/127\.0\.0\.1:)/, "http:"), ...more); };
  }
  const on = (type, use) => new PerformanceObserver(list => list.getEntries().forEach(use)).observe({ type, buffered: true });
  on("largest-contentful-paint", e => { lab.lcp = e.startTime; lab.lcpElement = e.element ? `${e.element.tagName.toLowerCase()} ${e.element.textContent.trim().slice(0, 40)}` : ""; });
  // Cumulative layout shift is the largest burst: gaps below one second, five seconds at most.
  on("layout-shift", e => {
    if (e.hadRecentInput) return;
    const last = lab.windows[lab.windows.length - 1];
    if (last && e.startTime - last.end < 1000 && e.startTime - last.start < 5000) Object.assign(last, { end: e.startTime, value: last.value + e.value });
    else lab.windows.push({ start: e.startTime, end: e.startTime, value: e.value });
    lab.cls = Math.max(...lab.windows.map(w => w.value));
    const moved = (e.sources || []).map(({ node }) => (node && node.nodeType === 1 ? `${node.tagName.toLowerCase()} ${String(node.className).slice(0, 60)}` : "")).filter(Boolean).slice(0, 2);
    lab.shifts.push({ at: Math.round(e.startTime), value: Math.round(e.value * 1000) / 1000, moved });
  });
  on("longtask", e => lab.tasks.push([e.startTime, e.duration]));
}

// Settled: the API has answered, and for one second nothing was under way and the main thread responded.
// Playwright's "networkidle" ends too early on a slowed CPU, before the page asks for its data.
async function settle(page, requests, answered = true) {
  const limit = Date.now() + Number(option("limit", 90)) * 1000;
  let known = 0, quiet = 0;
  while (quiet < 4 && Date.now() < limit) {
    await page.waitForTimeout(250);
    await page.evaluate(() => 0);
    const all = [...requests.values()];
    quiet = all.length === known && (!answered || all.some(r => r.end && r.url.startsWith(api))) && !all.some(r => !r.end && !r.url.startsWith("data:")) ? quiet + 1 : 0;
    known = all.length;
  }
  return quiet >= 4;
}

function record(cdp) {
  const requests = new Map();
  const known = (e, more) => Object.assign(requests.get(e.requestId) || {}, more);
  const handlers = {
    "Network.requestWillBeSent": e => requests.set(e.requestId, { url: e.request.url, method: e.request.method, type: e.type, start: e.timestamp }),
    "Network.responseReceived": e => known(e, { status: e.response.status, type: e.type }),
    "Network.loadingFinished": e => known(e, { bytes: e.encodedDataLength, end: e.timestamp }),
    "Network.loadingFailed": e => known(e, { failed: e.errorText, end: e.timestamp }),
    "Network.dataReceived": e => { const r = requests.get(e.requestId); if (r) r.decoded = (r.decoded || 0) + e.dataLength; },
  };
  for (const [event, handler] of Object.entries(handlers)) cdp.on(event, handler);
  return { requests, stop: () => { for (const [event, handler] of Object.entries(handlers)) cdp.off(event, handler); } };
}
const sent = requests => [...requests.values()].filter(r => !r.url.startsWith("data:") && r.method !== "OPTIONS");
// The API has another origin, so the browser asks permission before each signed-in request to a new address.
const preflights = requests => [...requests.values()].filter(r => r.method === "OPTIONS").length;
const toApi = all => all.filter(r => r.url.startsWith(api) && !r.url.includes("/media/")).sort((a, b) => a.start - b.start);
const listed = (calls, first) => calls.map(r => ({ call: `${r.method} ${r.url.replace(api, "")}`, status: r.failed || r.status, start_ms: Math.round((r.start - first) * 1000), ms: r.end ? Math.round((r.end - r.start) * 1000) : null, bytes: r.bytes || 0 }));

// One click on a link of a loaded page, or one search in its header: what does the step ask for?
async function follow(page, cdp, href) {
  const { requests, stop } = record(cdp);
  const words = new URL(href, site).searchParams.get("search");
  if (words) await page.locator('form[role="search"] input[name="search"]').first().fill(words);
  await (words ? page.keyboard.press("Enter") : page.locator(`a[href="${href}"]:visible`).first().click());
  await page.waitForURL(site + href, { timeout: 60000 });
  const idle = await settle(page, requests, false);
  stop();
  const all = sent(requests), first = Math.min(...all.map(r => r.start)), calls = toApi(all);
  return { full_page_loads: all.filter(r => r.type === "Document").length, preflights: preflights(requests), requests: all.length, bytes: all.reduce((sum, r) => sum + (r.bytes || 0), 0), api_calls: listed(calls, first), api_finished_ms: calls.length ? Math.round((Math.max(...calls.map(r => r.end || r.start)) - first) * 1000) : 0, idle };
}

// The system ends a page that needs more memory than the browser may use. Calls to such a page may never answer.
const OUT_OF_MEMORY = Symbol("out of memory");
const ended = page => new Promise(resolve => page.once("crash", () => resolve(OUT_OF_MEMORY)));
const unlessEnded = (page, promise) => Promise.race([ended(page), promise.catch(error => { if (/crash/i.test(error.message)) return OUT_OF_MEMORY; throw error; })]);
const atMost = (ms, promise) => Promise.race([promise.catch(() => {}), new Promise(resolve => setTimeout(resolve, ms))]);

async function load(page, cdp, path, warm) {
  const { requests, stop } = record(cdp);
  const before = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]));
  const started = Date.now();
  const idle = await unlessEnded(page, page.goto(site + path, { waitUntil: "load", timeout: 90000 }).then(() => settle(page, requests)));
  if (idle === OUT_OF_MEMORY) {
    const all = sent(requests), first = Math.min(...all.map(r => r.start)), calls = toApi(all);
    return { out_of_memory_ms: Date.now() - started, preflights: preflights(requests), requests: all.length, api_finished_ms: Math.round((Math.max(...calls.map(r => r.end || r.start)) - first) * 1000), api_calls: listed(calls, first) };
  }
  const after = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m => [m.name, m.value]));
  stop();
  const lab = await page.evaluate(() => {
    const [nav] = performance.getEntriesByType("navigation");
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0;
    return { ...window.lab, fcp, ttfb: nav.responseStart, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, html: nav.decodedBodySize, title: document.title, direction: document.documentElement.dir, overflow: document.documentElement.scrollWidth - innerWidth, alerts: [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent.trim().slice(0, 80)).filter(Boolean), heading: document.querySelector("h1")?.textContent?.trim().slice(0, 60) || "" };
  });
  const all = sent(requests), first = Math.min(...all.map(r => r.start)), calls = toApi(all);
  const repeated = Object.entries(calls.reduce((n, r) => ({ ...n, [`${r.method} ${r.url.replace(api, "")}`]: (n[`${r.method} ${r.url.replace(api, "")}`] || 0) + 1 }), {})).filter(([, n]) => n > 1);
  const total = type => all.filter(r => r.type === type).reduce((sum, r) => ({ count: sum.count + 1, bytes: sum.bytes + (r.bytes || 0), decoded: sum.decoded + (r.decoded || 0) }), { count: 0, bytes: 0, decoded: 0 });
  // The main thread cost of this load only; metrics accumulate over the life of the page target.
  const spent = name => Math.round(((after[name] || 0) - (warm ? before[name] || 0 : 0)) * 1000);
  return {
    ttfb: lab.ttfb, fcp: lab.fcp, lcp: lab.lcp, lcp_element: lab.lcpElement, cls: lab.cls, shifts: lab.shifts.sort((a, b) => b.value - a.value).slice(0, 3), dcl: lab.dcl, load: lab.load,
    // Blocking part of every long task after the first paint, up to network idle.
    tbt: lab.tasks.filter(([start]) => start >= lab.fcp).reduce((sum, [, duration]) => sum + duration - 50, 0),
    longest_task: Math.max(0, ...lab.tasks.map(([, duration]) => duration)), script_ms: spent("ScriptDuration"), layout_ms: spent("LayoutDuration") + spent("RecalcStyleDuration"), task_ms: spent("TaskDuration"),
    requests: all.length, preflights: preflights(requests), bytes: all.reduce((sum, r) => sum + (r.bytes || 0), 0), html: total("Document"), js: total("Script"), css: total("Stylesheet"), fonts: total("Font"), images: total("Image"), data: total("Fetch"), xhr: total("XHR"),
    api_calls: listed(calls, first),
    api_finished_ms: calls.length ? Math.round((Math.max(...calls.map(r => r.end || r.start)) - first) * 1000) : 0,
    scripts: all.filter(r => r.type === "Script").sort((a, b) => (b.bytes || 0) - (a.bytes || 0)).slice(0, 12).map(r => ({ file: r.url.split("/").pop(), bytes: r.bytes || 0, start_ms: Math.round((r.start - first) * 1000) })),
    ...(rest.includes("--lists") ? { table_rows: lab.rows, table_complete_ms: Math.round(lab.rowsAt), dom_nodes: after.Nodes, heap_mb: Math.round(after.JSHeapUsedSize / 1e6) } : {}),
    repeated_calls: Object.fromEntries(repeated), idle, title: lab.title, heading: lab.heading, alerts: lab.alerts, direction: lab.direction, overflow_px: lab.overflow,
  };
}

const numeric = ["ttfb", "fcp", "lcp", "cls", "dcl", "load", "tbt", "longest_task", "script_ms", "layout_ms", "task_ms", "requests", "bytes", "api_finished_ms"];

async function open(browser, profile, actor) {
  const { cpu, network, ...context } = profiles[profile];
  const session = await browser.newContext(context);
  if (actor) await session.addCookies([{ name: "mallbyte_refresh", value: actors[actor].refresh, domain: "127.0.0.1", path: "/api/auth/", httpOnly: true, sameSite: "Lax" }]);
  await session.addInitScript(observe, rest.includes("--lists"));
  const prototype = option("prototype") ? await intercept(session, option("prototype")) : null;
  const page = await session.newPage();
  // Script errors, among them React's reports of a page that differs from the server's HTML.
  const errors = new Set();
  page.on("pageerror", error => errors.add(String(error).slice(0, 160)));
  page.on("console", message => { if (/hydrat|Minified React error/i.test(message.text())) errors.add(message.text().slice(0, 160)); });
  const cdp = await session.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Performance.enable");
  if (cpu) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  if (network) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...network });
  return { session, page, cdp, prototype, errors };
}

(async () => {
  let browser = await chromium.launch();
  console.log(`Chromium ${browser.version()}`);
  const report = [];
  try {
    for (const [name, path, actor, next] of rest.includes("--journeys") ? journeys : []) {
      const { session, page, cdp } = await open(browser, "desktop", actor);
      await load(page, cdp, path, false);
      const detail = await follow(page, cdp, next);
      await session.close();
      report.push({ profile: "desktop", name, path: next, actor: actor || "visitor", journey: true, detail });
      writeFileSync(resultFile, JSON.stringify(report, null, 1));
      console.log(`${name.padEnd(32)}full=${detail.full_page_loads} api=${detail.api_calls.length} apiEnd=${detail.api_finished_ms} req=${detail.requests} kB=${Math.round(detail.bytes / 1000)}`);
    }
    if (rest.includes("--journeys")) return;
    const orders = rest.includes("--lists") ? (await (await fetch(`${api}/api/orders/orders/`, { headers: { Authorization: `Bearer ${actors.customer.access}` } })).json()).results : [];
    const delivered = orders.find(order => order.status === "delivered")?.id;
    for (const profile of option("profile", "desktop,mobile").split(",")) {
      for (const [name, pattern, actor] of chosen) {
        const path = pattern.replace("{order}", delivered);
        const cold = [], warm = [], failures = new Set();
        let lost;
        for (let run = 0; run < Number(option("runs", 3)) && !lost; run += 1) {
          const { session, page, cdp, prototype, errors } = await open(browser, profile, actor);
          const result = await load(page, cdp, path, false);
          if (result.out_of_memory_ms) {
            lost = result;
            await atMost(5000, browser.close());
            browser = await chromium.launch();
            continue;
          }
          cold.push(result);
          if (!rest.includes("--lists")) warm.push(await load(page, cdp, path, true));
          if (prototype && option("prototype") !== "control" && !prototype.changed) throw new Error("The served build does not contain the code that this prototype changes.");
          await session.close();
          errors.forEach(error => failures.add(error));
        }
        if (lost) {
          report.push({ profile, name, path, actor: actor || "visitor", runs: cold.length + 1, detail: lost });
          writeFileSync(resultFile, JSON.stringify(report, null, 1));
          console.log(`${profile.padEnd(8)}${name.padEnd(28)}out of memory after ${Math.round(lost.out_of_memory_ms / 1000)} s, api=${lost.api_calls.length} apiEnd=${lost.api_finished_ms}`);
          continue;
        }
        const summary = runs => ({ ...Object.fromEntries(numeric.map(key => [key, Math.round(median(runs.map(r => r[key])) * 1000) / 1000])), lcp_range: [Math.min(...runs.map(r => r.lcp)), Math.max(...runs.map(r => r.lcp))].map(Math.round) });
        const last = cold[cold.length - 1];
        const row = { profile, name, path, actor: actor || "visitor", runs: cold.length, cold: summary(cold), ...(warm.length ? { warm: summary(warm) } : {}), script_errors: [...failures], detail: last };
        report.push(row);
        writeFileSync(resultFile, JSON.stringify(report, null, 1));
        const c = row.cold;
        console.log(`${profile.padEnd(8)}${name.padEnd(28)}ttfb=${Math.round(c.ttfb)} fcp=${Math.round(c.fcp)} lcp=${Math.round(c.lcp)} cls=${c.cls.toFixed(3)} tbt=${Math.round(c.tbt)} script=${c.script_ms} req=${c.requests} kB=${Math.round(c.bytes / 1000)} js=${Math.round(last.js.bytes / 1000)}/${Math.round(last.js.decoded / 1000)} html=${Math.round(last.html.bytes / 1000)}/${Math.round(last.html.decoded / 1000)} api=${last.api_calls.length} apiEnd=${c.api_finished_ms} ${warm.length ? `warmLcp=${Math.round(row.warm.lcp)}` : `rows=${last.table_rows} at=${last.table_complete_ms} nodes=${last.dom_nodes} heap=${last.heap_mb}MB idle=${last.idle}`} errors=${failures.size} alerts=${last.alerts.length} | ${last.heading}`);
      }
    }
  } finally {
    await atMost(5000, browser.close());
  }
})().then(() => process.exit(0), error => {
  console.error(error);
  process.exit(1);
});
