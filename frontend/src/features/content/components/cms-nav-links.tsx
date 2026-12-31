"use client";

import { Link } from "@/i18n/navigation";
import { useEffect, useState } from "react";
import { useFrameVersion } from "@/components/layout/use-frame-state";
import { fetchPublicNavigation } from "../api";
import { safeContentUrl } from "../safety";
import { publicNavigationItems } from "../navigation";
import type { NavigationItem } from "../types";

export function CmsNavLinks({ onNavigate, mobile = false }: { onNavigate?: () => void; mobile?: boolean }) {
  const [items, setItems] = useState<NavigationItem[]>([]);
  const frameVersion = useFrameVersion();
  useEffect(() => {
    let active = true;
    void fetchPublicNavigation(mobile ? "mobile" : "header")
      .then((menus) => { if (active) setItems(publicNavigationItems(menus)); })
      .catch(() => {});
    return () => { active = false; };
  }, [frameVersion, mobile]);
  const builtIns = new Set(["/", "/products", "/orders", "/support", "/faq", "/profile"]);
  return <>{items.filter((item) => mobile || !builtIns.has(item.url)).map((item) => {
    const href = safeContentUrl(item.url);
    return href ? <Link key={item.id} href={href} onClick={onNavigate} target={item.open_in_new_tab ? "_blank" : undefined} rel={item.open_in_new_tab ? "noopener noreferrer" : undefined} className={`inline-flex min-h-11 min-w-0 max-w-full items-center rounded-lg px-3 py-2 text-sm font-medium text-muted [overflow-wrap:anywhere] transition-colors hover:bg-slate-100 hover:text-foreground ${mobile ? "block" : ""}`}>{item.label}</Link> : null;
  })}</>;
}
