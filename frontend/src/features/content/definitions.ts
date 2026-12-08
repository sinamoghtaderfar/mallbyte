import type { Messages, useTranslations } from "next-intl";

import { humanize } from "@/components/ui/badge";

import type { CmsRecord, CmsResource } from "./types";

/*
 * Field and column labels are message keys in the `cms` namespace, resolved where they are
 * rendered: `fields.<label>`, `fieldHelp.<help>`, `columns.<column>` and `resources.<resource>.*`.
 * Select choices stay canonical API values and are labelled through `choices.<field>.<value>`.
 */
type CmsMessages = Messages["cms"];
export type FieldLabelKey = keyof CmsMessages["fields"];
export type FieldHelpKey = keyof CmsMessages["fieldHelp"];
export type CmsColumn = keyof CmsMessages["columns"];

export type FieldType = "text" | "textarea" | "select" | "number" | "boolean" | "datetime" | "image" | "relation" | "color" | "catalog-target";
export type Field = {
  name: string; label: FieldLabelKey; type: FieldType; required?: boolean;
  choices?: readonly string[]; relation?: CmsResource; help?: FieldHelpKey;
};
export type ResourceDefinition = {
  columns: readonly CmsColumn[]; fields: Field[]; publishable?: boolean;
  routeKey: (row: CmsRecord) => number | string;
};
const primaryKey = (r: CmsRecord) => r.id;
const slugKey = (r: CmsRecord) => String(r.slug ?? r.id);
const orderField: Field = { name: "order", label: "displayOrder", type: "number" };
const activeField: Field = { name: "is_active", label: "activeRequiresPublishing", type: "boolean" };
const schedule: Field[] = [
  { name: "starts_at", label: "visibleFrom", type: "datetime" },
  { name: "ends_at", label: "visibleUntil", type: "datetime" },
];
export const CMS_RESOURCES: Record<CmsResource, ResourceDefinition> = {
  pages: {
    columns: ["title", "page_type", "status", "is_visible", "updated_at"], publishable: true, routeKey: slugKey,
    fields: [
      { name: "title", label: "pageTitle", type: "text", required: true },
      { name: "slug", label: "slug", type: "text" },
      { name: "page_type", label: "pageType", type: "select", choices: ["about", "terms", "privacy", "help", "landing", "custom"] },
      { name: "excerpt", label: "excerpt", type: "textarea" },
      { name: "content", label: "pageContent", type: "textarea", required: true, help: "plainTextContent" },
      { name: "is_featured", label: "featuredOnHomepage", type: "boolean" },
      orderField, ...schedule,
      { name: "meta_title", label: "seoTitle", type: "text" },
      { name: "meta_description", label: "seoDescription", type: "textarea" },
      { name: "meta_keywords", label: "seoKeywords", type: "text" },
    ],
  },
  banners: {
    columns: ["title", "placement", "status", "is_visible", "updated_at"], publishable: true, routeKey: primaryKey,
    fields: [
      { name: "title", label: "title", type: "text", required: true },
      { name: "subtitle", label: "subtitle", type: "textarea" },
      { name: "image", label: "desktopImage", type: "image", help: "bannerImage" },
      { name: "mobile_image", label: "mobileImage", type: "image" },
      { name: "placement", label: "placement", type: "select", choices: ["home_hero", "home_top", "home_middle", "category_top", "product_detail", "checkout", "global"] },
      { name: "category", label: "targetCategory", type: "catalog-target", help: "targetCategory" },
      { name: "product", label: "targetProduct", type: "catalog-target", help: "targetProduct" },
      { name: "cta_text", label: "buttonLabel", type: "text" },
      { name: "link_url", label: "buttonLink", type: "text", help: "bannerLink" },
      { name: "background_color", label: "backgroundColor", type: "color" },
      { name: "text_color", label: "textColor", type: "color" },
      { name: "is_clickable", label: "clickable", type: "boolean" }, orderField, ...schedule,
    ],
  },
  "faq-categories": {
    columns: ["name", "slug", "is_active", "order"], routeKey: slugKey,
    fields: [
      { name: "name", label: "categoryName", type: "text", required: true },
      { name: "description", label: "description", type: "textarea" }, activeField, orderField,
    ],
  },
  faqs: {
    columns: ["question", "category_name", "is_active", "is_featured", "order"], routeKey: primaryKey,
    fields: [
      { name: "category", label: "category", type: "relation", relation: "faq-categories", required: true },
      { name: "question", label: "question", type: "text", required: true },
      { name: "answer", label: "answer", type: "textarea", required: true },
      activeField,
      { name: "is_featured", label: "featuredOnHomepage", type: "boolean" }, orderField,
    ],
  },
  announcements: {
    columns: ["title", "placement", "level", "status", "is_visible"], publishable: true, routeKey: primaryKey,
    fields: [
      { name: "title", label: "title", type: "text", required: true },
      { name: "message", label: "message", type: "textarea", required: true },
      { name: "level", label: "style", type: "select", choices: ["info", "success", "warning", "danger"] },
      { name: "placement", label: "placement", type: "select", choices: ["global", "home", "product", "checkout", "account"] },
      { name: "link_text", label: "linkLabel", type: "text" },
      { name: "link_url", label: "linkUrl", type: "text" },
      { name: "is_dismissible", label: "dismissible", type: "boolean" }, orderField, ...schedule,
    ],
  },
  navigation: {
    columns: ["name", "slug", "placement", "is_active", "order"], routeKey: slugKey,
    fields: [
      { name: "name", label: "menuName", type: "text", required: true },
      { name: "placement", label: "placement", type: "select", choices: ["header", "footer", "mobile", "help", "account"] },
      activeField, orderField,
    ],
  },
  "navigation-items": {
    columns: ["label", "menu", "parent", "page_title", "is_active"], routeKey: primaryKey,
    fields: [
      { name: "menu", label: "menu", type: "relation", relation: "navigation", required: true },
      { name: "parent", label: "parent", type: "relation", relation: "navigation-items" },
      { name: "label", label: "label", type: "text", required: true },
      { name: "link_url", label: "linkUrlOverride", type: "text" },
      { name: "page", label: "internalPage", type: "relation", relation: "pages" },
      { name: "icon", label: "iconName", type: "text" },
      activeField,
      { name: "requires_auth", label: "requiresSignIn", type: "boolean" },
      { name: "open_in_new_tab", label: "openInNewTab", type: "boolean" }, orderField,
    ],
  },
};
export const RESOURCE_ORDER: CmsResource[] = ["pages", "banners", "faq-categories", "faqs", "announcements", "navigation", "navigation-items"];
/** Fields whose canonical values are labelled through `cms.choices.<field>.<value>`. */
export const CHOICE_FIELDS = ["page_type", "placement", "level"] as const;
export type ChoiceField = (typeof CHOICE_FIELDS)[number];
export function isChoiceField(name: string): name is ChoiceField {
  return (CHOICE_FIELDS as readonly string[]).includes(name);
}
export type CmsTranslator = ReturnType<typeof useTranslations<"cms">>;
/** Label for a canonical choice value; unknown values are humanized, never hidden. */
export function choiceLabel(t: CmsTranslator, field: ChoiceField, value: string): string {
  const key = `choices.${field}.${value}` as "choices.level.info";
  return t.has(key) ? t(key) : humanize(value);
}
/** Editor-entered label of a record (content, never translated); the ID is the last resort. */
export function recordLabel(resource: CmsResource, row: CmsRecord): string {
  return String(row.title ?? row.name ?? row.question ?? row.label ?? row.slug ?? `#${row.id}`);
}
