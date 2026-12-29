"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { Bell, Clock3, Heart, LifeBuoy, MapPin, Package, RotateCcw, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuthStore } from "@/features/auth/auth-store";
import { useCurrentLink } from "./use-current-link";
import { NavigationPlaceholder } from "./navigation-placeholder";

const links = [
  ["/profile", "overview", UserRound], ["/orders", "orders", Package], ["/wishlist", "wishlist", Heart],
  ["/addresses", "addresses", MapPin], ["/returns", "returns", RotateCcw], ["/notifications", "notifications", Bell],
  ["/support", "support", LifeBuoy], ["/recently-viewed", "recentlyViewed", Clock3],
] as const;

/** Links of the account area. While the session is checked their place stays empty. */
export function AccountNavigation() {
  const t = useTranslations("navigation.account");
  const pathname = usePathname();
  const authenticated = useAuthStore((s) => s.isAuthenticated);
  const checking = useAuthStore((s) => !s.isBootstrapped);
  const user = useAuthStore((s) => s.user);
  const rail = useCurrentLink(authenticated ? pathname : undefined);
  if (!(authenticated || checking) || !links.some(([href]) => pathname === href || pathname.startsWith(`${href}/`))) return null;
  const place = "border-b border-line bg-surface lg:sticky lg:top-[7.25rem] lg:my-10 lg:self-start lg:border-0 lg:bg-transparent";
  if (!authenticated) return <aside aria-hidden="true" className={place}><NavigationPlaceholder /></aside>;
  return <aside aria-label={t("heading")} className={place}>
    {user && <div className="hidden px-3 pb-5 lg:block">
      <p className="mb-eyebrow">{t("heading")}</p>
      <p className="mt-1 truncate text-base font-semibold tracking-tight text-ink">{user.full_name || user.email}</p>
    </div>}
    <nav ref={rail} aria-label={t("landmark")} className="mb-scrollbar-none mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-4 py-2.5 sm:px-6 lg:flex-col lg:overflow-visible lg:p-0">
      {links.map(([href, labelKey, Icon]) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return <Link key={href} href={href} aria-current={active ? "page" : undefined}
          className={`group inline-flex min-h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full px-3.5 text-sm transition-colors lg:min-h-10 lg:rounded-lg lg:px-3 ${active ? "bg-ink font-medium text-on-action" : "text-slate-600 hover:bg-slate-100 hover:text-ink"}`}>
          <Icon size={16} strokeWidth={1.8} className={active ? "" : "text-slate-500 group-hover:text-ink"} aria-hidden="true" />{t(`links.${labelKey}`)}</Link>;
      })}
    </nav>
  </aside>;
}
