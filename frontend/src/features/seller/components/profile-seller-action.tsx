"use client";

import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Link } from "@/i18n/navigation";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { getSellerStatus } from "../api";
import type { SellerStatus } from "../types";

type ActionLabel = "applicationStatus" | "dashboard" | "closureHistory" | "sellerStatus" | "apply";

const applicationStatusAction = {
  label: "applicationStatus",
  href: "/seller/status",
} as const;

/** Link per seller status; labels and descriptions live in `sellerOnboarding.profileAction`. */
const actions = {
  pending: applicationStatusAction,
  rejected: applicationStatusAction,
  approved: {
    label: "dashboard",
    href: "/seller/dashboard",
  },
  offboarded: {
    label: "closureHistory",
    href: "/seller/offboarding",
  },
  suspended: {
    label: "sellerStatus",
    href: "/seller/status",
  },
} as const satisfies Record<SellerStatus, { label: ActionLabel; href: string }>;

const noApplicationAction = {
  label: "apply",
  href: "/seller/apply",
} as const satisfies { label: ActionLabel; href: string };

type State = SellerStatus | "none" | "loading" | "error";

async function loadStatus(): Promise<State> {
  try {
    const { status } = await getSellerStatus();
    return Object.hasOwn(actions, status) ? status : "error";
  } catch (error) {
    return isAxiosError(error) &&
      error.config?.url === API_ENDPOINTS.auth.sellerStatus &&
      error.response?.status === 404
      ? "none"
      : "error";
  }
}

export function ProfileSellerAction() {
  const t = useTranslations("sellerOnboarding.profileAction");
  const [state, setState] = useState<State>("loading");
  const [attempt, setAttempt] = useState(0);
  // Share the request across effect replays. The profile keys this component
  // by account, and a revisit starts a fresh lookup after an application.
  const request = useRef<Promise<State> | null>(null);

  useEffect(() => {
    let active = true;
    request.current ??= loadStatus();
    void request.current.then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    request.current = null;
    setState("loading");
    setAttempt((previous) => previous + 1);
  }

  const current = state === "loading" || state === "error" ? null : state;
  const action =
    current === null
      ? null
      : current === "none"
        ? noApplicationAction
        : actions[current];

  return (
    <section
      aria-label={t("title")}
      className="mt-8 flex flex-col items-start gap-4 rounded-2xl border border-line bg-background p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-foreground">
          {t("title")}
        </h2>
        {state === "loading" && (
          <p role="status" className="mt-1 text-sm text-muted">
            {t("checking")}
          </p>
        )}
        {state === "error" && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {t("error")}
          </p>
        )}
        {current && (
          <p className="mt-1 text-sm text-muted">{t(`descriptions.${current}`)}</p>
        )}
      </div>
      {action && (
        <Link
          href={action.href}
          prefetch={false}
          className="mb-btn mb-btn-primary w-full sm:w-auto sm:shrink-0"
        >
          {t(`labels.${action.label}`)}
        </Link>
      )}
      {state === "error" && (
        <button
          type="button"
          onClick={retry}
          className="mb-btn mb-btn-secondary"
        >
          {t("retry")}
        </button>
      )}
    </section>
  );
}
