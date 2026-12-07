import axios from "axios";

import type { AppLocale } from "@/i18n/locales";
import { apiClient } from "@/lib/api/client";

/*
 * Translation management API shared by every translatable record. `<base>` is the record's own
 * detail URL without a trailing slash, for example `/api/products/products/12`:
 *
 * - `GET <base>/translations/` the original language, every language's state and all rows;
 * - `GET <base>/translations/<language>/` one row (404 when there is none);
 * - `PUT <base>/translations/<language>/` create (201) or partially update (200) one row;
 * - `DELETE <base>/translations/<language>/` remove one row (204).
 *
 * Responses are `private, no-store`: drafts are visible to editors only. The original text is
 * never written here; it is edited through the record's own form.
 */
export type TranslationStatus = "draft" | "published";
export type LanguageState = "original" | "missing" | TranslationStatus;

export type LanguageOverview = {
  language: string;
  state: LanguageState;
  updated_at: string | null;
};

export type TranslationMeta = {
  language: string;
  status: TranslationStatus;
  published_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type TranslationRow<F extends string> = TranslationMeta & Record<F, string>;

export type TranslationCollection<F extends string> = {
  /** Language of the record's own text; `null` for legacy records whose language is unknown. */
  original_language: string | null;
  languages: LanguageOverview[];
  translations: TranslationRow<F>[];
};

/** PUT body: the status plus translated fields only (omitted fields keep their stored value). */
export type TranslationInput<F extends string> = { status: TranslationStatus } & Partial<Record<F, string>>;

export type TranslationClient<F extends string> = {
  readonly base: string;
  readonly fields: readonly F[];
  list(signal?: AbortSignal): Promise<TranslationCollection<F>>;
  /** One language's row, or `null` when that language has no translation yet. */
  get(language: AppLocale, signal?: AbortSignal): Promise<TranslationRow<F> | null>;
  save(language: AppLocale, input: TranslationInput<F>): Promise<{ translation: TranslationRow<F>; created: boolean }>;
  remove(language: AppLocale): Promise<void>;
};

const LANGUAGE_STATES: readonly LanguageState[] = ["original", "missing", "draft", "published"];

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function normalizeRow<F extends string>(raw: unknown, fields: readonly F[]): TranslationRow<F> {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const row: Record<string, unknown> = {
    language: String(source.language ?? ""),
    status: source.status === "published" ? "published" : "draft",
    published_at: text(source.published_at),
    created_at: text(source.created_at),
    updated_at: text(source.updated_at),
  };
  for (const field of fields) row[field] = text(source[field]) ?? "";
  return row as TranslationRow<F>;
}

function normalizeCollection<F extends string>(raw: unknown, fields: readonly F[]): TranslationCollection<F> {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const languages = Array.isArray(source.languages) ? source.languages : [];
  const translations = Array.isArray(source.translations) ? source.translations : [];
  return {
    original_language: text(source.original_language) || null,
    languages: languages.flatMap((entry) => {
      const item = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      const state = LANGUAGE_STATES.find((value) => value === item.state);
      return typeof item.language === "string" && state ? [{ language: item.language, state, updated_at: text(item.updated_at) }] : [];
    }),
    translations: translations.map((row) => normalizeRow(row, fields)),
  };
}

/** One client per record: `base` is the record's detail URL, `fields` its translatable fields. */
export function createTranslationClient<F extends string>(base: string, fields: readonly F[]): TranslationClient<F> {
  const root = `${base.replace(/\/+$/, "")}/translations/`;
  const detail = (language: AppLocale) => `${root}${encodeURIComponent(language)}/`;

  return {
    base,
    fields,
    async list(signal) {
      const { data } = await apiClient.get<unknown>(root, { signal });
      return normalizeCollection(data, fields);
    },
    async get(language, signal) {
      try {
        const { data } = await apiClient.get<unknown>(detail(language), { signal });
        return normalizeRow(data, fields);
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
      }
    },
    async save(language, input) {
      const body: Record<string, string> = { status: input.status };
      for (const field of fields) {
        const value = input[field];
        if (typeof value === "string") body[field] = value;
      }
      const response = await apiClient.put<unknown>(detail(language), body);
      return { translation: normalizeRow(response.data, fields), created: response.status === 201 };
    },
    async remove(language) {
      await apiClient.delete(detail(language));
    },
  };
}
