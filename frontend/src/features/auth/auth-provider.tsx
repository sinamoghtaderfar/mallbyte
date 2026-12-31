"use client";

import axios from "axios";
import { useTranslations } from "next-intl";
import { sessionRetryDelay } from "@/lib/api/client";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  getAccessToken,
  getLogoutStatus,
  getSessionGeneration,
  invalidateSession,
  isCurrentSession,
  isSessionRestorationBlocked,
  listenForSessionChanges,
  subscribeToSessionInvalidation,
} from "@/lib/auth/session-storage";
import { useCartStore } from "@/features/cart/cart-store";
import { useNotificationStore } from "@/features/notifications/notification-store";
import { getProfile, refreshSession } from "./api";
import { useAuthStore } from "./auth-store";
import { SessionRecoveryNotice } from "./components/session-recovery-notice";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("authentication.session");
  const [failure, setFailure] = useState<"limited" | "unavailable" | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const retry = useRef<() => void>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hasBootstrapped = useRef(false);
  const mounted = useRef(false);
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    mounted.current = true;
    function resetRetry() {
      clearTimeout(timer.current);
      setFailure(null);
      setCanRetry(false);
    }
    function clearPrivateState(reason: "logout" | "expired" | "external") {
      resetRetry();
      const hadIdentity = useAuthStore.getState().isAuthenticated;
      useAuthStore.getState().clearAuth();
      useCartStore.getState().clearCartState();
      useNotificationStore.getState().reset();
      useAuthStore
        .getState()
        .setSessionIssue(
          reason === "expired" && hadIdentity
            ? "expired"
            : getLogoutStatus() === "pending"
              ? "logout-unconfirmed"
              : null,
        );
      useAuthStore.getState().setBootstrapped(true);
      setSessionKey((key) => key + 1);
    }
    const unsubscribe = subscribeToSessionInvalidation(clearPrivateState);
    const stopListening = listenForSessionChanges();

    async function bootstrapSession() {
      const state = useAuthStore.getState();
      state.setLoading(true);
      state.setBootstrapped(false);
      const generation = getSessionGeneration();
      try {
        if (isSessionRestorationBlocked()) {
          clearPrivateState("logout");
          return;
        }
        await refreshSession();
        if (!mounted.current || !isCurrentSession(generation)) return;
        const profile = await getProfile();
        if (!mounted.current || !isCurrentSession(generation)) return;
        if (!profile.user) throw new Error("Missing session profile.");
        state.setUser(profile.user);
        state.setBootstrapped(true);
      } catch (error) {
        if (!mounted.current || !isCurrentSession(generation)) return;
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (status === 401 || status === 403) {
          if (getAccessToken() || useAuthStore.getState().isAuthenticated) {
            invalidateSession("expired");
          } else {
            // A refused guest bootstrap resolves identity without replacing the page.
            state.setBootstrapped(true);
          }
          return;
        }
        // Keep both guest and private guards pending until identity is known.
        setFailure(status === 429 ? "limited" : "unavailable");
        timer.current = setTimeout(() => setCanRetry(true), sessionRetryDelay(error));
      } finally {
        if (mounted.current && isCurrentSession(generation)) state.setLoading(false);
      }
    }

    retry.current = () => {
      if (useAuthStore.getState().isLoading) return;
      resetRetry();
      void bootstrapSession();
    };
    if (!hasBootstrapped.current) {
      hasBootstrapped.current = true;
      void bootstrapSession();
    }
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      retry.current = undefined;
      unsubscribe();
      stopListening();
    };
  }, []);

  return (
    <>
      <SessionRecoveryNotice />
      {failure && (
        <div role="alert" className="border-b border-warning-line bg-warning-soft px-4 py-3 text-sm text-warning">
          {t(failure)}
          <button
            type="button"
            disabled={!canRetry}
            onClick={() => retry.current?.()}
            className="ms-3 font-semibold underline disabled:opacity-60"
          >
            {t("retrySession")}
          </button>
        </div>
      )}
      <Fragment key={sessionKey}>{children}</Fragment>
    </>
  );
}
