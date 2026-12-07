import type { Messages } from "next-intl";

import { createTranslationClient, type TranslationClient } from "./api";

/** Field labels are `translations.fields.<label>` messages. */
export type TranslationFieldLabel = keyof Messages["translations"]["fields"];

export type TranslationField<F extends string = string> = {
  name: F;
  label: TranslationFieldLabel;
  /** Multi-line plain text (textarea). */
  multiline?: boolean;
  rows?: number;
  /** Always needed before publishing. */
  required?: boolean;
  /** Never needed before publishing, even when the original text has a value. */
  optional?: boolean;
  maxLength?: number;
};

export type TranslatableResource<F extends string = string> = {
  client: TranslationClient<F>;
  fields: readonly TranslationField<F>[];
};

/*
 * Translatable fields per record type, mirroring the backend translation tables
 * (`TRANSLATED_FIELDS`, `REQUIRED_FIELDS`, `OPTIONAL_FIELDS` and column lengths). Publishing
 * needs every required field and every field whose original text is not empty, except
 * optional ones; the API enforces this and reports missing fields by name.
 */
const PRODUCT_FIELDS = [
  { name: "name", label: "name", required: true, maxLength: 255 },
  { name: "short_description", label: "shortDescription", multiline: true, rows: 2, maxLength: 500 },
  { name: "description", label: "description", multiline: true, rows: 6, required: true },
  { name: "meta_title", label: "metaTitle", maxLength: 200 },
  { name: "meta_description", label: "metaDescription", multiline: true, rows: 3, maxLength: 500 },
] as const satisfies readonly TranslationField[];

const CATEGORY_FIELDS = [
  { name: "name", label: "name", required: true, maxLength: 100 },
  { name: "description", label: "description", multiline: true, rows: 3 },
] as const satisfies readonly TranslationField[];

const BRAND_FIELDS = [
  { name: "name", label: "name", optional: true, maxLength: 100 },
  { name: "description", label: "description", multiline: true, rows: 3 },
] as const satisfies readonly TranslationField[];

const SELLER_STORE_FIELDS = [
  { name: "description", label: "description", multiline: true, rows: 4, required: true, maxLength: 500 },
] as const satisfies readonly TranslationField[];

export const CMS_TRANSLATION_FIELDS = {
  pages: [
    { name: "title", label: "title", required: true, maxLength: 255 },
    { name: "excerpt", label: "excerpt", multiline: true, rows: 3 },
    { name: "content", label: "content", multiline: true, rows: 10, required: true },
    { name: "meta_title", label: "metaTitle", maxLength: 255 },
    { name: "meta_description", label: "metaDescription", multiline: true, rows: 3, maxLength: 500 },
    { name: "meta_keywords", label: "metaKeywords", optional: true, maxLength: 500 },
  ],
  banners: [
    { name: "title", label: "title", required: true, maxLength: 255 },
    { name: "subtitle", label: "subtitle", multiline: true, rows: 3 },
    { name: "cta_text", label: "ctaText", maxLength: 100 },
  ],
  "faq-categories": [
    { name: "name", label: "name", required: true, maxLength: 120 },
    { name: "description", label: "description", multiline: true, rows: 3 },
  ],
  faqs: [
    { name: "question", label: "question", required: true, maxLength: 255 },
    { name: "answer", label: "answer", multiline: true, rows: 6, required: true },
  ],
  announcements: [
    { name: "title", label: "title", required: true, maxLength: 255 },
    { name: "message", label: "message", multiline: true, rows: 4, required: true },
    { name: "link_text", label: "linkText", maxLength: 100 },
  ],
  "navigation-items": [
    { name: "label", label: "label", required: true, maxLength: 120 },
  ],
} as const satisfies Record<string, readonly TranslationField[]>;

export type CmsTranslatableResource = keyof typeof CMS_TRANSLATION_FIELDS;

export function isCmsTranslatable(resource: string): resource is CmsTranslatableResource {
  return Object.hasOwn(CMS_TRANSLATION_FIELDS, resource);
}

type FieldName<T extends readonly TranslationField[]> = T[number]["name"];

// One resource object per URL, so components can create it during render without memoizing.
const cache = new Map<string, TranslatableResource>();

function resource<const T extends readonly TranslationField[]>(base: string, fields: T): TranslatableResource<FieldName<T>> {
  let found = cache.get(base);
  if (!found) {
    found = { client: createTranslationClient(base, fields.map((field) => field.name)), fields };
    cache.set(base, found);
  }
  return found as TranslatableResource<FieldName<T>>;
}

const id = (value: number | string) => encodeURIComponent(String(value));

export const translatable = {
  product: (productId: number | string) => resource(`/api/products/products/${id(productId)}`, PRODUCT_FIELDS),
  category: (categoryId: number | string) => resource(`/api/products/categories/${id(categoryId)}`, CATEGORY_FIELDS),
  /** API only for now: there is no brand editor in the interface. */
  brand: (brandId: number | string) => resource(`/api/products/brands/${id(brandId)}`, BRAND_FIELDS),
  /** The signed-in seller's own store. */
  sellerStore: () => resource("/api/auth/seller/store", SELLER_STORE_FIELDS),
  /** CMS records are addressed by numeric id, also where the editor routes pages by slug. */
  cms: (kind: CmsTranslatableResource, recordId: number | string) =>
    resource(`/api/content/${kind}/${id(recordId)}`, CMS_TRANSLATION_FIELDS[kind] as readonly TranslationField[]),
};
