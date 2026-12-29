import {
  Activity, BarChart3, BookOpen, Boxes, CircleDollarSign, ClipboardList, Crown, FileSearch, Gauge, HeartHandshake,
  LayoutDashboard, LineChart, Package, PackageCheck, PackagePlus, RotateCcw, Settings2, ShieldAlert, Store, Truck, Users, Warehouse, Workflow,
  type LucideIcon,
} from "lucide-react";
import type { Messages } from "next-intl";

type WorkspaceMessages = Messages["navigation"]["workspace"];
/** Message keys under `navigation.workspace.links`; labels are resolved where the link is rendered. */
export type WorkspaceLinkKey = keyof WorkspaceMessages["links"];
export type WorkspaceGroupKey = keyof WorkspaceMessages["groups"];
export type WorkspaceLink = { href: string; labelKey: WorkspaceLinkKey; icon: LucideIcon; exact?: boolean; superOnly?: boolean };
export type WorkspaceGroup = { labelKey: WorkspaceGroupKey; links: WorkspaceLink[] };

export const SELLER_NAV: WorkspaceGroup[] = [
  { labelKey: "store", links: [
    { href: "/seller/offboarding", labelKey: "accountStatus", icon: ClipboardList },
    { href: "/seller/dashboard", labelKey: "overview", icon: LayoutDashboard, exact: true },
    { href: "/seller/analytics", labelKey: "analytics", icon: BarChart3 },
    { href: "/seller/finance", labelKey: "finance", icon: CircleDollarSign },
  ] },
  { labelKey: "catalog", links: [
    { href: "/seller/products", labelKey: "products", icon: Package },
    { href: "/seller/products/new", labelKey: "addProduct", icon: PackagePlus, exact: true },
  ] },
  { labelKey: "fulfilment", links: [
    { href: "/seller/orders", labelKey: "orders", icon: ClipboardList },
    { href: "/seller/returns", labelKey: "returns", icon: RotateCcw },
  ] },
  { labelKey: "settings", links: [
    { href: "/seller/store", labelKey: "storeSettings", icon: Settings2 },
  ] },
];

export const ADMIN_NAV: WorkspaceGroup[] = [
  { labelKey: "operations", links: [
    { href: "/admin", labelKey: "controlCenter", icon: Gauge, exact: true },
    { href: "/admin/orders", labelKey: "orders", icon: ClipboardList },
    { href: "/admin/returns", labelKey: "returns", icon: PackageCheck },
    { href: "/admin/shipments", labelKey: "shipments", icon: Truck },
    { href: "/admin/inventory", labelKey: "inventory", icon: Boxes },
    { href: "/warehouse/transfers", labelKey: "stockTransfers", icon: Warehouse },
    { href: "/admin/sellers/offboarding", labelKey: "sellerOffboarding", icon: ClipboardList },
    { href: "/admin/sellers", labelKey: "sellers", icon: HeartHandshake },
    { href: "/admin/categories", labelKey: "productCategories", icon: Package },
    { href: "/support", labelKey: "support", icon: HeartHandshake },
  ] },
  { labelKey: "finance", links: [
    { href: "/admin/financial", labelKey: "financialOverview", icon: CircleDollarSign },
    { href: "/admin/analytics", labelKey: "cashFlowAnalytics", icon: LineChart },
    { href: "/admin/finance", labelKey: "reconciliation", icon: FileSearch },
    { href: "/admin/monitoring", labelKey: "auditMonitoring", icon: Activity },
  ] },
  { labelKey: "platform", links: [
    { href: "/admin/content", labelKey: "content", icon: BookOpen },
    { href: "/admin/observability", labelKey: "observability", icon: ShieldAlert, exact: true },
    { href: "/admin/observability/workflows", labelKey: "opsWorkflows", icon: Workflow },
    { href: "/admin/users", labelKey: "userManagement", icon: Users },
    { href: "/admin/super", labelKey: "superAdmin", icon: Crown, superOnly: true },
  ] },
];

const SELLER_PREFIXES = ["/seller/dashboard", "/seller/products", "/seller/orders", "/seller/returns", "/seller/store", "/seller/analytics", "/seller/finance"];
const ACCOUNT_PREFIXES = ["/profile", "/orders", "/wishlist", "/addresses", "/returns", "/notifications", "/support", "/recently-viewed"];

function under(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function workspaceFor(pathname: string): "seller" | "admin" | "account" | null {
  if (SELLER_PREFIXES.some((p) => under(pathname, p))) return "seller";
  if (under(pathname, "/admin") || under(pathname, "/warehouse")) return "admin";
  if (ACCOUNT_PREFIXES.some((p) => under(pathname, p))) return "account";
  return null;
}

/** Pages that show their content only after the session check, with or without a navigation of their own. */
export function waitsForSession(pathname: string) {
  return workspaceFor(pathname) !== null || ["/cart", "/checkout", "/seller"].some((p) => under(pathname, p));
}

/** The most specific matching link wins, so nested routes mark exactly one destination. */
export function activeWorkspaceHref(pathname: string, groups: WorkspaceGroup[]) {
  let best: string | null = null;
  for (const group of groups) for (const link of group.links) {
    const match = link.exact ? pathname === link.href : under(pathname, link.href);
    if (match && (!best || link.href.length > best.length)) best = link.href;
  }
  if (!best && pathname.startsWith("/admin/observability")) best = "/admin/observability";
  return best;
}

export { Store };
