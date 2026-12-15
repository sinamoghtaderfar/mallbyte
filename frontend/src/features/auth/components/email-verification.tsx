"use client";

import { isAxiosError } from "axios";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Button, buttonStyles } from "@/components/ui/button";
import { Ltr } from "@/components/ui/ltr";
import { Notice } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getApiErrorMessage } from "@/lib/api/errors";

import { confirmEmailVerification } from "../api";

type VerificationState =
  | { kind: "loading" }
  | { kind: "success"; message: string }
  | { kind: "missing" }
  | { kind: "sign-in" }
  | { kind: "invalid" }
  | { kind: "error"; message: string };

export function EmailVerification() {
  const t = useTranslations("authentication.emailVerification");
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";
  const [attempt, setAttempt] = useState(0);
  // One confirmation per token and retry. The key survives the development double
  // effect, and only the latest key may set the result, so a response for a token
  // the URL no longer shows is discarded.
  const requestKey = token ? `${attempt}:${token}` : "";
  const sentKey = useRef("");
  const latestKey = useRef("");
  const [outcome, setOutcome] = useState<{ key: string; state: VerificationState } | null>(null);
  const state: VerificationState = !token
    ? { kind: "missing" }
    : outcome?.key === requestKey
      ? outcome.state
      : { kind: "loading" };

  useEffect(() => {
    latestKey.current = requestKey;
    if (!requestKey || sentKey.current === requestKey) return;
    sentKey.current = requestKey;

    const settle = (next: VerificationState) => {
      if (latestKey.current === requestKey) setOutcome({ key: requestKey, state: next });
    };
    void confirmEmailVerification(token)
      .then((response) => settle({ kind: "success", message: response.message }))
      .catch((error: unknown) => {
        if (isAxiosError(error) && error.response?.status === 401) {
          settle({ kind: "sign-in" });
        } else if (isAxiosError(error) && error.response?.status === 400) {
          settle({ kind: "invalid" });
        } else {
          settle({ kind: "error", message: getApiErrorMessage(error) });
        }
      });
  }, [requestKey, token]);

  if (state.kind === "loading") {
    return (
      <div role="status" aria-live="polite" className="rounded-2xl border border-line-strong bg-surface px-6 py-10 text-center">
        <p className="text-sm text-muted">{t("loading")}</p>
      </div>
    );
  }

  if (state.kind === "success") {
    return (
      <Notice tone="success" title={t("successTitle")} action={
        <Link href="/profile" className={buttonStyles({ variant: "primary", size: "small" })}>{t("goToProfile")}</Link>
      }>
        {state.message}
      </Notice>
    );
  }

  if (state.kind === "sign-in") {
    return (
      <Notice tone="warning" title={t("signInTitle")} action={
        <Link href="/auth" className={buttonStyles({ variant: "primary", size: "small" })}>{t("signIn")}</Link>
      }>
        {t("signInDescription")}
      </Notice>
    );
  }

  if (state.kind === "invalid") {
    return (
      <Notice tone="danger" title={t("invalidTitle")}>
        {t("invalidDescription")}
      </Notice>
    );
  }

  if (state.kind === "missing") {
    return (
      <Notice tone="danger" title={t("missingTitle")}>
        {t("missingDescription")}
      </Notice>
    );
  }

  return (
    <Notice tone="danger" title={t("errorTitle")} action={
    <Button variant="secondary" size="small" onClick={() => setAttempt((value) => value + 1)}>{t("retry")}</Button>
    }>
      <Ltr>{state.message}</Ltr>
    </Notice>
  );
}
