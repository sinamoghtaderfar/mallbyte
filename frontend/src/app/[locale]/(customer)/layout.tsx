import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PRIVATE_ROUTE_METADATA } from "@/i18n/seo";

/** Account, cart, checkout and order pages are personal: never indexed. */
export const metadata: Metadata = PRIVATE_ROUTE_METADATA;

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return children;
}
