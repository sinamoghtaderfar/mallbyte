import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

type AccessDeniedProps = {
  title?: string;
  description?: string;
};

export function AccessDenied({ title, description }: AccessDeniedProps) {
  const t = useTranslations("authentication.accessDenied");
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-10">
      <div className="rounded-3xl border border-slate-200 bg-surface p-5 sm:p-8 text-center shadow-sm">
        <p className="mb-eyebrow">
          {t("eyebrow")}
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-950">{title ?? t("title")}</h1>
        <p className="mt-3 text-sm text-slate-600">{description ?? t("description")}</p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="mb-btn mb-btn-primary"
          >
            {t("home")}
          </Link>
          <Link
            href="/profile"
            className="mb-btn mb-btn-secondary"
          >
            {t("profile")}
          </Link>
        </div>
      </div>
    </main>
  );
}
