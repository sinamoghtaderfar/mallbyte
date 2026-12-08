"use client";

import { useTranslations } from "next-intl";

import { Button, buttonStyles } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Localized error boundary for page content; details stay in the server and browser logs. */
export default function LocaleError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors.boundary");
  return <main id="main-content" className="mb-container flex min-h-[60vh] flex-col items-start justify-center gap-4 py-16">
    <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("title")}</h1>
    <p className="max-w-xl text-muted">{t("description")}</p>
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => reset()}>{t("retry")}</Button>
      <Link href="/" className={buttonStyles({ variant: "secondary" })}>{t("home")}</Link>
    </div>
  </main>;
}
