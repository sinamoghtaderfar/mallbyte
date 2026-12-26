import type { Page, Route } from "@playwright/test";
import { adminUser, fulfillJson, installApiMocks } from "./mock-api";

const NOW = "2026-11-18T10:24:00Z";

export const customer = { ...adminUser, id: 7, email: "customer@example.test", full_name: "Casey Customer", is_staff: false, is_superuser: false };
export const seller = { ...customer, id: 8, email: "seller@example.test", full_name: "Sasha Seller", is_seller: true };
const store = {
  id: 3, user: seller, store_name: "Paper and Pine", store_slug: "paper-and-pine", logo: null, banner: null, description: "Small prints and stationery.",
  status: "approved", verified_at: NOW, business_phone: "+982100000000", business_email: "store@example.test", website: "", commission_rate: "10.00",
  total_sales: "125400000", total_orders: 412, balance: "18750000", applied_at: NOW, created_at: NOW,
};
export const cart = {
  id: 1, user: customer.id, total_items: 6, subtotal: "600", created_at: NOW, updated_at: NOW,
  items: Array.from({ length: 6 }, (_, n) => ({
    id: n + 1, product: n + 1, product_name: `Valley postcard ${n + 1}`, product_sku: `PRINT-${n + 1}`, product_price: "100", product_image: null, product_image_fallbacks: [],
    available_stock: 5, quantity: 1, unit_price: "100", total_price: "100",
  })),
};
const paged = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results });
const orders = paged(Array.from({ length: 20 }, (_, n) => ({
  id: n + 1, order_number: `ORD-${n + 1}`, status: "delivered", status_display: "Delivered", payment_status: "paid", payment_status_display: "Paid", items_count: 2, total_amount: "200", created_at: NOW,
})));
const address = {
  id: 5, user: customer.id, title: "Home", province: "Tehran", city: "Tehran", street: "Street 1", alley: "", building_number: "1", floor: "", unit: "", postal_code: "1234567890",
  receiver_name: customer.full_name, receiver_phone: "+989120000000", is_default: true, created_at: NOW, updated_at: NOW,
};

export type Answers = Record<string, (route: Route) => Promise<void>>;

/** Every answer takes a moment, like on a slow network, so each waiting state is really painted. */
export const later = (body: unknown, status = 200, ms = 250) => async (route: Route) => {
  await new Promise((resolve) => setTimeout(resolve, ms));
  await fulfillJson(route, body, status);
};

/** Signs one user in, or nobody, and answers what the header, the footer and the private pages ask for. */
export async function openShopAs(page: Page, user: typeof customer | null, more: Answers = {}) {
  await installApiMocks(page, {
    "/api/auth/token/refresh/": user ? later({ access: "browser-test-access" }) : later({ detail: "No session" }, 401),
    "/api/auth/profile/": later({ user }),
    "/api/rbac/my-permissions/": later({ user_id: user?.id, email: user?.email, permissions: ["view_platform_analytics", "view_content_drafts"], permissions_count: 2 }),
    "/api/notifications/unread-count/": later({ unread_count: 2 }),
    "/api/notifications/preferences/": later({ id: 1, user: user?.email, muted_notification_types: [], muted_channels: [], email_enabled: true, sms_enabled: false, push_enabled: false, in_app_enabled: true, created_at: NOW, updated_at: NOW }),
    "/api/content/navigation/": later([]),
    "/api/content/banners/storefront/": later([]),
    "/api/orders/cart/": later(cart),
    "/api/orders/orders/": later(orders),
    "/api/auth/addresses/": later(paged([address])),
    "/api/auth/seller/dashboard/": later(store),
    "/api/auth/seller/status/": user?.is_seller ? later(store) : later({ detail: "No application" }, 404),
    "/api/analytics/dashboard/": later({ orders: { total_orders: 5821 }, products: {}, customers: {} }),
    "/api/analytics/timeseries/": later({}),
    "/api/auth/admin/sellers/pending/": later(paged([])),
    "/api/returns/requests/": later(paged([])),
    ...more,
  });
}
