import type { MetadataRoute } from "next";

import { siteOrigin } from "@/i18n/seo";

/** Personal and workspace areas, with or without a locale prefix. Their pages are also noindex. */
const PRIVATE_SECTIONS = [
  "admin", "seller", "warehouse", "auth", "cart", "checkout", "orders", "profile", "addresses",
  "wishlist", "notifications", "recently-viewed", "support", "returns",
];

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: PRIVATE_SECTIONS.flatMap((section) => [`/${section}`, `/*/${section}`]),
    },
    sitemap: new URL("/sitemap.xml", origin).href,
  };
}
