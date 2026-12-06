import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ContentBanner } from "@/features/content/types";
import { BannerGroup, BannerSlot } from "@/features/content/components/storefront-banners";
import { CmsFooter } from "@/features/content/components/cms-footer";
import { SiteHeader } from "./site-header";
import { ShellFrame } from "./shell-frame";
export function SiteShell({ children, promotions = false, globalBanners }: { children: ReactNode; promotions?: boolean; globalBanners?: ContentBanner[] }) {
  const t = useTranslations("navigation");
  return <div className="flex min-h-screen min-w-0 flex-col bg-background">
    <a href="#main-content" className="sr-only z-[100] rounded-xl bg-ink px-5 py-3 font-semibold text-on-action focus:not-sr-only focus:fixed focus:start-4 focus:top-3">{t("skipToContent")}</a>
    <SiteHeader />
    <div id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none"><ShellFrame>{promotions && (globalBanners ? <BannerGroup placement="global" banners={globalBanners} className="mb-container pt-4" /> : <BannerSlot placement="global" className="mb-container pt-4" />)}{children}</ShellFrame></div>
    <CmsFooter />
  </div>;
}
