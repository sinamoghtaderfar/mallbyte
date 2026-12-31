"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Archive, Edit3, Eye, FileStack, Languages, Plus, RefreshCcw, Search, Send, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TableFrame } from "@/components/ui/data-display";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, Notice, Skeleton } from "@/components/ui/states";
import { isCmsTranslatable } from "@/features/translations/resources";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage } from "@/lib/api/errors";

import { deleteCms, listCms, transitionCms } from "../api";
import { CMS_RESOURCES, recordLabel } from "../definitions";
import type { CmsRecord, CmsResource } from "../types";
import { CmsEditor } from "./cms-editor";
import { CmsCell, CmsPreview } from "./cms-preview";
import { useCmsAccess } from "./cms-route";
import { CmsTranslationsDialog } from "./cms-translations-dialog";

type RowAction = "publish" | "archive" | "delete";

export function CmsResourcePanel({ resource }: { resource: CmsResource }) {
  const t = useTranslations("cms");
  const tCommon = useTranslations("common");
  const format = useFormat();
  const definition = CMS_RESOURCES[resource];
  const access = useCmsAccess();
  const [items, setItems] = useState<CmsRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<CmsRecord | "new" | null>(null);
  const [preview, setPreview] = useState<CmsRecord | null>(null);
  const [translating, setTranslating] = useState<CmsRecord | null>(null);
  const tTranslations = useTranslations("translations.cms");
  const [pending, setPending] = useState<{ row: CmsRecord; action: RowAction } | null>(null);

  useEffect(() => {
    let active = true;
    void listCms<CmsRecord>(resource, page)
      .then((data) => {
        if (!active) return;
        setItems(data.results);
        setTotal(data.count);
        setHasNext(Boolean(data.next));
        setError("");
      })
      .catch((reason: unknown) => { if (active) setError(getApiErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [resource, page, version]);

  const visibleItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? items.filter((row) => JSON.stringify(row).toLowerCase().includes(term)) : items;
  }, [items, query]);
  function refresh() { setLoading(true); setNotice(""); setVersion((v) => v + 1); }
  async function runAction(row: CmsRecord, action: RowAction) {
    const label = recordLabel(resource, row);
    setWorking(row.id); setError(""); setNotice("");
    try {
      if (action === "delete") await deleteCms(resource, definition.routeKey(row));
      else if (resource === "pages" || resource === "banners" || resource === "announcements") await transitionCms(resource, definition.routeKey(row), action);
      refresh();
      setNotice(t(`panel.confirm.${action}.done`, { label }));
    } catch (reason) { setError(getApiErrorMessage(reason)); }
    finally { setWorking(null); setPending(null); }
  }

  const iconButton = "inline-flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-slate-600 transition-colors hover:border-line-strong hover:text-foreground disabled:opacity-45";
  const newButton = access.canEdit
    ? <Button onClick={() => setEditor("new")}><Plus size={16} aria-hidden="true" />{t(`resources.${resource}.new`)}</Button>
    : null;

  return <section className="grid min-w-0 gap-5" aria-labelledby="cms-resource-title">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="mb-eyebrow">{t("panel.eyebrow")}</p>
        <h2 id="cms-resource-title" className="mt-1.5 text-xl font-semibold tracking-tight text-foreground sm:text-[1.375rem]">{t(`resources.${resource}.title`)}</h2>
        <p className="mt-1 text-sm text-muted">{t(`resources.${resource}.description`)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={refresh} disabled={loading}><RefreshCcw size={16} aria-hidden="true" />{tCommon("actions.refresh")}</Button>
        {newButton}
      </div>
    </div>

    <Card className="p-3 sm:p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search size={17} className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input type="search" aria-label={t(`resources.${resource}.filterLabel`)} placeholder={t("panel.searchPlaceholder")} value={query} dir="auto"
            onChange={(e) => setQuery(e.target.value)} className="ps-10" />
        </div>
        <p className="px-1 text-xs text-muted" data-numeric>{t("panel.summary", { total: format.number(total), page: format.number(page) })}</p>
      </div>
    </Card>

    {error && <Notice tone="danger" title={t("panel.errorTitle")} action={<Button size="small" variant="secondary" onClick={refresh}>{t("panel.retry")}</Button>}>{error}</Notice>}
    {notice && <Notice tone="success">{notice}</Notice>}

    {loading
      ? <div className="mb-card grid gap-px overflow-hidden" aria-busy="true">
        <p role="status" className="sr-only">{t("panel.loading")}</p>
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-center gap-4 px-4 py-4"><Skeleton className="h-4 flex-1" /><Skeleton className="h-4 w-20" /><Skeleton className="h-6 w-24 rounded-full" /></div>)}
      </div>
      : visibleItems.length === 0
        ? <EmptyState icon={<FileStack size={24} />}
          title={query ? t("panel.noMatchesTitle") : t("panel.noRecordsTitle")}
          description={query ? t("panel.noMatchesDescription") : access.canEdit ? t(`resources.${resource}.emptyCreate`) : t("panel.readOnlyEmpty")}
          action={query ? <Button variant="secondary" onClick={() => setQuery("")}>{t("panel.clearFilter")}</Button> : newButton} />
        : <TableFrame label={t(`resources.${resource}.title`)}>
          <table className="mb-table min-w-[44rem]">
            <thead><tr>
              {definition.columns.map((key) => <th key={key} scope="col">{t(`columns.${key}`)}</th>)}
              <th scope="col" className="text-end">{t("panel.actions")}</th>
            </tr></thead>
            <tbody>{visibleItems.map((row) => {
              const publiclyActive = row.status === "published" || (row.status === undefined && row.is_active === true);
              const canModify = access.canEdit && (!publiclyActive || access.canPublish);
              const label = recordLabel(resource, row);
              return <tr key={row.id}>
                <td className="max-w-[18rem] font-medium text-foreground [overflow-wrap:anywhere]"><CmsCell row={row} name={definition.columns[0]} /></td>
                {definition.columns.slice(1).map((key) => <td key={key} className="text-slate-600"><CmsCell row={row} name={key} /></td>)}
                <td>
                  <div className="flex justify-end gap-1.5">
                    <button type="button" aria-label={t("panel.previewLabel", { label })} title={t("panel.previewTitle")} onClick={() => setPreview(row)} className={iconButton}><Eye size={16} aria-hidden="true" /></button>
                    {isCmsTranslatable(resource) && <button type="button" aria-label={tTranslations("openLabel", { label })} title={tTranslations("openTitle")} onClick={() => setTranslating(row)} className={iconButton}><Languages size={16} aria-hidden="true" /></button>}
                    {canModify && <button type="button" aria-label={t("panel.editLabel", { label })} title={t("panel.editTitle")} onClick={() => setEditor(row)} className={iconButton}><Edit3 size={16} aria-hidden="true" /></button>}
                    {definition.publishable && access.canPublish && row.status !== "published" && <button type="button" aria-label={t("panel.publishLabel", { label })} title={t("panel.publishTitle")} disabled={working === row.id} onClick={() => setPending({ row, action: "publish" })} className={`${iconButton} text-success hover:border-success-line hover:text-success`}><Send size={16} aria-hidden="true" /></button>}
                    {definition.publishable && access.canPublish && row.status === "published" && <button type="button" aria-label={t("panel.archiveLabel", { label })} title={t("panel.archiveTitle")} disabled={working === row.id} onClick={() => setPending({ row, action: "archive" })} className={`${iconButton} text-warning hover:border-warning-line`}><Archive size={16} aria-hidden="true" /></button>}
                    {canModify && <button type="button" aria-label={t("panel.deleteLabel", { label })} title={t("panel.deleteTitle")} disabled={working === row.id} onClick={() => setPending({ row, action: "delete" })} className={`${iconButton} text-danger hover:border-danger-line hover:bg-danger-soft hover:text-danger`}><Trash2 size={16} aria-hidden="true" /></button>}
                  </div>
                </td>
              </tr>;
            })}</tbody>
          </table>
        </TableFrame>}

    <Pagination label={t(`resources.${resource}.paginationLabel`)} summary={t("panel.pageSummary", { page: format.number(page) })}
      canPrevious={page > 1} canNext={hasNext} disabled={loading}
      onPrevious={() => { setPage((v) => Math.max(1, v - 1)); setLoading(true); }}
      onNext={() => { setPage((v) => v + 1); setLoading(true); }} />

    {pending && <ConfirmDialog
      title={t(`panel.confirm.${pending.action}.title`, { label: recordLabel(resource, pending.row) })}
      description={t(`panel.confirm.${pending.action}.description`)}
      confirmLabel={t(`panel.confirm.${pending.action}.confirm`)}
      tone={pending.action === "delete" ? "danger" : "primary"}
      busy={working === pending.row.id}
      onCancel={() => setPending(null)}
      onConfirm={() => void runAction(pending.row, pending.action)} />}
    {preview && <CmsPreview resource={resource} row={preview} onClose={() => setPreview(null)} />}
    {translating && isCmsTranslatable(resource) && <CmsTranslationsDialog resource={resource} row={translating} onClose={() => setTranslating(null)} />}
    {editor !== null && <CmsEditor resource={resource} definition={definition} initial={editor === "new" ? null : editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); refresh(); }} canPublish={access.canPublish} />}
  </section>;
}
