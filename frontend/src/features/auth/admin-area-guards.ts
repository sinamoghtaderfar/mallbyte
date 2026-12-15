/**
 * The one declaration of which client guard protects each admin area (ARCH-014).
 * Guards only decide what the browser renders; every API behind these pages
 * enforces the same permissions on the server.
 */
export type AdminGuard = "superAdmin" | "observability" | "cms" | "platformAnalytics" | "admin";

/** First path segment under /admin -> guard. "" is the /admin control centre itself. */
export const ADMIN_AREA_GUARDS: Readonly<Record<string, AdminGuard>> = {
  "": "admin",
  orders: "admin",
  returns: "admin",
  shipments: "admin",
  inventory: "admin",
  sellers: "admin",
  categories: "admin",
  users: "admin",
  super: "superAdmin",
  observability: "observability",
  content: "cms",
  financial: "platformAnalytics",
  finance: "platformAnalytics",
  analytics: "platformAnalytics",
  monitoring: "platformAnalytics",
};

/** Unknown admin areas fall back to the general admin guard, never to no guard. */
export function adminGuardFor(pathname: string): AdminGuard {
  const [, root, area = ""] = pathname.split("/");
  if (root !== "admin") return "admin";
  return ADMIN_AREA_GUARDS[area] ?? "admin";
}
