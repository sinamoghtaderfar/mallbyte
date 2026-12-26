import type { PaginatedResponse } from "@/types/api";
import { apiClient } from "./client";

export type ListParams = Record<string, string | number | boolean | undefined>;

/** Send a page number to a known endpoint. Never follow a server-supplied URL. */
export async function listPage<T, S = never>(url: string, params: ListParams = {}, signal?: AbortSignal) {
  const { data } = await apiClient.get<T[] | (PaginatedResponse<T> & { summary?: S })>(
    url, {params: { page: 1, page_size: 20, ...params }, signal},
  );
  return Array.isArray(data)
    ? { count: data.length, previous: null, next: null, results: data, summary: undefined }
    : data;
}
