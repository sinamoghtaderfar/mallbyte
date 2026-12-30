import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";

import type {
  CreateReturnPayload,
  ReturnActionPayload,
  ReturnDetail,
  ReturnListItem,
} from "./types";

export type Availability = {
  claimed: Record<number, number>;
  has_seller_shipments: boolean;
  delivered_sellers: number[];
};

type PaginatedReturnsResponse = {
  availability?: Availability | null;
  count: number;
  next: string | null;
  previous: string | null;
  results: ReturnListItem[];
};

/** One bounded history page for shared order status displays. */
export async function getReturnsPage(page = 1, signal?: AbortSignal, order?: number): Promise<PaginatedReturnsResponse> {
  const response = await apiClient.get<ReturnListItem[] | PaginatedReturnsResponse>(
    API_ENDPOINTS.returns.requests,
    { params: { page, page_size: 20, ...(order === undefined ? {} : {order}) }, signal },
  );
  return Array.isArray(response.data)
    ? { count: response.data.length, next: null, previous: null, results: response.data }
    : response.data;
}

export function getReturns({ page }: { page?: number | string | boolean }, signal: AbortSignal) {
  return getReturnsPage(Number(page), signal);
}

export async function getReturnRequest(returnId: number | string) {
  const response = await apiClient.get<ReturnDetail>(
    API_ENDPOINTS.returns.detail(returnId),
  );

  return response.data;
}

export async function createReturnRequest(payload: CreateReturnPayload) {
  const response = await apiClient.post<ReturnDetail>(
    API_ENDPOINTS.returns.requests,
    payload,
  );

  return response.data;
}

export async function cancelReturnRequest(
  returnId: number | string,
  payload: ReturnActionPayload = {},
) {
  const response = await apiClient.post<ReturnDetail>(
    API_ENDPOINTS.returns.cancel(returnId),
    payload,
  );

  return response.data;
}
