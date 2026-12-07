import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PRIVATE_ROUTE_METADATA } from "@/i18n/seo";
import { WorkspaceMessagesLayout } from "@/i18n/workspace-messages";

/** Workspaces are private: never indexed, whatever a page sets for its title. */
export const metadata: Metadata = PRIVATE_ROUTE_METADATA;

export default function WorkspaceLayout(props: { children: ReactNode; params: Promise<{ locale: string }> }) {
  return <WorkspaceMessagesLayout {...props} />;
}
