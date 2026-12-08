import { getTranslations } from "next-intl/server";

import { SiteShell } from "@/components/layout/site-shell";
import { buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Localized 404 for every route below `/[locale]`, including unknown paths (`[...rest]`). */
export default async function LocaleNotFound() {
  const t = await getTranslations("errors.notFound");
  return <SiteShell>
    <section className="mb-container flex min-h-[50vh] flex-col items-start justify-center gap-4 py-16">
      <p className="mb-eyebrow">{t("eyebrow")}</p>
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("title")}</h1>
      <p className="max-w-xl text-muted">{t("description")}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className={buttonStyles({ variant: "primary" })}>{t("home")}</Link>
        <Link href="/products" className={buttonStyles({ variant: "secondary" })}>{t("products")}</Link>
      </div>
    </section>
  </SiteShell>;
}
