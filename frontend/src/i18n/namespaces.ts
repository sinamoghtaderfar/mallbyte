/**
 * Translation namespaces, one JSON file per namespace and locale in `messages/<locale>/`.
 *
 * Pages receive one of two message bundles. Storefront, account and sign-in routes get the
 * public bundle; seller, operations and administrative routes also get the workspace bundle.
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
  "checkout",
  "orders",
  "payments",
  "shipping",
  "returns",
  "account",
  "notifications",
  "support",
  "sellerOnboarding",
  "rbac",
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

export const NAMESPACES = [...PUBLIC_NAMESPACES, ...WORKSPACE_ONLY_NAMESPACES] as const;

export type Namespace = (typeof NAMESPACES)[number];
export type MessageBundle = "public" | "workspace";

export const BUNDLE_NAMESPACES: Readonly<Record<MessageBundle, readonly Namespace[]>> = {
  public: PUBLIC_NAMESPACES,
  workspace: NAMESPACES,
};
