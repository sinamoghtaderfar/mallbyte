const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  });
  try {
    for (const width of [390, 820, 1440])
      for (const path of [
        "/",
        "/products",
        "/products?category=1",
        "/products?search=acer",
        "/products/1",
        "/cart",
        "/checkout",
        "/admin/super",
        "/seller/store",
      ]) {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
        });
        await page.addInitScript(() => {
          window.vitals = { lcp: 0, cls: 0 };
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) window.vitals.lcp = e.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((l) => {
            for (const e of l.getEntries())
              if (!e.hadRecentInput) window.vitals.cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Network.enable");
        let ids = new Set(),
          bytes = 0;
        cdp.on("Network.responseReceived", (e) => {
          if (e.type === "Image") ids.add(e.requestId);
        });
        cdp.on("Network.loadingFinished", (e) => {
          if (ids.has(e.requestId)) bytes += e.encodedDataLength;
        });
        for (const cache of ["cold", "warm"]) {
          ids.clear();
          bytes = 0;
          await page.goto("http://127.0.0.1:51933" + path, {
            waitUntil: "networkidle",
          });
          await page.waitForTimeout(200);
          const data = await page.evaluate(() => ({
            ...window.vitals,
            images: [...document.images]
              .filter((i) => i.complete && i.naturalWidth)
              .map((i) => [i.currentSrc.split("/").pop(), i.naturalWidth]),
          }));
          console.log(
            JSON.stringify({
              width,
              path,
              cache,
              requests: ids.size,
              bytes,
              ...data,
            }),
          );
        }
        await page.close();
      }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
