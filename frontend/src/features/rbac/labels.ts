import { useTranslations } from "next-intl";
import { useCallback } from "react";

/**
 * Built-in role codes that have a translated display name in `rbac.roles`. Role codes stay the
 * canonical identifiers sent to and checked by the API; custom roles keep showing their code.
 */
export const SYSTEM_ROLE_CODES = [
  "super_admin",
  "vendor_manager",
  "content_admin",
  "product_admin",
  "vendor",
  "customer",
  "support_agent",
  "support_manager",
  "inventory_manager",
  "inventory_supervisor",
  "warehouse_operator",
  "analytics_manager",
  "analytics_viewer",
  "content_viewer",
  "content_editor",
  "content_publisher",
  "content_manager",
  "observability_viewer",
  "observability_operator",
  "observability_admin",
] as const;

export type SystemRoleCode = (typeof SYSTEM_ROLE_CODES)[number];

export function isSystemRoleCode(code: string): code is SystemRoleCode {
  return (SYSTEM_ROLE_CODES as readonly string[]).includes(code);
}

/**
 * Display helpers for role codes. `label(code)` returns the translated name of a built-in role or
 * `null` for custom roles; `option(code)` is the select text ("Inventory manager (inventory_manager)").
 * Labels are presentation only: never compare, store or send them instead of the code.
 */
export function useRoleLabels() {
  const t = useTranslations("rbac");
  const label = useCallback((code: string) => (isSystemRoleCode(code) ? t(`roles.${code}`) : null), [t]);
  const option = useCallback((code: string) => {
    const name = label(code);
    return name ? t("roleOption", { label: name, code }) : code;
  }, [label, t]);
  return { label, option };
}
