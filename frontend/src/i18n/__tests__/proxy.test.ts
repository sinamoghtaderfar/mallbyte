// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import proxy, { config } from "../../proxy";

const ORIGIN = "http://localhost:3000";

function request(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`${ORIGIN}${path}`, { headers: { "sec-fetch-dest": "document", ...headers } });
}

function redirectTarget(response: Response) {
  const location = response.headers.get("location");
  expect(location, "expected a redirect").toBeTruthy();
  const url = new URL(location!, ORIGIN);
  return { origin: url.origin, path: `${url.pathname}${url.search}` };
}

function localeCookies(response: Response) {
  return response.headers.getSetCookie().filter((cookie) => cookie.startsWith("NEXT_LOCALE="));
}

describe("locale proxy", () => {
  it("redirects unprefixed pages to the best Accept-Language match and keeps the query", () => {
    const response = proxy(request("/products?category=lamps&page=2", { "accept-language": "de-DE,de;q=0.9,en;q=0.5" }));
    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toEqual({ origin: ORIGIN, path: "/de/products?category=lamps&page=2" });
  });

  it("prefers an explicit choice stored in the cookie over the browser language", () => {
    const response = proxy(request("/orders/42", { "accept-language": "de", cookie: "NEXT_LOCALE=fa" }));
    expect(redirectTarget(response).path).toBe("/fa/orders/42");
  });

  it("ignores an unsupported cookie value", () => {
    const response = proxy(request("/cart", { "accept-language": "tr-TR", cookie: "NEXT_LOCALE=xx" }));
    expect(redirectTarget(response).path).toBe("/tr/cart");
  });

  it("falls back to English without any preference", () => {
    expect(redirectTarget(proxy(request("/"))).path).toBe("/en");
  });

  it("keeps sign-in return URLs and verification parameters intact", () => {
    const response = proxy(request("/auth?next=%2Forders%2F7&token=abc123", { "accept-language": "fa-IR,fa;q=0.9" }));
    expect(redirectTarget(response).path).toBe("/fa/auth?next=%2Forders%2F7&token=abc123");
  });

  it("serves prefixed pages directly and never replaces an explicit choice", () => {
    const response = proxy(request("/de/products/12", { cookie: "NEXT_LOCALE=fa", "accept-language": "fa" }));
    expect(response.headers.get("location")).toBeNull();
    expect(response.status).toBe(200);
    expect(localeCookies(response)).toEqual([]);
  });

  it("does not store a locale merely because a localized URL was opened", () => {
    expect(localeCookies(proxy(request("/tr", { "accept-language": "en" })))).toEqual([]);
  });

  it("stays on the same origin for protocol-relative looking paths", () => {
    const response = proxy(request("//evil.example/steal", { "accept-language": "en" }));
    expect(redirectTarget(response).origin).toBe(ORIGIN);
  });

  it("treats unsupported prefixes as ordinary paths", () => {
    expect(redirectTarget(proxy(request("/xx/products", { "accept-language": "en" }))).path).toBe("/en/xx/products");
  });

  it("excludes API, Next.js internals, health checks and files from locale handling", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    for (const path of ["/api/products/", "/_next/static/chunk.js", "/healthz", "/favicon.ico", "/media/a.webp", "/appearance-v1.js"]) {
      expect(matcher.test(path), path).toBe(false);
    }
    for (const path of ["/", "/products", "/fa/orders/12", "/seller/products/new"]) {
      expect(matcher.test(path), path).toBe(true);
    }
  });
});
