"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "@/i18n/navigation";

/** How long the frame keeps menus, permissions and counters that nothing in this tab has changed. */
const MAX_AGE_MS = 5 * 60_000;

/** State of a menu in the frame. The frame outlives its pages, so another page starts with the menu closed. */
export function useOpenOnPage() {
  const pathname = usePathname();
  const [menu, setMenu] = useState({ pathname, open: false });
  if (menu.pathname !== pathname) setMenu({ pathname, open: false });
  const setOpen = useCallback((open: boolean) => setMenu({ pathname, open }), [pathname]);
  return [menu.open && menu.pathname === pathname, setOpen] as const;
}

/**
 * A number that changes with the first page opened after the data of the frame got old. Effects that
 * load such data depend on it, so an ordinary step between two pages asks for nothing again.
 */
export function useFrameVersion() {
  const pathname = usePathname();
  const [version, setVersion] = useState(0);
  const loadedAt = useRef<number | null>(null);
  useEffect(() => {
    const now = Date.now();
    if (loadedAt.current !== null && now - loadedAt.current <= MAX_AGE_MS) return;
    if (loadedAt.current !== null) setVersion((current) => current + 1);
    loadedAt.current = now;
  }, [pathname]);
  return version;
}
