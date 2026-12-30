/**
 * Translation namespaces, one JSON file per namespace and locale in `messages/<locale>/`.
 *
 * Public routes receive the storefront bundle. Nested layouts provide a complete
 * customer or workspace bundle where personal or staff features are mounted.
 * `src/i18n/__tests__/route-namespaces.test.ts` walks each route's import graph and fails when
 * a route uses a namespace its bundle does not provide.
 */
export const PUBLIC_NAMESPACES = [
  "common",
  "navigation",
  "errors",
  "validation",
  "authentication",
  "storefront",
  "products",
  "reviews",
  "cart",
  "rbac",
  "account",
  "notifications",
] as const;

export const CUSTOMER_NAMESPACES = [
  ...PUBLIC_NAMESPACES,
  "checkout",
  "orders",
  "payments",
  "shipping",
  "returns",
  "support",
  "sellerOnboarding",
] as const;

export const WORKSPACE_ONLY_NAMESPACES = [
  "seller",
  "sellerProducts",
  "sellerOrders",
  "sellerReturns",
  "inventory",
  "finance",
  "analytics",
  "admin",
  "adminSellers",
  "fulfillment",
  "superAdmin",
  "cms",
  "observability",
  "translations",
] as const;

export const NAMESPACES = [...CUSTOMER_NAMESPACES, ...WORKSPACE_ONLY_NAMESPACES] as const;

export type Namespace = (typeof NAMESPACES)[number];
export type MessageBundle = "public" | "customer" | "workspace";

export const BUNDLE_NAMESPACES: Readonly<Record<MessageBundle, readonly Namespace[]>> = {
  public: PUBLIC_NAMESPACES,
  customer: CUSTOMER_NAMESPACES,
  workspace: NAMESPACES,
};
