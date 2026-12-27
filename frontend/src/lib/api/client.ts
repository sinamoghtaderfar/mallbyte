import axios, {
  AxiosError,
  CanceledError,
  InternalAxiosRequestConfig,
} from "axios";

import { countChange } from "@/lib/api/changes";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { apiLocale } from "@/lib/api/localization";
import { getPublicApiBaseUrl } from "@/lib/api/origin";
import {
  getAccessToken,
  getSessionGeneration,
  invalidateSession,
  isCurrentSession,
  isSessionRestorationBlocked,
  setAccessToken,
} from "@/lib/auth/session-storage";

type SessionRequest = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _sessionGeneration?: number;
  _authenticated?: boolean;
};
const options = {
  baseURL: getPublicApiBaseUrl(),
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
  withCredentials: true,
};

export const apiClient = axios.create(options);
// Refresh and logout must never recursively refresh or acquire a stale bearer.
export const sessionClient = axios.create(options);

/*
 * The API localizes messages from Accept-Language. Send the route locale explicitly so the
 * browser's own language list never overrides the language the visitor chose.
 */
export function withLanguage<T extends InternalAxiosRequestConfig>(request: T) {
  request.headers["Accept-Language"] = apiLocale();
  return request;
}
apiClient.interceptors.request.use(withLanguage, undefined, { synchronous: true });
sessionClient.interceptors.request.use(withLanguage, undefined, { synchronous: true });
let refreshing: {
  generation: number;
  promise: Promise<{ access: string }>;
} | null = null;

let cooldown: { generation: number; until: number; error: unknown } | null = null;

export function sessionRetryDelay(error: unknown) {
  const response = axios.isAxiosError(error) ? error.response : undefined;
  // DRF sends a delay in seconds. Never schedule an automatic refresh.
  const seconds = Number(response?.headers?.["retry-after"]);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds, 3600) * 1000;
  return response?.status === 429 ? 30000 : 3000;
}

export function assertCurrentSession(expected: number) {
  if (!isCurrentSession(expected))
    throw new CanceledError("The session changed. Please try again.");
}

export function refreshAccessToken(): Promise<{ access: string }> {
  const generation = getSessionGeneration();
  if (isSessionRestorationBlocked())
    return Promise.reject(new CanceledError("Sign in again to continue."));
  if (refreshing?.generation === generation) return refreshing.promise;

  if (cooldown?.generation === generation && Date.now() < cooldown.until)
    return Promise.reject(cooldown.error);
  cooldown = null;

  const promise = sessionClient
    .post<{ access: string }>(API_ENDPOINTS.auth.tokenRefresh)
    .then(({ data }) => {
      assertCurrentSession(generation);
      if (isSessionRestorationBlocked())
        throw new CanceledError("Sign in again to continue.");
      if (typeof data.access !== "string" || !data.access)
        throw new Error("Invalid session response.");
      setAccessToken(data.access);
      return data;
    })
    .catch((error: unknown) => {
      if (!isCurrentSession(generation)) throw error;
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 401 || error.response?.status === 403)
      ) {
        // A guest has no bearer to expire. Keep public requests in this generation.
        if (getAccessToken()) invalidateSession("expired");
      } else {
        cooldown = { generation, until: Date.now() + sessionRetryDelay(error), error };
      }
      throw error;
    })
    .finally(() => {
      if (refreshing?.promise === promise) refreshing = null;
    });
  refreshing = { generation, promise };
  return promise;
}

apiClient.interceptors.request.use(
  (request: SessionRequest) => {
    request._sessionGeneration = getSessionGeneration();
    const token = isSessionRestorationBlocked() ? null : getAccessToken();
    request._authenticated = Boolean(token);
    if (token) request.headers.Authorization = `Bearer ${token}`;
    else delete request.headers.Authorization;
    return request;
  },
  undefined,
  { synchronous: true },
);

apiClient.interceptors.response.use(
  (response) => {
    countChange(response.config);
    assertCurrentSession(
      (response.config as SessionRequest)._sessionGeneration!,
    );
    return response;
  },
  async (error: AxiosError) => {
    const request = error.config as SessionRequest | undefined;
    if (!request) return Promise.reject(error);
    countChange(request);
    assertCurrentSession(request._sessionGeneration!);

    if (
      error.response?.status === 401 &&
      request._authenticated &&
      request.url !== API_ENDPOINTS.auth.tokenRefresh &&
      !isSessionRestorationBlocked()
    ) {
      if (request._retry) {
        invalidateSession("expired");
        return Promise.reject(error);
      }
      request._retry = true;
      const generation = request._sessionGeneration!;
      // Another request may have finished refreshing while this 401 was in flight.
      const current = getAccessToken();
      if (!current || request.headers.Authorization === `Bearer ${current}`) {
        await refreshAccessToken();
      }
      assertCurrentSession(generation);
      return apiClient(request);
    }
    return Promise.reject(error);
  },
);
