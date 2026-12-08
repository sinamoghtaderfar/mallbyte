"use client";

import axios from "axios";
import { Save, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";

import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Notice, Skeleton } from "@/components/ui/states";
import { LOCALES, LOCALE_DEFINITIONS, isAppLocale, localeDirection, type AppLocale } from "@/i18n/locales";
import { useFormat } from "@/i18n/use-format";
import { getApiErrorMessage, getApiFieldErrors } from "@/lib/api/errors";

import type { LanguageState, TranslationCollection, TranslationRow, TranslationStatus } from "../api";
import type { TranslatableResource, TranslationField } from "../resources";

export type TranslationPermissions = {
  /** May create drafts, change draft text and delete drafts. */
  canEdit: boolean;
  /** May publish, unpublish and (with `canEdit`) change or delete published translations. */
  canPublish: boolean;
};

export type TranslationManagerProps<F extends string> = {
  resource: TranslatableResource<F>;
  /** The record's own (original) text, shown read-only beside each translated field. */
  original: Partial<Record<F, string | null | undefined>>;
  /** Defaults to full access; the API enforces the real rules either way. */
  permissions?: TranslationPermissions;
  /** Approved seller product: changes to public text send it back to moderation. */
  moderationWarning?: boolean;
  /** Heading level of the language editor. */
  headingLevel?: "h3" | "h4";
};

type Draft<F extends string> = { status: TranslationStatus; values: Record<F, string> };
type Confirmation = { kind: "save" } | { kind: "delete" } | { kind: "discard"; next: AppLocale };
type FocusRequest =
  | { target: "editor" | "error" }
  | { target: "language"; language: AppLocale }
  | { target: "field"; name: string };
type LanguageEntry = { language: AppLocale; state: LanguageState; updatedAt: string | null };

const FULL_ACCESS: TranslationPermissions = { canEdit: true, canPublish: true };
const STATE_TONES: Record<LanguageState, Tone> = { original: "info", published: "success", draft: "warning", missing: "neutral" };
const STATUSES: readonly TranslationStatus[] = ["draft", "published"];

function nativeName(language: AppLocale) {
  return LOCALE_DEFINITIONS[language].nativeName;
}

/** Rich-text tag that marks a language's own name with its `lang` and `dir`. */
function languageTag(language: AppLocale) {
  return function markLanguage(chunks: ReactNode) {
    return <span lang={language} dir={localeDirection(language)}>{chunks}</span>;
  };
}

/** Every supported language in a stable order, with its state from the API overview. */
function languageEntries<F extends string>(collection: TranslationCollection<F>): LanguageEntry[] {
  return LOCALES.map((language) => {
    const overview = collection.languages.find((entry) => entry.language === language);
    const row = collection.translations.find((entry) => entry.language === language);
    // A record without a known original language has no "original" entry at all.
    const state: LanguageState = language === collection.original_language
      ? "original"
      : overview && overview.state !== "original" ? overview.state : row?.status ?? "missing";
    return { language, state, updatedAt: overview?.updated_at ?? row?.updated_at ?? null };
  });
}

function withRow<F extends string>(collection: TranslationCollection<F>, row: TranslationRow<F>): TranslationCollection<F> {
  const others = collection.languages.filter((entry) => entry.language !== row.language);
  return {
    ...collection,
    languages: [...others, { language: row.language, state: row.status, updated_at: row.updated_at }],
    translations: [...collection.translations.filter((entry) => entry.language !== row.language), row],
  };
}

function withoutRow<F extends string>(collection: TranslationCollection<F>, language: AppLocale): TranslationCollection<F> {
  const others = collection.languages.filter((entry) => entry.language !== language);
  return {
    ...collection,
    languages: [...others, { language, state: "missing", updated_at: null }],
    translations: collection.translations.filter((entry) => entry.language !== language),
  };
}

/**
 * Per-record translation management: the state of every language (original, published, draft,
 * missing) and an editor that shows the original text beside each translated field. Inputs carry
 * the target language's `lang` and `dir`, so Persian typed into an English interface stays right
 * to left. The original text is never written here.
 */
export function TranslationManager<F extends string>({
  resource, original, permissions = FULL_ACCESS, moderationWarning = false, headingLevel = "h3",
}: TranslationManagerProps<F>) {
  const t = useTranslations("translations");
  const format = useFormat();
  const uid = useId();
  const { client, fields } = resource;
  const fieldNames = client.fields;

  const [collection, setCollection] = useState<TranslationCollection<F> | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<AppLocale | null>(null);
  const [draft, setDraft] = useState<Draft<F> | null>(null);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<F, string>>>({});
  const [formError, setFormError] = useState<{ title: string; message: string } | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "info"; text: string } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [requeued, setRequeued] = useState(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  const ids = {
    editor: `${uid}-editor`,
    editorTitle: `${uid}-editor-title`,
    error: `${uid}-error`,
    language: (language: string) => `${uid}-language-${language}`,
    field: (name: string) => `${uid}-field-${name}`,
  };

  useEffect(() => {
    const controller = new AbortController();
    client.list(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setCollection(data);
        setLoadError("");
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted && !axios.isCancel(reason)) setLoadError(getApiErrorMessage(reason));
      });
    return () => controller.abort();
  }, [client, attempt]);

  // Focus moves after the render that shows its target (editor, error, field or language).
  useEffect(() => {
    if (!focusRequest) return;
    let target: string;
    if (focusRequest.target === "language") target = `${uid}-language-${focusRequest.language}`;
    else if (focusRequest.target === "field") target = `${uid}-field-${focusRequest.name}`;
    else target = focusRequest.target === "editor" ? `${uid}-editor-title` : `${uid}-error`;
    document.getElementById(target)?.focus();
  }, [focusRequest, uid]);

  const originalLanguage = collection?.original_language && isAppLocale(collection.original_language) ? collection.original_language : null;
  const row = collection && selected ? collection.translations.find((entry) => entry.language === selected) ?? null : null;
  const before = row?.status ?? null;
  const isPublished = before === "published";
  const canEditText = permissions.canEdit && (!isPublished || permissions.canPublish);
  const canSave = canEditText || (permissions.canPublish && row !== null);
  const canDelete = row !== null && permissions.canEdit && (!isPublished || permissions.canPublish);
  const textChanged = draft !== null && fieldNames.some((name) => draft.values[name] !== (row?.[name] ?? ""));
  const dirty = draft !== null && (textChanged || draft.status !== (before ?? "draft"));
  const warnModeration = moderationWarning && !requeued;
  const touchesPublic = (after: TranslationStatus) => isPublished || after === "published";

  function draftFor(language: AppLocale): Draft<F> {
    const existing = collection?.translations.find((entry) => entry.language === language);
    const values = Object.fromEntries(fieldNames.map((name) => [name, existing?.[name] ?? ""])) as Record<F, string>;
    return { status: existing?.status ?? "draft", values };
  }

  function clearMessages() {
    setFieldErrors({});
    setFormError(null);
    setFeedback(null);
  }

  function openEditor(language: AppLocale) {
    clearMessages();
    setSelected(language);
    setDraft(draftFor(language));
    setFocusRequest({ target: "editor" });
  }

  function chooseLanguage(language: AppLocale) {
    if (language === selected) setFocusRequest({ target: "editor" });
    else if (dirty) setConfirmation({ kind: "discard", next: language });
    else openEditor(language);
  }

  function closeEditor() {
    const language = selected;
    clearMessages();
    setSelected(null);
    setDraft(null);
    if (language) setFocusRequest({ target: "language", language });
  }

  function change(name: F, value: string) {
    setDraft((current) => current && { ...current, values: { ...current.values, [name]: value } });
    if (fieldErrors[name]) {
      setFieldErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== name)) as Partial<Record<F, string>>);
    }
  }

  function showError(reason: unknown, action: "save" | "delete") {
    const status = axios.isAxiosError(reason) ? reason.response?.status : undefined;
    const { fields: found, message } = getApiFieldErrors<F | "language" | "status">(reason, [...fieldNames, "language", "status"]);
    const perField: Partial<Record<F, string>> = {};
    const general: string[] = [];
    for (const [key, text] of Object.entries(found) as [F | "language" | "status", string][]) {
      if ((fieldNames as readonly string[]).includes(key)) perField[key as F] = text;
      else general.push(text);
    }
    if (message) general.push(message);
    const firstInvalid = fieldNames.find((name) => perField[name]);
    setFieldErrors(perField);
    setFormError({
      title: status === 403 ? t("errors.forbidden") : action === "delete" ? t("errors.deleteFailed") : t("errors.saveFailed"),
      message: general.join(" ") || (firstInvalid ? t("errors.checkFields") : ""),
    });
    setFocusRequest(firstInvalid ? { target: "field", name: firstInvalid } : { target: "error" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !selected || busy || !canSave) return;
    clearMessages();
    if (!dirty) {
      const text = t("editor.noChanges");
      setFeedback({ tone: "info", text });
      setAnnouncement(text);
      return;
    }
    if (warnModeration && touchesPublic(draft.status)) setConfirmation({ kind: "save" });
    else void save();
  }

  async function save() {
    if (!draft || !selected) return;
    const language = selected;
    const status = draft.status;
    const moderated = warnModeration && touchesPublic(status);
    // A new translation sends every field; an existing one only what changed (a partial update).
    const values: Partial<Record<F, string>> = {};
    for (const name of fieldNames) {
      if (row === null || draft.values[name] !== row[name]) values[name] = draft.values[name];
    }
    setBusy("save");
    try {
      const { translation } = await client.save(language, { ...values, status });
      const saved = { ...translation, language };
      setCollection((current) => current && withRow(current, saved));
      setDraft({ status: saved.status, values: Object.fromEntries(fieldNames.map((name) => [name, saved[name] as string])) as Record<F, string> });
      if (moderated) setRequeued(true);
      const text = t("feedback.saved", { language: nativeName(language), status: saved.status });
      setFeedback({ tone: "success", text });
      setAnnouncement(text);
      setFocusRequest({ target: "editor" });
    } catch (reason) {
      showError(reason, "save");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!selected || !row) return;
    const language = selected;
    const moderated = warnModeration && isPublished;
    clearMessages();
    setBusy("delete");
    try {
      await client.remove(language);
      setCollection((current) => current && withoutRow(current, language));
      if (moderated) setRequeued(true);
      const text = t("feedback.deleted", { language: nativeName(language) });
      setSelected(null);
      setDraft(null);
      setFeedback({ tone: "success", text });
      setAnnouncement(text);
      setFocusRequest({ target: "language", language });
    } catch (reason) {
      showError(reason, "delete");
    } finally {
      setBusy(null);
    }
  }

  const Heading = headingLevel;

  function renderField(field: TranslationField<F>) {
    if (!draft || !selected) return null;
    const name = field.name;
    const originalText = original[name] ?? "";
    const needed = field.required || (!field.optional && originalText.trim() !== "");
    const error = fieldErrors[name];
    const inputId = ids.field(name);
    const originalId = `${inputId}-original`;
    const errorId = `${inputId}-error`;
    const control = {
      id: inputId,
      value: draft.values[name],
      lang: selected,
      dir: localeDirection(selected),
      readOnly: !canEditText,
      maxLength: field.maxLength,
      "aria-describedby": error ? `${originalId} ${errorId}` : originalId,
      "aria-invalid": error ? true : undefined,
      onChange: (event: { target: { value: string } }) => change(name, event.target.value),
    } as const;
    return <div key={name} className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <label htmlFor={inputId} className="text-sm font-medium text-foreground">{t(`fields.${field.label}`)}</label>
        <span className="text-xs text-muted">{needed ? t("editor.neededToPublish") : t("editor.optional")}</span>
      </div>
      <div className="grid gap-2 @2xl:grid-cols-2">
        <div id={originalId} className="min-w-0 rounded-xl border border-dashed border-line-strong bg-sunken/60 px-3.5 py-2.5 text-sm">
          <p className="text-xs font-medium text-muted">
            {originalLanguage ? t.rich("editor.originalIn", { language: nativeName(originalLanguage), lang: languageTag(originalLanguage) }) : t("editor.originalUnknown")}
          </p>
          {originalText.trim()
            ? <p lang={originalLanguage ?? undefined} dir={originalLanguage ? localeDirection(originalLanguage) : "auto"}
              className="mt-1 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-foreground">{originalText}</p>
            : <p className="mt-1 text-muted">{t("editor.originalEmpty")}</p>}
        </div>
        {field.multiline
          ? <Textarea {...control} rows={field.rows ?? 3} className={canEditText ? "" : "bg-sunken"} />
          : <Input {...control} type="text" className={canEditText ? "" : "bg-sunken"} />}
      </div>
      {error && <p id={errorId} className="text-xs font-medium leading-5 text-danger">{error}</p>}
    </div>;
  }

  function renderEditor() {
    if (!draft || !selected || !collection) return null;
    const language = selected;
    const entry = languageEntries(collection).find((item) => item.language === language);
    const state = entry?.state ?? "missing";
    const permissionNotice = !permissions.canEdit && !permissions.canPublish ? t("permissions.readOnly")
      : !permissions.canEdit ? t("permissions.textLocked")
        : isPublished && !permissions.canPublish ? t("permissions.publishedLocked") : null;
    return <section id={ids.editor} aria-labelledby={ids.editorTitle} className="grid gap-4 rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading id={ids.editorTitle} tabIndex={-1} className="text-base font-semibold tracking-tight text-foreground outline-none">
            {t.rich("editor.title", { language: nativeName(language), lang: languageTag(language) })}
          </Heading>
          <Badge tone={STATE_TONES[state]} dot>{t(`state.${state}`)}</Badge>
        </div>
        <p className="text-sm leading-6 text-muted">{t("editor.description")}</p>
      </div>
      {permissionNotice && <Notice tone="info">{permissionNotice}</Notice>}
      {warnModeration && touchesPublic(draft.status) && <Notice tone="warning">{t("moderation.notice")}</Notice>}
      <form noValidate onSubmit={submit} className="grid gap-5">
        {fields.map((field) => renderField(field))}
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium text-foreground">{t("editor.status")}</legend>
          <div className="grid gap-2 @lg:grid-cols-2">
            {STATUSES.map((value) => {
              const current = before ?? "draft";
              const disabled = !canSave || busy !== null || (value !== current && !permissions.canPublish);
              const checked = draft.status === value;
              const hintId = `${uid}-status-${value}-hint`;
              return <label key={value} className={`flex gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors ${checked ? "border-ink bg-sunken/60" : "border-line"} ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:border-line-strong"}`}>
                <input type="radio" name={`${uid}-status`} value={value} checked={checked} disabled={disabled} aria-describedby={hintId}
                  onChange={() => setDraft((previous) => previous && { ...previous, status: value })} className="mt-0.5 size-4 shrink-0" />
                <span className="grid min-w-0 gap-0.5">
                  <span className="font-medium text-foreground">{t(`editor.statusOptions.${value}.label`)}</span>
                  <span id={hintId} className="text-xs leading-5 text-muted">
                    {value === "published" ? t.rich("editor.statusOptions.published.hint", { language: nativeName(language), lang: languageTag(language) }) : t("editor.statusOptions.draft.hint")}
                  </span>
                </span>
              </label>;
            })}
          </div>
          {permissions.canEdit && !permissions.canPublish && !isPublished && <p className="text-xs leading-5 text-muted">{t("permissions.publishRequired")}</p>}
        </fieldset>
        {formError && <div id={ids.error} tabIndex={-1} className="outline-none">
          <Notice tone="danger" title={formError.title}>{formError.message || null}</Notice>
        </div>}
        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {canDelete && <Button variant="quiet" className="w-full text-danger hover:bg-danger-soft hover:text-danger sm:w-auto" disabled={busy !== null} loading={busy === "delete"}
              onClick={() => setConfirmation({ kind: "delete" })}>
              {busy !== "delete" && <Trash2 size={16} aria-hidden="true" />}{t("editor.delete")}
            </Button>}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" disabled={busy !== null} onClick={closeEditor}>{canSave ? t("editor.cancel") : t("editor.close")}</Button>
            {canSave && <Button type="submit" disabled={busy !== null} loading={busy === "save"}>
              {busy !== "save" && <Save size={16} aria-hidden="true" />}{busy === "save" ? t("editor.saving") : t("editor.save")}
            </Button>}
          </div>
        </div>
      </form>
    </section>;
  }

  const entries = collection ? languageEntries(collection) : [];
  const selectedName = selected ? nativeName(selected) : "";

  return <div className="@container grid gap-4">
    <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
    <p className="text-sm leading-6 text-muted">{t("manager.description")}</p>
    {requeued && <Notice tone="info">{t("moderation.requeued")}</Notice>}

    {!collection && !loadError && <div aria-busy="true" className="grid gap-2 @lg:grid-cols-2">
      <p role="status" className="sr-only">{t("manager.loading")}</p>
      {LOCALES.map((language) => <Skeleton key={language} className="h-16 rounded-xl" />)}
    </div>}

    {!collection && loadError && <Notice tone="danger" title={t("manager.loadErrorTitle")}
      action={<Button size="small" variant="secondary" onClick={() => { setLoadError(""); setAttempt((value) => value + 1); }}>{t("manager.retry")}</Button>}>
      {loadError}
    </Notice>}

    {collection && <>
      {!originalLanguage && <Notice tone="info">{t("manager.unknownOriginal")}</Notice>}
      <ul aria-label={t("manager.languagesLabel")} className="grid gap-2 @lg:grid-cols-2">
        {entries.map(({ language, state, updatedAt }) => {
          const isOriginal = state === "original";
          const active = selected === language;
          return <li key={language}>
            <button id={ids.language(language)} type="button" disabled={isOriginal} onClick={() => chooseLanguage(language)}
              aria-expanded={isOriginal ? undefined : active} aria-controls={active ? ids.editor : undefined}
              className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start transition-colors disabled:cursor-not-allowed ${active ? "border-ink bg-sunken/60 shadow-xs" : isOriginal ? "border-line bg-sunken/40" : "border-line bg-surface hover:border-line-strong"}`}>
              <span className="grid min-w-0 gap-0.5">
                <span lang={language} dir={localeDirection(language)} className="font-medium text-foreground">{nativeName(language)}</span>
                <span className="text-xs leading-5 text-muted">
                  {isOriginal ? t("manager.originalHint") : updatedAt ? t("manager.updated", { date: format.date(updatedAt) }) : t("manager.notTranslated")}
                </span>
              </span>
              <Badge tone={STATE_TONES[state]} dot className="shrink-0">{t(`state.${state}`)}</Badge>
            </button>
          </li>;
        })}
      </ul>
      {collection.translations.length === 0 && !selected && <p className="text-sm text-muted">{t("manager.empty")}</p>}
      {feedback && <p className={`rounded-xl border px-4 py-3 text-sm leading-6 ${feedback.tone === "success" ? "border-success-line bg-success-soft text-success" : "border-info-line bg-info-soft text-info"}`}>{feedback.text}</p>}
      {renderEditor()}
    </>}

    {confirmation?.kind === "save" && <ConfirmDialog title={t("moderation.title")} description={t("moderation.description")}
      confirmLabel={t("moderation.confirmSave")} onCancel={() => setConfirmation(null)}
      onConfirm={() => { setConfirmation(null); void save(); }} />}
    {confirmation?.kind === "delete" && <ConfirmDialog tone="danger" title={t("deleteDialog.title", { language: selectedName })}
      description={t("deleteDialog.description")}
      confirmLabel={warnModeration && isPublished ? t("moderation.confirmDelete") : t("deleteDialog.confirm")}
      onCancel={() => setConfirmation(null)} onConfirm={() => { setConfirmation(null); void remove(); }}>
      {warnModeration && isPublished && <Notice tone="warning" className="mt-4">{t("moderation.description")}</Notice>}
    </ConfirmDialog>}
    {confirmation?.kind === "discard" && <ConfirmDialog title={t("discardDialog.title")}
      description={t("discardDialog.description", { language: selectedName })}
      confirmLabel={t("discardDialog.confirm")} cancelLabel={t("discardDialog.cancel")}
      onCancel={() => setConfirmation(null)} onConfirm={() => { const next = confirmation.next; setConfirmation(null); openEditor(next); }} />}
  </div>;
}
