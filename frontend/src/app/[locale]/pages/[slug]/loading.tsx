import { useTranslations } from "next-intl";

export default function CmsPageLoading() {
  const t = useTranslations("storefront.contentPage");
  return <p role="status" className="mx-auto max-w-5xl px-4 py-20 text-sm text-slate-600">{t("loading")}</p>;
}
