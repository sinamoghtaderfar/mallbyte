import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/**
 * Locale-aware replacements for `next/link` and `next/navigation`. `usePathname` returns the
 * path without its locale prefix, and `Link`, `redirect` and `useRouter` add the active locale,
 * so application code keeps using unprefixed paths such as `/orders/12`.
 */
export const { Link, redirect, permanentRedirect, usePathname, useRouter, getPathname } = createNavigation(routing);
