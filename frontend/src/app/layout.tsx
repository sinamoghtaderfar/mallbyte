import type { ReactNode } from "react";

/**
 * Every page renders under `app/[locale]/layout.tsx`, which owns `<html lang dir>`. This root
 * layout only exists so `app/not-found.tsx` can answer requests outside a locale.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
