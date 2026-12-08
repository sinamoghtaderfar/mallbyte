import type { ReactNode } from "react";

/**
 * Keeps a technical value (order number, SKU, UUID, email, phone number, tracking code,
 * security code) left to right and isolated from surrounding Persian text. Values keep Latin
 * digits so they stay unambiguous when read aloud or copied.
 */
export function Ltr({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <bdi dir="ltr" translate="no" className={className || undefined}>{children}</bdi>;
}

/**
 * Marketplace or user-generated text in its own language. Browsers then pick the right font,
 * hyphenation and screen-reader voice, and `dir="auto"` follows the text's first strong character.
 */
export function ContentText({ lang, children, className = "", as: Tag = "span" }: {
  lang?: string | null; children: ReactNode; className?: string; as?: "span" | "p" | "div" | "h1" | "h2" | "h3";
}) {
  return <Tag lang={lang || undefined} dir="auto" className={className || undefined}>{children}</Tag>;
}
