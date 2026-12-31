"use client";

/* eslint-disable @next/next/no-img-element */
import { bannerInk } from "../banner-colors";
import { ResponsiveImage } from "@/lib/media/responsive-image";
import { Link } from "@/i18n/navigation";
import { ArrowRight, ArrowUpRight, LifeBuoy, PackageCheck, RotateCcw, ShieldCheck, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Skeleton } from "@/components/ui/states";
import { buttonStyles } from "@/components/ui/button";
import { getProducts, getStorefrontCategories } from "@/features/products/api";
import { ProductCard, ProductCardSkeleton } from "@/features/products/components/product-card";
import type { ProductCategory, ProductListItem } from "@/features/products/types";
import { useFormat } from "@/i18n/use-format";
import { getImageUrl } from "@/lib/media/image-url";
import { fetchPublicHomepage } from "../api";
import { safeBannerLink, safeContentUrl } from "../safety";
import { BannerGroup, BannerPicture, colorIfHex } from "./storefront-banners";
import { CategoryArtwork } from "@/features/products/components/category-artwork";
import type { ContentAnnouncement, ContentBanner, HomepageContent } from "../types";

function external(href: string) { return href.startsWith("http"); }

/** Emphasis inside translated headings (`<em>…</em>` in the message). */
const em = (chunks: ReactNode) => <span className="italic">{chunks}</span>;

/** CMS banner titles are content: the first word stays upright, the rest is emphasized. */
function bannerHeading(title: string) {
  const [first, ...rest] = title.split(" ");
  return <>{first} <span className="italic">{rest.join(" ")}</span></>;
}

function AnnouncementStrip({ notices }: { notices: ContentAnnouncement[] }) {
  const t = useTranslations("storefront");
  if (!notices.length) return null;
  return <section aria-label={t("home.announcements")} className="border-b border-line">
    {notices.map((notice) => {
      const href = safeContentUrl(notice.link_url);
      const tone = notice.level === "danger" ? "bg-danger-soft text-danger" : notice.level === "warning" ? "bg-warning-soft text-warning" : notice.level === "success" ? "bg-success-soft text-success" : "bg-ink text-on-action";
      return <div key={notice.id} className={`px-4 py-2.5 text-center text-[0.8125rem] leading-5 ${tone}`}>
        <strong className="font-semibold">{notice.title}</strong><span className="mx-2 opacity-40" aria-hidden="true">·</span><span className="opacity-90">{notice.message}</span>
        {href && <Link href={href} className="ms-3 inline-flex items-center gap-1 font-medium underline underline-offset-4">{notice.link_text || t("learnMore")}<ArrowRight size={13} aria-hidden="true" /></Link>}
      </div>;
    })}
  </section>;
}

const highlights = ["checkout", "deliveries", "returns"] as const;

function Hero({ banner, loading, spotlight, categories }: { categories: boolean; banner: ContentBanner | null; loading: boolean; spotlight: ProductListItem[] }) {
  const t = useTranslations("storefront");
  const format = useFormat();
  const bannerTitle = banner?.title;
  const subtitle = banner?.subtitle ?? t("home.hero.subtitle");
  const href = banner ? (banner.is_clickable ? safeBannerLink(banner.link_url) : null) : "/products";
  const panel = colorIfHex(banner?.background_color, "var(--hero-panel)");
  return <section className="mb-container pt-4 sm:pt-10 lg:pt-12" data-placement="home_hero">
    <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-12">
      <div className="flex min-w-0 flex-col justify-center break-words py-4 lg:py-10" style={{ color: bannerInk(banner?.text_color, undefined, true) }}>
        <p className="mb-eyebrow flex items-center gap-2"><span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />{t("home.hero.eyebrow")}</p>
        <h1 className="mb-display mt-5 text-[clamp(2.75rem,12vw,3.25rem)] sm:text-[4.5rem] xl:text-[5.5rem]">{bannerTitle !== undefined && bannerTitle !== null ? bannerHeading(bannerTitle) : t.rich("home.hero.title", { em })}</h1>
        <p className="mt-6 max-w-lg text-[1.0625rem] leading-8">{subtitle}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {href && <Link href={href} target={external(href) ? "_blank" : undefined} rel={external(href) ? "noopener noreferrer" : undefined} className={buttonStyles({ size: "large", className: "rounded-full ps-7 pe-6" })}>{banner?.cta_text || t("home.hero.cta")}<ArrowRight size={18} aria-hidden="true" /></Link>}
          {categories && <Link href="#categories" className={buttonStyles({ variant: "secondary", size: "large", className: "rounded-full" })}>{t("home.hero.categories")}</Link>}
        </div>
        <dl className="mt-7 grid max-w-lg grid-cols-3 gap-3 border-t border-line pt-4 text-sm [overflow-wrap:anywhere] sm:gap-6">
          {highlights.map((key) => <div key={key}><dt className="font-semibold text-ink">{t(`home.hero.highlights.${key}.term`)}</dt><dd className="text-muted">{t(`home.hero.highlights.${key}.detail`)}</dd></div>)}
        </dl>
      </div>
      {banner ? <div className="relative isolate min-h-[22rem] overflow-hidden rounded-[1.75rem] sm:min-h-[30rem]" style={{ backgroundColor: panel }}>
        <div className="absolute inset-0 -z-10"><BannerPicture key={banner.id} banner={banner} eager /></div>
        {spotlight.length > 0 && <div className="absolute inset-x-4 bottom-4 hidden gap-2 sm:grid sm:start-auto sm:end-5 sm:bottom-5 sm:w-80">
          {spotlight.slice(0, 2).map((product) => {
            const img = getImageUrl(product.main_image);
            return <Link key={product.id} prefetch={false} href={`/products/${product.id}`} className="group flex items-center gap-3 rounded-2xl bg-raised/95 p-2.5 pe-4 shadow-lg backdrop-blur-md transition hover:bg-raised">
              <span className="size-14 shrink-0 overflow-hidden rounded-xl bg-sunken">{img && <ResponsiveImage variants={product.main_image_variants} sizes="56px" src={img} alt="" className="size-full object-cover" />}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-ink">{product.name}</span><span data-numeric className="text-sm text-muted">{format.amount(product.final_price || product.price)}</span></span>
              <ArrowUpRight size={16} className="shrink-0 text-slate-500 transition group-hover:text-ink" aria-hidden="true" />
            </Link>;
          })}
        </div>}
      </div> : loading ? (
        <Skeleton still className="min-h-56 rounded-3xl sm:min-h-96" />
      ) : spotlight.length > 0 && (
        <div className="grid min-w-0 auto-cols-fr grid-flow-col gap-3 self-center sm:gap-5">
          {spotlight.slice(0, 2).map((product, index) => {
            const src = getImageUrl(product.main_image);
            return <Link key={product.id} prefetch={false} href={`/products/${product.id}`}
              className={`group min-w-0 rounded-2xl border border-line bg-surface transition-colors hover:border-line-strong ${index ? "sm:mt-12" : "sm:mb-12"}`}>
              {src && <ResponsiveImage src={src} variants={product.main_image_variants} sizes="(max-width: 1023px) 48vw, 300px"
                width={480} height={600} alt="" className="aspect-[4/5] max-h-96 w-full rounded-t-2xl object-cover" />}
              <span className="flex items-center justify-between gap-1 p-3 sm:p-4">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink group-hover:underline">{product.name}</span>
                  <span data-numeric className="text-sm text-muted [overflow-wrap:anywhere]">{format.amount(product.final_price || product.price)}</span>
                </span>
                <ArrowUpRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
              </span>
            </Link>;
          })}
        </div>
      )}
    </div>
  </section>;
}

function SectionHeading({ eyebrow, title, action, id }: { eyebrow?: string; title: ReactNode; action?: ReactNode; id?: string }) {
  return <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div>{eyebrow && <p className="mb-eyebrow mb-3">{eyebrow}</p>}<h2 id={id} className="mb-display text-[2.25rem] text-ink sm:text-[2.75rem]">{title}</h2></div>
    {action}
  </div>;
}

function ViewAll({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink underline-offset-4 hover:underline">{children}<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" aria-hidden="true" /></Link>;
}

// Independent responses should only rebuild the shelf that changed.
const ProductRail = memo(function ProductRail({ feed, count = 4 }: { feed: Feed; count?: number }) {
  const { items: products, loading, failed } = feed;
  const t = useTranslations("storefront");
  if (failed) return <p role="status" className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">{t.rich("home.rail.unavailable", { link: (chunks) => <Link href="/products" className="font-medium text-ink underline underline-offset-4">{chunks}</Link> })}</p>;
  const grid = "mb-scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-4";
  const item = "w-[68%] shrink-0 snap-start sm:w-auto";
  if (loading) return <div className={grid} role="status"><span className="sr-only">{t("home.rail.loading")}</span>{Array.from({ length: count }, (_, i) => <div key={i} className={item}><ProductCardSkeleton /></div>)}</div>;
  if (!products.length) return null;
  return <div className={grid}>{products.slice(0, count).map((product) => <div key={product.id} className={item}><ProductCard product={product} /></div>)}</div>;
});

type Feed = { items: ProductListItem[]; loading: boolean; failed: boolean };
const emptyFeed: Feed = { items: [], loading: true, failed: false };

function useFeed(params: Parameters<typeof getProducts>[0], section?: RefObject<HTMLElement | null>): Feed {
  const [feed, setFeed] = useState<Feed>(emptyFeed);
  const key = JSON.stringify(params);
  useEffect(() => {
    const controller = new AbortController();
    const target = section?.current;
    let observer: IntersectionObserver | undefined;
    let started = false;

    function load() {
      if (started || controller.signal.aborted) return;
      started = true;
      observer?.disconnect();
      void getProducts(JSON.parse(key), controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) setFeed({ items: data.results, loading: false, failed: false });
        })
        .catch(() => {
          if (!controller.signal.aborted) setFeed({ items: [], loading: false, failed: true });
        });
    }

    // Only the two lower shelves are optional. Keep their headings and links
    // available from first paint, including for direct keyboard navigation.
    if (target && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load();
      }, { rootMargin: "240px 0px" });
      observer.observe(target);
      target.addEventListener("focusin", load);
    } else {
      // Skip a mount discarded by React before it can dispatch a network read.
      queueMicrotask(load);
    }
    return () => {
      controller.abort();
      observer?.disconnect();
      target?.removeEventListener("focusin", load);
    };
  }, [key, section]);
  return feed;
}

const features = [
  { key: "checkout", icon: ShieldCheck },
  { key: "tracking", icon: PackageCheck },
  { key: "returns", icon: RotateCcw },
  { key: "support", icon: LifeBuoy },
] as const;

export function StorefrontHome() {
  const t = useTranslations("storefront");
  const [data, setData] = useState<HomepageContent | null>(null);
  const [error, setError] = useState(false);
  const [categories, setCategories] = useState<ProductCategory[] | null>(null);
  const arrivalSection = useRef<HTMLElement>(null);
  const dealSection = useRef<HTMLElement>(null);
  const featured = useFeed({ is_featured: "true", page_size: "4" });
  const arrivals = useFeed({ ordering: "-created_at", page_size: "8" }, arrivalSection);
  const deals = useFeed({ has_discount: "true", page_size: "4" }, dealSection);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      void fetchPublicHomepage()
        .then((content) => { if (!signal.aborted) setData(content); })
        .catch(() => { if (!signal.aborted) setError(true); });
      void getStorefrontCategories(signal)
        .then((items) => { if (!signal.aborted) setCategories(items); })
        .catch(() => { if (!signal.aborted) setCategories([]); });
    });
    return () => controller.abort();
  }, []);
  const hero = data?.banners.find((b) => b.placement === "home_hero" && b.is_visible) ?? null;
  const notices = data?.announcements.filter((a) => a.is_visible) ?? [];
  const banners = data?.banners ?? [];
  const pages = data?.featured_pages.filter((p) => p.is_visible) ?? [];
  const faqs = data?.featured_faqs ?? [];
  const loadingContent = !data && !error;

  return <main className="pb-24">
    <AnnouncementStrip notices={notices} />
    <BannerGroup placement="global" banners={banners} className="mb-container pt-4" />
    {/* Without a banner the hero shows featured products, so its picture space waits for both answers. */}
    <Hero banner={hero} loading={loadingContent || featured.loading} spotlight={featured.items} categories={categories === null || categories.length > 0} />
    <BannerGroup placement="home_top" banners={banners} className="mb-container mt-10" />

    <section aria-label={t("home.features.label")} className="mb-container mt-16">
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        {features.map(({ key, icon: Icon }) => <li key={key} className="flex flex-col gap-3 bg-surface p-4 sm:flex-row sm:gap-4 sm:p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink" aria-hidden="true"><Icon size={19} strokeWidth={1.7} /></span>
          <div><p className="text-sm font-semibold text-ink">{t(`home.features.${key}.title`)}</p><p className="mt-1 hidden text-sm leading-6 text-muted sm:block">{t(`home.features.${key}.text`)}</p></div>
        </li>)}
      </ul>
    </section>

    {categories === null || categories.length > 0 ? <section aria-labelledby="categories" className="mb-container mt-24 scroll-mt-40">
      <SectionHeading eyebrow={t("home.categories.eyebrow")} title={t.rich("home.categories.title", { em })} id="categories" action={<ViewAll href="/products">{t("home.categories.action")}</ViewAll>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {categories === null
          ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} still className="aspect-[5/4] rounded-2xl" />)
          : categories.slice(0, 9).map((category, index, shown) => {
            const feature = index === 0 && (shown.length === 5 || shown.length === 9);
            return <Link key={category.id} href={`/products?category=${category.id}`} className={`group relative isolate flex aspect-[5/4] flex-col justify-end overflow-hidden rounded-2xl bg-sunken p-4 sm:p-5 ${feature ? "md:col-span-2 md:row-span-2 md:aspect-auto" : ""}`}>
              <CategoryArtwork image={category.image} variants={category.image_variants} />
              <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden="true" />
              <span className="flex items-end justify-between gap-2 text-white">
                <span className={`font-medium leading-tight tracking-tight ${feature ? "mb-display text-[2rem] sm:text-[2.5rem]" : "text-[0.9375rem] sm:text-base"}`}>{category.name}</span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur transition group-hover:bg-surface group-hover:text-ink" aria-hidden="true"><ArrowUpRight size={15} /></span>
              </span>
            </Link>;
          })}
      </div>
    </section> : null}

    {(featured.loading || featured.items.length > 0 || featured.failed) && <section aria-labelledby="featured-heading" className="mb-container mt-24">
      <SectionHeading eyebrow={t("home.featured.eyebrow")} title={t.rich("home.featured.title", { em })} id="featured-heading" action={<ViewAll href="/products">{t("home.featured.action")}</ViewAll>} />
      <ProductRail feed={featured} />
    </section>}

    <BannerGroup placement="home_middle" banners={banners} className="mb-container mt-24" />

    <section ref={arrivalSection} aria-labelledby="arrivals-heading" className="mb-container mt-24">
      <SectionHeading eyebrow={t("home.arrivals.eyebrow")} title={t.rich("home.arrivals.title", { em })} id="arrivals-heading" action={<ViewAll href="/products?ordering=-created_at">{t("home.arrivals.action")}</ViewAll>} />
      <ProductRail feed={arrivals} count={8} />
    </section>

    {(deals.loading || deals.items.length > 0) && !deals.failed && <section ref={dealSection} aria-labelledby="deals-heading" className="mt-24 bg-ember-50/70 py-20">
      <div className="mb-container">
        <SectionHeading eyebrow={t("home.deals.eyebrow")} title={t.rich("home.deals.title", { em })} id="deals-heading" action={<ViewAll href="/products?has_discount=true">{t("home.deals.action")}</ViewAll>} />
        <ProductRail feed={deals} />
      </div>
    </section>}

    <section className="mb-container mt-24">
      <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-editorial-ink px-6 py-14 text-white sm:px-12 sm:py-16 lg:flex lg:items-center lg:justify-between lg:gap-12">
        <div aria-hidden="true" className="absolute -end-24 -top-24 -z-10 size-96 rounded-full bg-brand/30 blur-3xl" />
        <div className="max-w-xl">
          <p className="mb-eyebrow text-editorial-muted">{t("home.sell.eyebrow")}</p>
          <h2 className="mb-display mt-4 text-[2.5rem] sm:text-[3.25rem]">{t.rich("home.sell.title", { em: (chunks) => <span className="italic text-editorial-accent">{chunks}</span> })}</h2>
          <p className="mt-4 text-[0.9375rem] leading-7 text-editorial-detail">{t("home.sell.description")}</p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3 lg:mt-0 lg:shrink-0">
          <Link href="/seller/apply" className={buttonStyles({ variant: "inverse", size: "large", className: "rounded-full" })}><Store size={18} aria-hidden="true" />{t("home.sell.apply")}</Link>
          <Link href="/faq" className={buttonStyles({ variant: "quiet", size: "large", className: "rounded-full text-white hover:bg-white/10 hover:text-white" })}>{t("home.help.action")}</Link>
        </div>
      </div>
    </section>

    {(pages.length > 0 || faqs.length > 0) && <section className="mb-container mt-24 grid gap-12 lg:grid-cols-[1fr_1.4fr]">
      {pages.length > 0 ? <div>
        <SectionHeading eyebrow={t("home.about.eyebrow")} title={t.rich("home.about.title", { em })} />
        <div className="space-y-3">{pages.map((p) => <Link href={`/pages/${encodeURIComponent(p.slug)}`} key={p.id} className="group flex items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-5 transition hover:border-line-strong hover:shadow-md"><span><span className="block font-semibold text-ink">{p.title}</span>{p.excerpt && <span className="mt-1 block text-sm leading-6 text-muted">{p.excerpt}</span>}</span><ArrowUpRight size={18} className="mt-0.5 shrink-0 text-slate-400 transition group-hover:text-ink" aria-hidden="true" /></Link>)}</div>
      </div> : <div />}
      {faqs.length > 0 && <div>
        <SectionHeading eyebrow={t("home.help.eyebrow")} title={t.rich("home.help.title", { em })} action={<ViewAll href="/faq">{t("home.help.action")}</ViewAll>} />
        <div className="divide-y divide-line border-y border-line">{faqs.slice(0, 5).map((f) => <details key={f.id} className="group py-1">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink [&::-webkit-details-marker]:hidden">{f.question}<span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line text-lg leading-none text-slate-500 transition group-open:rotate-45" aria-hidden="true">+</span></summary>
          <p className="pb-5 pe-10 text-sm leading-7 whitespace-pre-line text-slate-600">{f.answer}</p>
        </details>)}</div>
      </div>}
    </section>}

    {error && <p role="status" className="mb-container mt-10 text-center text-xs text-slate-500">{t("home.extrasUnavailable")}</p>}
  </main>;
}
