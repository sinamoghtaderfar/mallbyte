"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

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
  return <label className={`relative inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-sm text-foreground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${className}`}>
    <Icon size={16} aria-hidden="true" />
    <span className={compact ? "hidden sm:inline" : undefined}>{t("label")}</span>
    <select aria-label={t("label")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={selected}
      onChange={event => window.mallbyteAppearance?.select(event.target.value as ThemePreference)}>
      <option value="light">{t("light")}</option>
      <option value="dark">{t("dark")}</option>
      <option value="system">{t("system")}</option>
    </select>
    <span aria-hidden="true" className="min-w-12 text-start text-xs text-muted">{t(selected)}</span>
  </label>;
}
