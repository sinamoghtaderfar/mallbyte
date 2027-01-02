"use client";

import { Link } from "@/i18n/navigation";
import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useFrameVersion } from "@/components/layout/use-frame-state";
import { useAuthStore } from "@/features/auth/auth-store";
import { useFormat } from "@/i18n/use-format";

import { useCartStore } from "../cart-store";

export function CartLink() {
  const t = useTranslations("cart.link");
  const format = useFormat();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapped = useAuthStore((state) => state.isBootstrapped);

  const totalItems = useCartStore((state) => state.totalItems);
  const loadCart = useCartStore((state) => state.loadCart);
  const refreshCart = useCartStore((state) => state.refreshCart);
  const clearCartState = useCartStore((state) => state.clearCartState);
  const frameVersion = useFrameVersion();

  useEffect(() => {
    async function load() {
      if (!isBootstrapped) {
        return;
      }

      if (!isAuthenticated) {
        clearCartState();
        return;
      }

      try {
        await loadCart();
      } catch {
        /* Preserve the last known badge; the cart page exposes retries. */
      }
    }

    void load();
  }, [clearCartState, isAuthenticated, isBootstrapped, loadCart]);

  // The cart may have changed in another tab or on another device.
  useEffect(() => {
    if (!isBootstrapped || !isAuthenticated) return;
    function handleReturn() {
      if (document.visibilityState === "visible") void refreshCart();
    }
    if (frameVersion > 0) void refreshCart();
    document.addEventListener("visibilitychange", handleReturn);
    return () => document.removeEventListener("visibilitychange", handleReturn);
  }, [frameVersion, isAuthenticated, isBootstrapped, refreshCart]);

  return (
    <Link
      href="/cart"
      prefetch={false}
      className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-ink"
    >
      <ShoppingBag size={20} strokeWidth={1.7} aria-hidden="true" />
      <span className="sr-only xl:not-sr-only">{t("label")}</span>
      {totalItems > 0 ? (
        <span className="absolute end-0.5 top-0.5 flex min-w-[1.15rem] items-center justify-center rounded-full bg-brand px-1 text-[0.6875rem] font-semibold leading-[1.15rem] text-on-brand ring-2 ring-background xl:static xl:ring-0">
          {format.number(totalItems)}
        </span>
      ) : null}
    </Link>
  );
}
