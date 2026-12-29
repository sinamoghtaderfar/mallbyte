import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CmsFooter } from "@/features/content/components/cms-footer";
import { SiteHeader } from "./site-header";
import { ShellFrame } from "./shell-frame";

/**
 * Header, menus and footer. Render it once per area, in the area's layout: it then stays in place
 * while pages change. A page without such a layout renders its own.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const t = useTranslations("navigation");
  return <div className="flex min-h-screen min-w-0 flex-col bg-background">
    <a href="#main-content" className="sr-only z-[100] rounded-xl bg-ink px-5 py-3 font-semibold text-on-action focus:not-sr-only focus:fixed focus:start-4 focus:top-3">{t("skipToContent")}</a>
    <SiteHeader />
    <div id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none"><ShellFrame>{children}</ShellFrame></div>
    <CmsFooter />
  </div>;
}
