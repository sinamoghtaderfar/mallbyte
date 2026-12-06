import type { ReactNode } from "react";

import { WorkspaceMessagesLayout } from "@/i18n/workspace-messages";

export default function WorkspaceLayout(props: { children: ReactNode; params: Promise<{ locale: string }> }) {
  return <WorkspaceMessagesLayout {...props} />;
}
