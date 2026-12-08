import { useLocale, useTranslations } from "next-intl";

import { contentLanguageProps } from "@/i18n/content-language";
import { Link } from "@/i18n/navigation";
import type { ContentPage } from "../types";

export function PublicContentPage({ page }: { page: ContentPage }) {
  const t = useTranslations("storefront.contentPage");
  const tn = useTranslations("navigation");
  const typeKey = `types.${page.page_type}`;
  const typeLabel = t.has(typeKey as "types.about") ? t(typeKey as "types.about") : page.page_type;
  // Untranslated pages fall back to their original text, which keeps its own language and direction.
  const textLanguage = contentLanguageProps(page.content_language, useLocale());
  return <main className="min-h-[70vh] bg-background px-4 py-12 sm:py-16"><article className="mx-auto max-w-4xl rounded-3xl border border-slate-200 bg-surface px-6 py-10 shadow-sm sm:px-12 sm:py-14"><nav aria-label={tn("breadcrumb")} className="text-xs font-semibold uppercase tracking-[0.13em] text-cyan-700"><Link href="/" className="hover:underline">MallByte</Link> / {typeLabel}</nav><div {...textLanguage}><h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-950">{page.title}</h1>{page.excerpt && <p className="mt-6 text-lg leading-8 text-slate-600">{page.excerpt}</p>}<div className="mt-10 whitespace-pre-wrap break-words text-base leading-8 text-slate-700">{page.content}</div></div></article></main>;
}
