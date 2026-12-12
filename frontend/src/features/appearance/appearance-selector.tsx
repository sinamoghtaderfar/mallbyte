"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { PreferenceSelect } from "@/components/ui/preference-select";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = Exclude<ThemePreference, "system">;

declare global {
  interface Window {
    mallbyteAppearance?: { select(preference: ThemePreference): void };
  }
}

function subscribe(notify: () => void) {
  window.addEventListener("mallbyte:appearance", notify);
  return () => window.removeEventListener("mallbyte:appearance", notify);
}

function preference(): ThemePreference {
  const value = document.documentElement.dataset.appearance;
  return value === "dark" || value === "light" ? value : "system";
}
const serverPreference = (): ThemePreference => "system";

export function AppearanceSelector({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const t = useTranslations("common.appearance");
  const selected = useSyncExternalStore(subscribe, preference, serverPreference);
  const Icon = { system: Monitor, light: Sun, dark: Moon }[selected];
  return (
    <PreferenceSelect label={t("label")} title={`${t("label")} · ${t(selected)}`} compact={compact} className={className}
      value={selected} onChange={event => window.mallbyteAppearance?.select(event.target.value as ThemePreference)}
      indicator={<>
        <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
        {!compact && <span aria-hidden="true">{t("label")} · {t(selected)}</span>}
      </>}>
      <option value="light">{t("light")}</option>
      <option value="dark">{t("dark")}</option>
      <option value="system">{t("system")}</option>
    </PreferenceSelect>
  );
}
