import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteShell } from "@/components/layout/site-shell";
import { PRIVATE_ROUTE_METADATA } from "@/i18n/seo";
import { WorkspaceMessagesLayout } from "@/i18n/workspace-messages";

/** Workspaces are private: never indexed, whatever a page sets for its title. */
export const metadata: Metadata = PRIVATE_ROUTE_METADATA;
/**
 * The browser fetches a prerendered page with all its scripts as soon as a link to it is visible.
 * The seller menu would load every page of the area with the first one, charts included.
 */
export const dynamic = "force-dynamic";

export default function WorkspaceLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  return <WorkspaceMessagesLayout params={params}><SiteShell>{children}</SiteShell></WorkspaceMessagesLayout>;
}
