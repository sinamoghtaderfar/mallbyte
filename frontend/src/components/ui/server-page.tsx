"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";
import type { ListParams } from "@/lib/api/list-page";
import { getSessionGeneration, isCurrentSession, subscribeToSessionInvalidation } from "@/lib/auth/session-storage";
import type { PaginatedResponse } from "@/types/api";
import { Pagination } from "./pagination";

/** Each list owns its page and request. Filters reset the cursor before rendering. */
export function useServerPage<T extends PaginatedResponse<unknown>>(
  fetchPage: (params: ListParams, signal: AbortSignal) => Promise<T>,
  filters: ListParams = {},
  enabled = true,
  revision = 0,
) {
  const generation = useSyncExternalStore(subscribeToSessionInvalidation, getSessionGeneration, () => 0);
  const query = JSON.stringify(filters);
  const scope = JSON.stringify([generation, enabled, query]);
  const [cursor, setCursor] = useState({ scope, page: 1, request: 0 });
  if (cursor.scope !== scope) setCursor({ scope, page: 1, request: cursor.request + 1 });
  const {page, request} = cursor;
  const key = JSON.stringify([scope, page, request, revision]);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const valid = () => !controller.signal.aborted && isCurrentSession(generation);
    void fetchPage({ ...JSON.parse(query), page }, controller.signal).then(
      data => { if (valid()) setResult({key, data}); },
      error => { if (valid()) setResult({key, error: getApiErrorMessage(error)}); },
    );
    return () => controller.abort();
  }, [enabled, fetchPage, generation, key, page, query]);

  function go(next: number) {
    setCursor(previous => ({ scope, page: Math.max(1, next), request: previous.request + 1 }));
  }
  return { data: current?.data, error: current?.error, loading: enabled && !current, page, go };
}

type PageControls = {
  page: number;
  go: (page: number) => void;
  data?: PaginatedResponse<unknown>;
  error?: string;
};

export function ListPager({ list, label }: { list: PageControls; label: string }) {
  const t = useTranslations("common.pagination");
  const format = useFormat();
  const { data, page, go } = list;
  if (!data || (!data.next && !data.previous)) return null;
  return <Pagination className="p-3" label={label}
    summary={t("pageOf", {page: format.number(page), pages: format.number(Math.ceil(data.count / 20))})}
    canPrevious={Boolean(data.previous)} canNext={Boolean(data.next)}
    onPrevious={() => go(page - 1)} onNext={() => go(page + 1)} />;
}
